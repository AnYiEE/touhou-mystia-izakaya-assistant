---
name: OIDC 标准授权与 Back-Channel Logout
overview: 将现有轻量 SSO 一次切换为标准 OIDC Authorization Code + PKCE 服务，增加轮换 refresh token、UserInfo、撤销、内省、Discovery、JWKS 和 OIDC Back-Channel Logout，并同步改造 webhook 网关、下载服务与 MetaMystia 管理器。
todos:
    - id: protocol
      content: 确认 OIDC 端点、固定 scope、令牌生命周期、错误语义和客户端认证方式
      status: completed
    - id: database
      content: 建立最终 OAuth/OIDC 数据模型，迁移现有 client、secret、grant 和 logout URI，删除旧 ticket/callback 结构
      status: completed
    - id: provider
      content: 实现 authorize、token、refresh、userinfo、revoke、introspect、discovery 和 JWKS
      status: completed
    - id: backchannel
      content: 实现 Logout Token 签发、持久投递队列、重试和 OIDC Back-Channel Logout 接收端
      status: completed
    - id: clients
      content: 将 webhook 网关、文件下载服务和 MetaMystia 管理器迁移到 code/token/refresh 流程
      status: completed
    - id: cleanup
      content: 删除旧 SSO ticket/validate/status/custom callback 页面、接口、字段和文档入口
      status: completed
    - id: migration
      content: 完成现有数据库、现有外部会话和维护窗口切换方案
      status: completed
    - id: verification
      content: 覆盖标准客户端、刷新轮换、重放、撤销、后端注销、账号状态和旧会话失效
      status: completed
isProject: false
---

# OIDC 标准授权与 Back-Channel Logout

> 状态：已实施。本文确定最终方案与上线迁移步骤，取代
> [08-轻量SSO票据方案.plan.md](08-轻量SSO票据方案.plan.md)
> 中关于 `ticket`、`validate`、`status` 和自定义状态回调的协议部分。
>
> 文档日期：2026-12-09。
>
> 代码基线：主站 `dd423288`、webhook `724f55c`、MetaMystia 管理器 `5464f2d`。

## 一、目标

将当前“一次性 ticket + validate + 自定义状态回调”的轻量 SSO 一次切换为标准 OIDC 授权服务，同时保持以下业务语义：

- 当前用户身份以稳定的 `sub` 表示，账号绑定继续使用小助手用户 ID。
- 所有接入方使用 Authorization Code Flow 和 PKCE `S256`。
- 不增加用户可选权限。所有 client 只能获得固定 scope，不提供 scope 勾选 UI。
- 服务端使用短期 access token 和轮换 refresh token。
- 用户资料通过 ID Token 与 UserInfo 获取。
- 授权撤销、账号禁用/删除和 client 失效最终会阻止 token 刷新。
- 需要即时撤销外部会话时使用标准 OIDC Back-Channel Logout。
- 现有 client ID、client secret 和 redirect URI 尽量原样复用，不需要手工重建 client。

## 二、非目标

- 不实现 GitHub 式可配置 scope 或用户逐项授权。
- 不实现 Dynamic Client Registration、第三方开发者自助注册或公开 OAuth 平台。
- 不实现 Implicit Grant、Resource Owner Password Grant、Client Credentials Grant。
- 不允许 external service 直接读取小助手账号数据库、同步数据、邮箱或通行密钥信息。
- 不把 access token 当作夜雀助手主站 session；外部服务仍维护自己的业务 session。
- 不保留旧 ticket/validate/status/custom callback 的长期兼容层。

## 三、最终标准协议

issuer 固定为主站 origin，例如 `https://izakaya.cc`。所有 endpoint 通过 Discovery
发布，接入方使用返回的完整 URL，不自行拼接 issuer。

| 能力          | 发布地址                                      |
| ------------- | --------------------------------------------- |
| Authorization | `{BASE_URL}/oauth/authorize`                  |
| Discovery     | `{BASE_URL}/.well-known/openid-configuration` |
| Token         | `{SERVICE_API_ORIGIN}/oauth/token`            |
| UserInfo      | `{SERVICE_API_ORIGIN}/oauth/userinfo`         |
| Revocation    | `{SERVICE_API_ORIGIN}/oauth/revoke`           |
| Introspection | `{SERVICE_API_ORIGIN}/oauth/introspect`       |
| JWKS          | `{SERVICE_API_ORIGIN}/.well-known/jwks.json`  |

浏览器只访问主站的 Discovery 和授权页面。生产环境将 `SERVICE_API_ORIGIN` 配置为
绕过 CDN 的机器 API origin，例如 `https://assistant-bff.izakaya.cc`；其余 OAuth
协议请求由接入方根据 Discovery 自动发送到该 origin。未配置时回退到 `BASE_URL`。
该值必须是干净的 HTTPS origin，不能包含账号、路径、查询参数或片段。配置值无效时
也回退到 `BASE_URL` 并记录一次服务端警告，避免 Discovery 不可用。

`SERVICE_API_ORIGIN` 通过 `next.config.ts#env` 暴露给浏览器，属于构建期配置；
变更后需要重新构建和发布。切换时应先让新旧机器 API origin 同时可用，覆盖
Discovery 的最长 5 分钟缓存和接入方自身缓存，再停止旧 origin。

Discovery 和 JWKS 由 Next.js Route Handler 动态生成，不使用
`public/.well-known` 静态文件：

- Discovery 根据运行时 `BASE_URL` 输出 issuer 和授权页面地址，并根据
  `SERVICE_API_ORIGIN` 输出机器端点地址。
- JWKS 从当前 OIDC 签名公钥生成，和 ID Token/Logout Token 的 `kid` 保持一致。
- 两个响应由应用设置 `Content-Type`、CORS 和较短的缓存时间。
- 主站只需转发 `/.well-known/openid-configuration` 和 `/oauth/authorize`；
  如果现有安全规则会拒绝以点开头的路径，需要为主站 Discovery 增加精确放行。
- 机器 API origin 需要转发 `/oauth/token`、`/oauth/userinfo`、`/oauth/revoke`、
  `/oauth/introspect` 和 `/.well-known/jwks.json` 到同一 Next.js 实例。
- 机器 API origin 不需要暴露发现文档或授权页面。

### 3.1 路由命名

最终代码不保留 `/sso` 路由别名。公开协议、内部页面和客户端回调统一使用与职责一致的路由：

| 场景                         | 最终路由                                 |
| ---------------------------- | ---------------------------------------- |
| 标准授权入口及授权确认页面   | `/oauth/authorize`                       |
| 用户授权关系 API             | `/api/v1/account/oauth/grants`           |
| 后台 OAuth client 页面       | `/admin/oauth/clients`                   |
| 后台 OAuth 授权关系页面      | `/admin/oauth/grants`                    |
| 后台 OAuth client API        | `/api/v1/admin/oauth/clients/**`         |
| 后台 OAuth grant API         | `/api/v1/admin/oauth/grants/**`          |
| Gateway 登录页               | `/_gateway/oauth/login`                  |
| Gateway 授权启动             | `/_gateway/oauth/start`                  |
| Gateway 授权回调             | `/_gateway/oauth/callback`               |
| Gateway Back-Channel Logout  | `/_gateway/oidc/backchannel-logout`      |
| Manager loopback callback    | `http://127.0.0.1:<port>/oauth/callback` |
| 下载服务换 token             | `/download/oauth/session`                |
| 下载服务 Back-Channel Logout | `/download/oidc/backchannel-logout`      |

以下旧路由直接删除，不提供 redirect 或 alias：

- `/sso/authorize`
- `/api/v1/sso/**`
- `/admin/sso/**`
- `/_gateway/sso/**`
- 管理器 loopback `/sso/callback`
- `/download/sessions`

现有 redirect URI 和 logout URI 在数据库迁移中按已知本地 client 的旧路径改写；不要求管理员手工重新录入。外部服务内部的 `/_gateway/logout`、`/_gateway/me` 等非 SSO 路由可以保留原路径。

授权确认页只把路由从 `/sso/authorize` 移到 `/oauth/authorize`，保留现有页面组件、布局、文案和交互，不新增 scope 勾选或权限详情区块。

`/api/v1/account/oauth/grants` 不是标准 OIDC protocol endpoint，而是登录账号自己的管理 API，保留用于账号面板列出已授权应用和撤销授权。撤销 grant 时同时撤销该 client/user 的 access/refresh token 并排队 Back-Channel Logout。

### 3.2 Scope

唯一支持的 scope 集：

```text
openid profile offline_access
```

- `openid`：OIDC 登录必需。
- `profile`：允许获取 `preferred_username` 和 `nickname`。
- `offline_access`：允许签发 refresh token。
- 用户不选择 scope。
- client 请求未支持的额外 scope 返回 `invalid_scope`。
- 不返回邮箱、账号同步数据、通行密钥、会话列表或管理信息。

### 3.3 Authorization Code Flow

授权请求必须包含：

```text
response_type=code
client_id=...
redirect_uri=...
scope=openid profile offline_access
state=...
nonce=...
code_challenge=...
code_challenge_method=S256
```

规则：

- authorization code 为高强度随机值，服务端只保存 HMAC。
- code 有效期 60 秒，一次性消费。
- code 绑定 `client_id`、`redirect_uri`、`code_challenge`、`nonce` 和 `scope`。
- 成功后回调 `redirect_uri?code=...&state=...`。
- 用户取消时回调 `redirect_uri?error=access_denied&state=...`。
- 其他可在安全回跳后表达的错误使用 OAuth 2.0 标准 `error`、`error_description` 和 `state`。
- redirect URI 无法验证时不得跳转，只在主站展示错误。
- 删除 `cancel_redirect_uri`，取消统一回本次 `redirect_uri`。

### 3.4 Client Authentication

当前三个接入方都由服务端完成 token 交换或刷新：

- webhook Auth Gateway：资源编辑器、文档站。
- webhook File Download：MetaMystia 管理器下载服务。

因此均按 confidential client 处理：

- token、revoke、introspect 使用 `client_secret_basic`。
- 原始 secret 只保存在服务端配置中。
- 数据库仍只保存 secret hash。
- MetaMystia 管理器不接触 `client_secret`、access token 或 refresh token。
- 所有 client 仍强制使用 PKCE。

### 3.5 Token Endpoint

`POST /oauth/token` 使用
`application/x-www-form-urlencoded`，支持两种 grant：

```text
grant_type=authorization_code
code=...
redirect_uri=...
code_verifier=...
```

```text
grant_type=refresh_token
refresh_token=...
```

`client_id` 不要求在表单中重复提交；confidential client 的身份由
`client_secret_basic` 的 Basic 用户名部分承载。

authorization code 成功响应：

```json
{
	"access_token": "<opaque>",
	"token_type": "Bearer",
	"expires_in": 600,
	"refresh_token": "<opaque>",
	"id_token": "<signed JWT>",
	"scope": "openid profile offline_access"
}
```

refresh token 成功响应返回新的 access token、refresh token 和 scope，并轮换
refresh token。refresh 响应可以省略 `id_token`；账号资料以 UserInfo 为准。

### 3.6 令牌生命周期

| 令牌               | 生命周期  | 存储/撤销                           |
| ------------------ | --------- | ----------------------------------- |
| authorization code | 60 秒     | 只保存 HMAC，一次性消费             |
| access token       | 10 分钟   | 不透明值，只保存 HMAC，可即时撤销   |
| ID token           | 10 分钟   | 非对称签名 JWT，不持久化            |
| refresh token      | 30 天滑动 | 不透明值，只保存 HMAC；每次刷新轮换 |

refresh token 规则：

- 每次 refresh 都签发新的 access token 和 refresh token；`id_token` 可选。
- 旧 refresh token 在同一事务中标记为已使用。
- refresh token 携带不可变 `family_id`。
- 已使用 refresh token 再次出现时视为重放，撤销整个 family。
- 重放后返回 `invalid_grant`。
- 同一接入方并发刷新必须在本地串行化；新 refresh token 成功落盘后才能继续下一次刷新。
- refresh 时重新校验 user、grant、feature access 和 client 状态。
- 账号被禁用、删除、授权被撤销或 client 被禁用时返回标准错误，不再返回业务自定义用户状态。

### 3.7 ID Token 与 UserInfo

ID Token 使用 EdDSA 签名并通过 JWKS 发布公钥。固定 claims：

```json
{
	"iss": "https://izakaya.cc",
	"sub": "stable-user-id",
	"aud": "client-id",
	"iat": 0,
	"exp": 600,
	"auth_time": 0,
	"nonce": "request-nonce",
	"preferred_username": "username",
	"nickname": "nickname-or-null"
}
```

签名私钥从现有 `APP_SECRET` 通过带固定 context 的 HKDF 派生，不新增环境变量。`kid` 由公钥摘要稳定计算。

UserInfo：

```http
GET /oauth/userinfo
Authorization: Bearer <access-token>
```

成功响应：

```json
{
	"sub": "stable-user-id",
	"preferred_username": "username",
	"nickname": "nickname-or-null"
}
```

不返回 `status`、email、session 或同步数据。

### 3.8 Revocation 与 Introspection

- Revocation 遵循 RFC 7009，对未知或已失效 token 仍返回 200。
- revoke refresh token 时同时撤销同一 family 的 access token。
- revoke access token 时至少撤销该 access token；实现可在同一 grant 下同时撤销 refresh token。
- Introspection 遵循 RFC 7662，返回 `active`、`scope`、`client_id`、`sub`、`username`、`token_type`、`exp`、`iat`、`iss` 和 `aud`。
- 现有 `/api/v1/sso/status` 删除，由 refresh/UserInfo/Introspection 取代。

## 四、OIDC Back-Channel Logout

### 4.1 Client 配置

`status_callback_url` 由 `backchannel_logout_uri` 取代。

迁移规则：

- 现有非空 `status_callback_url` 原值写入 `backchannel_logout_uri`。
- 现有 client、secret 和 redirect URI 不变。
- 未配置 logout URI 的 client 继续依靠 refresh/UserInfo 失效。
- 管理员页面字段标签改为“Back-Channel Logout URL”。
- 删除 `cancel_redirect_uri`、`secret_hashes` 等不再使用的字段。

Discovery 发布：

```json
{
	"backchannel_logout_supported": true,
	"backchannel_logout_session_supported": false
}
```

当前使用 `sub` 标识用户，不增加 `sid`。一次 Logout Token 会使该用户在目标 client 下的全部会话退出。

### 4.2 触发条件

以下事件产生 Back-Channel Logout：

- 用户或管理员撤销某个 SSO/OAuth grant。
- 用户账号被禁用。
- 用户逻辑删除账号。
- client 被禁用或删除：为该 client 当前所有 grant 逐用户排队 Logout Token。

以下事件不产生 Back-Channel Logout：

- 用户修改用户名或昵称：下一次 refresh/UserInfo 获取新资料。
- client secret 创建、启用、禁用或撤销：属于运维配置轮换，下一次 token 请求自然失败或成功。
- 普通退出小助手主站 session：不自动撤销外部业务授权。

### 4.3 账号状态语义

Back-Channel Logout 负责精确通知“该用户的本地 session 已失效”，不负责传递失效原因。客户端统一把 Logout Token 处理为“需要重新登录”，不得据此展示“账号被禁用”或“账号已删除”等状态。

| 账号/授权状态                  | OAuth token                       | Back-Channel Logout         | 外部 UI                                             |
| ------------------------------ | --------------------------------- | --------------------------- | --------------------------------------------------- |
| `active`                       | 正常签发/刷新                     | 不发送                      | 正常使用                                            |
| 管理员禁用                     | 立即撤销全部 access/refresh token | 向该用户全部有效 grant 发送 | 外部应用 session 失效；主站保留会话以显示账号已停用 |
| 用户逻辑删除                   | 立即撤销全部 access/refresh token | 向删除前全部有效 grant 发送 | 本地 session 失效，显示通用重新登录                 |
| 从 `deleted` 恢复为 `disabled` | 不恢复 token                      | 不发送                      | 仍需重新授权，实际请求会被拒绝                      |
| 从 `disabled` 启用为 `active`  | 不恢复旧 token                    | 不发送                      | 用户需要重新授权                                    |
| 用户/管理员撤销 grant          | 撤销该 client 的 token family     | 仅向目标 client 发送        | 该应用要求重新授权                                  |
| client 禁用/删除               | 该 client 全部 token 失效         | 对现有 grant 逐用户发送     | 登录/刷新失败，联系维护者                           |
| 管理员重置密码或密码找回       | 撤销全部 OAuth token              | 向全部有效 grant 发送       | 所有外部应用要求重新授权                            |

精确原因只写入主站 grant event、账号审计和运维日志。标准错误统一使用 `invalid_grant` 或 `invalid_client`，不通过 Logout Token 的私有 claim 暴露账号是否被禁用、删除或主动撤销，避免形成账号状态枚举通道。

### 4.4 Logout Token

Logout Token 使用与 ID Token 相同的签名密钥和 `kid`：

```json
{
	"iss": "https://izakaya.cc",
	"sub": "stable-user-id",
	"aud": "client-id",
	"iat": 0,
	"exp": 120,
	"jti": "unique-token-id",
	"events": { "http://schemas.openid.net/event/backchannel-logout": {} }
}
```

请求：

```http
POST <backchannel_logout_uri>
Content-Type: application/x-www-form-urlencoded
User-Agent: Mystia-OIDC/1.0

logout_token=<signed-JWT>
```

不得携带 `nonce`。

### 4.5 投递可靠性

标准没有禁止 OP 对可恢复失败进行延迟重试。继续使用持久化 outbox，但消息体改为标准 Logout Token：

- 事件事务只写投递队列，不在数据库事务内执行网络请求。
- dispatcher 读取待投递记录，签发短期 Logout Token 并 POST。
- 2xx 视为成功；网络错误、超时、5xx 以及 408、425、429 重试；其他 4xx
  记录最终失败。
- 既有退避、租约和最大次数策略继续复用。
- 删除 `/api/v1/sso/dispatch-callbacks`，内部 cron 入口改为
  `POST /api/v1/internal/oidc/logout-deliveries/dispatch`。
- 同一内部维护入口分批清理已过期的 authorization code、access token 和
  refresh token，避免长期运行后令牌表无限增长。
- 相关类型、函数、常量和配置统一使用
  `oidcLogoutDelivery` / `OIDC_LOGOUT_DELIVERY_*` 命名，不再保留
  `ssoCallback` 命名。
- 原 HMAC `X-Sso-Signature`、JSON callback body、`user_profile_updated` 和 `secret_rotated` 投递全部删除。

### 4.6 客户端接收要求

Auth Gateway 和任何配置了 `backchannel_logout_uri` 的接入方必须：

1. 读取表单字段 `logout_token`。
2. 通过 Discovery 获取 issuer/JWKS，并验证签名。
3. 校验 `iss`、`aud`、`iat`、`exp`、`jti` 和 `events`。
4. 拒绝带 `nonce` 的 Logout Token。
5. 校验 `sub` 或 `sid` 至少存在一个；本实现使用 `sub`。
6. 记录 `jti` 防重放。
7. 撤销该 client 下该用户的本地 session。
8. 返回 2xx。

## 五、最终数据模型

下面是最终保留结构。旧字段、旧表和仅用于过渡的结构不得长期保留。

### 5.1 OAuth/OIDC

| 表                          | 职责                                                                |
| --------------------------- | ------------------------------------------------------------------- |
| `oauth_clients`             | client 展示名、translations、redirect URI、logout URI、启停与软删除 |
| `oauth_client_secrets`      | secret hash、label、轮换状态和最后使用时间                          |
| `oauth_grants`              | user/client 授权关系                                                |
| `oauth_grant_events`        | grant 创建、刷新、撤销事件                                          |
| `oauth_authorization_codes` | 一次性授权码及 PKCE/nonce/scope                                     |
| `oauth_access_tokens`       | 不透明 access token 的 HMAC、expiry 和撤销状态                      |
| `oauth_refresh_tokens`      | refresh family、轮换、重放和撤销状态                                |
| `oidc_logout_deliveries`    | Back-Channel Logout outbox、重试状态和最终结果                      |

### 5.2 删除

主站删除：

- `sso_tickets`
- `sso_callback_queue`
- `sso_callback_deliveries`
- `sso_clients.cancel_redirect_uri`
- `sso_clients.status_callback_url`
- `sso_clients.secret_hashes`
- `/api/v1/sso/authorize`
- `/api/v1/sso/validate`
- `/api/v1/sso/status`
- `/api/v1/sso/dispatch-callbacks`
- `/api/v1/admin/sso/callbacks/**`
- 原 tickets 管理页、Callback 队列页和投递历史页
- 自定义 callback HMAC、metadata 和事件类型

webhook 删除：

- `sso_callback_events`
- `sso_client_states`
- 自定义 HMAC 验签工具
- gateway 中按 callback 事件类型分支的状态修改

保留并改造：

- gateway `sessions`
- gateway `sso_flows`，改存 OAuth flow 的 state、nonce、verifier 和 redirect URI
- file download `download_sessions`
- file download 自签的 `download_token`
- 主站账号审计、grant 审计和 feature access

### 5.3 本地接入方 token 存储

gateway 与 file download 需要 refresh token 原文刷新，因此增加本地上游 OAuth 凭据存储：

- 关联本地 session。
- 保存 AES-256-GCM 加密后的 access/refresh token。
- 加密密钥从当前 client secret 和固定 context 派生。
- 数据库不保存 OAuth token 明文。
- 同一本地 session 的刷新使用串行锁。
- token 轮换和本地 session 更新在同一事务中完成。

## 六、现有使用方改造

### 6.1 主站

- 用 `oauth_*` 路由替代现有轻量 SSO API。
- 保留现有账号登录、授权确认页、session、feature access 和审计体系。
- 将现有 ticket 创建点改为 authorization code 创建。
- 新增 access/refresh token、UserInfo、Revoke、Introspect、Discovery 和 JWKS。
- 将现有 callback outbox 改为 Logout Token 投递。
- 管理后台 SSO client 配置改为 OIDC client 配置。
- 删除不需要的 tickets 与 callback 页面。

### 6.2 webhook Auth Gateway

- 鉴权入口改为 `/oauth/authorize`。
- 增加 `response_type=code`、`scope`、`nonce` 和 `code_challenge_method=S256`。
- 回调读取 `code`，成功后调用 `/oauth/token`。
- 验证 ID Token 和 `nonce`。
- 保存加密后的 access/refresh token。
- access token 过期前刷新；刷新失败时撤销本地 session。
- `/me`、上游请求和登录 UI 使用本地 session；资料更新通过 refresh/UserInfo 获取。
- 原 `/_gateway/sso/status-callback` 改为
  `/_gateway/oidc/backchannel-logout` 标准 Logout Token 接收端，不需要新增后台字段。
- 删除 `sso_client_states` 和自定义 event 表。

### 6.3 webhook File Download

- `/download/oauth/session` 接收 manager 提交的 `code`、`code_verifier`、`redirect_uri`
  和 `nonce`。
- 使用 Basic client authentication 调用主站 `/oauth/token`。
- 验证 ID Token，保存 OAuth access/refresh token，再签发现有 `download_token`。
- `/download/keys` 前使用有效 access token 调 UserInfo；过期时先刷新。
- 刷新失败返回 `invalid-session`，manager 清理内存会话并重新授权。
- `/download/oidc/backchannel-logout` 按 `sub` 撤销该用户的下载 session 和未消费下载密钥。该能力对当前 manager client 可选配置，不影响 refresh 失效兜底。

### 6.4 MetaMystia 管理器

- 授权 URL 增加 `response_type`、`scope`、`nonce` 和 `code_challenge_method=S256`。
- loopback 回调读取 `code`。
- 将 `code` 和 `code_verifier` 提交给 file download，不再使用 `ticket`。
- 不保存 client secret、OAuth access token 或 refresh token。
- 管理器自己的内存 session 语义不变。

## 七、迁移策略

功能已上线且当前三个使用方均有本地代码，因此不长期并存两套协议。采用一次维护窗口切换。

### 7.1 数据迁移

1. 先创建最终 `oauth_*` 和 `oidc_logout_deliveries` 表。
2. 将 `sso_clients` 复制为 `oauth_clients`。
3. 将 `sso_client_secrets` 复制为 `oauth_client_secrets`。
4. 将 `sso_user_client_grants` 复制为 `oauth_user_client_grants`。
5. 将 `sso_grant_events` 复制为 `oauth_grant_events`。
6. 非空 `status_callback_url` 复制为 `backchannel_logout_uri`。
7. gateway 的旧 redirect URI 路径
   `/_gateway/sso/callback` 同步改写为
   `/_gateway/oauth/callback`。
8. gateway 的旧状态回调路径
   `/_gateway/sso/status-callback` 同步改写为
   `/_gateway/oidc/backchannel-logout`。
9. manager 的 loopback path `/sso/callback` 同步改写为
   `/oauth/callback`。
10. 旧 ticket 最长只有 60 秒，不迁移；切换时全部作废。
11. 旧 callback 队列和投递历史不迁移；切换到标准投递后删表。
12. 将旧 SSO 审计记录的范围、目标类型和等价动作名迁移为 OAuth 命名；已删除
    Ticket/Callback 的历史动作保留原动作名与展示文案。
13. 迁移完成并验证后删除旧 SSO 表、列和索引。

### 7.2 本地会话迁移

现有 gateway 和 file download session 没有保存 OAuth refresh token，无法无感转换为新协议：

- gateway 所有本地 session 在切换时撤销。
- file download 所有本地 session 和关联未消费 key 在切换时撤销。
- manager 重启后重新发起 OAuth。
- 主站普通账号 session 不受影响。

用户需要重新授权外部应用一次。

### 7.3 部署顺序

1. 预构建主站、webhook 和管理器发布物。
2. 备份主站 SQLite、webhook SQLite。
3. 进入维护状态，停止主站、auth gateway、file download。
4. 部署主站，运行自动数据库迁移并启动。
5. 部署 webhook，运行本地表迁移并启动 PM2 进程。
6. 发布 MetaMystia 管理器新版本。
7. 完成标准 OAuth/OIDC 联调后恢复流量。

任一阶段失败时停止后续步骤，恢复代码和数据库备份。

## 八、你需要在服务器上做什么

按最终方案，不需要在 SSO 管理后台修改 client ID、secret、redirect URI 或 scope。

需要执行：

1. 推送并部署主站代码，沿用现有 `pnpm build` 与 `pnpm start` 流程。
2. 推送并部署 webhook 代码，重启 `authGateway` 和 `fileDownload` 对应 PM2 进程。
3. 发布 MetaMystia 管理器新版本，使旧版管理器不会继续提交 ticket。
4. 切换前备份两个 SQLite 数据库。
5. 安排短暂维护窗口，因为现有外部登录 session 会失效并要求用户重新授权一次。
6. 确认 `SERVICE_API_ORIGIN` 指向绕过 CDN 的机器 API origin，并确认该 origin
   已转发全部 OIDC 机器端点。
7. 保持现有 `APP_SECRET` 和 client secret 不变。
8. 保持现有 `DISPATCH_SECRET` 不变。
9. 将 cron 的请求路径改为
   `/api/v1/internal/oidc/logout-deliveries/dispatch`，请求头改为
   `X-Dispatch-Secret`；请求头中的值仍使用现有 `DISPATCH_SECRET`，不需要轮换。

不需要：

- 新建或修改环境变量。
- 在主站 NGINX 或 CDN 中为 OIDC 机器端点增加路径级缓存旁路。
- 在后台重新创建 OAuth client。
- 轮换现有 client secret。
- 修改 redirect URI。
- 手工执行 SQL。
- 保留旧 `status_callback_url`、`cancel_redirect_uri` 或旧 callback 页面。
- 保留旧 `/api/v1/sso/dispatch-callbacks` 或管理员 callback 接口。

## 九、验证范围

### 9.1 主站协议

- Discovery 和 JWKS 可读取。
- Discovery 的 issuer 与授权页面使用主站地址，Token、UserInfo、Revocation、
  Introspection 和 JWKS 使用 `SERVICE_API_ORIGIN` 发布的地址。
- authorization code + PKCE S256 成功。
- code 缺失、过期、重复使用和错误 verifier 均失败。
- code 与 client/redirect URI/scope/nonce 绑定。
- Basic client authentication 错误返回 `invalid_client`。
- access token 调 UserInfo 成功，撤销后失败。
- refresh token 每次轮换，旧 token 重放撤销 family。
- access/refresh/introspection/revocation 的 expiry、revoked、grant 和账号状态正确。
- Vercel、offline 和账号功能禁用时不暴露 endpoint。

### 9.2 Back-Channel Logout

- 用户撤销 grant 后目标 client 收到标准 Logout Token。
- 用户禁用和删除后全部相关 client 收到 Logout Token。
- client 禁用/删除为现有 grant 逐用户投递。
- Logout Token 的签名、issuer、audience、events、exp 和 jti 验证正确。
- 无效签名、错误 audience、缺少 sub/sid 和带 nonce 被拒绝。
- 网络失败按既有退避重试，重复投递幂等。

### 9.3 三个接入方

- Auth Gateway：登录成功、取消、过期、刷新失败和 Back-Channel Logout 后 UI 正确。
- File Download：code 换 token、下载会话、access 到期刷新和 refresh 失效重新登录正确。
- Manager：loopback 回调读取 code、提交 code/verifier、登录失败 UI 和重新授权正确。
- 同时打开多个标签和多个本地 session 时，token 轮换无并发重放。

## 十、外部服务接入文档

改造完成后，外部接入方应可以只配置 issuer URL 并通过 OIDC Discovery
完成标准客户端初始化，不再需要为每个 endpoint 阅读本项目独有的协议文档。

仍需要一份简短的产品接入说明，且应直接替换现有
[09-OIDC外部服务接入文档.plan.md](09-OIDC外部服务接入文档.plan.md)
中的旧协议内容。文档只说明标准之外的产品约束：

- issuer URL。
- 固定 scopes：`openid profile offline_access`，不支持额外 scope。
- 仅支持 Authorization Code + PKCE `S256`。
- 仅支持预注册的 confidential client，使用 `client_secret_basic`。
- 不提供 Dynamic Client Registration，需由管理员创建 client。
- 支持的 redirect URI 类型与精确匹配规则。
- `backchannel_logout_uri` 的注册和 Logout Token 校验要求。
- 返回 claims 仅包含 `sub`、`preferred_username` 和 `nickname`，不返回邮箱。
- refresh token 每次轮换，客户端必须串行刷新并原子保存新 token。
- 不支持 Implicit、Resource Owner Password、Client Credentials Grant。
- 标准错误码与重新授权要求。
- 管理员创建 client 后只交付 `client_id`、本次生成的 `client_secret`、
  redirect URI 和 logout URI 确认信息。

该文档不复制 OIDC 协议正文，只提供本实例的 endpoint、注册流程、限制、
联调清单和错误处理补充。

## 十一、回滚

由于协议不并存，应用回滚必须同时恢复数据库备份：

1. 停止新版本主站和 webhook。
2. 恢复主站与 webhook SQLite。
3. 回滚三个代码发布物。
4. 重新启动旧主站和 webhook。
5. 旧本地 session 仍以备份时刻为准；切换后新产生的 OAuth token 无法在旧协议中使用。

因此数据库备份是本迁移的强制前置条件，不以代码回滚替代。

## 十二、完成标准

- 仓库只保留 OAuth/OIDC 最终实现，不保留旧协议兼容分支。
- 最终数据库不再保留未使用的 ticket、callback、status callback 和 cancel redirect 字段或表。
- 主站、webhook 和管理器均完成协议迁移。
- 标准 client 可以通过 Discovery 完成登录、UserInfo、刷新、撤销和后端注销。
- Back-Channel Logout 可在没有浏览器参与时撤销外部 session。
- 新的外部接入方只依赖 OIDC Discovery 和简短产品接入说明即可完成接入。
- 文档、管理后台、测试和实际部署说明与最终状态一致。
