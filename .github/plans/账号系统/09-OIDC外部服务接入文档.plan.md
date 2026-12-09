---
name: OIDC 外部服务接入文档
overview: 夜雀助手标准 OIDC Authorization Code + PKCE 接入、刷新、注销和错误处理说明。
isProject: false
---

# OIDC 外部服务接入文档

> 状态：当前接入契约。

夜雀助手现在提供标准 OIDC Authorization Code Flow。外部服务通过 OIDC Discovery
获取端点，只依赖标准 OAuth 2.0/OIDC 契约和本文列出的实例限制。

## 一、协议能力

| 能力          | 路径或规则                                    |
| ------------- | --------------------------------------------- |
| Issuer        | `BASE_URL` 对应的站点 origin                  |
| Discovery     | `{BASE_URL}/.well-known/openid-configuration` |
| Authorization | `{BASE_URL}/oauth/authorize`                  |
| JWKS          | `{SERVICE_API_ORIGIN}/.well-known/jwks.json`  |
| Token         | `{SERVICE_API_ORIGIN}/oauth/token`            |
| UserInfo      | `{SERVICE_API_ORIGIN}/oauth/userinfo`         |
| Revocation    | `{SERVICE_API_ORIGIN}/oauth/revoke`           |
| Introspection | `{SERVICE_API_ORIGIN}/oauth/introspect`       |
| 授权流程      | Authorization Code + PKCE `S256`              |
| 客户端认证    | `client_secret_basic`                         |
| ID Token 签名 | Ed25519 (`EdDSA`)                             |
| 注销          | OIDC Back-Channel Logout                      |

`issuer` 固定为主站 origin，浏览器授权页面也固定由主站提供。Token、UserInfo、
Revocation、Introspection 和 JWKS 可发布到独立的 `SERVICE_API_ORIGIN`，生产环境
通常为 `assistant-bff`。该配置是干净的 HTTPS origin，不包含路径。

接入方必须从 Discovery 使用完整 endpoint URL，不得自行把 `/oauth/token`、JWKS
等路径拼接到 issuer 后面。只校验 `iss` 与 Discovery 的 `issuer` 一致；机器端点
允许与 issuer 不同源，但必须全部使用 Discovery 返回的 HTTPS URL。

不支持：

- Implicit Grant。
- Resource Owner Password Grant。
- Client Credentials Grant。
- Dynamic Client Registration。
- 用户选择的额外 scope。

## 二、Scope 与 Claims

唯一支持的 scope：

```text
openid profile offline_access
```

- `openid`：OIDC 登录必需。
- `profile`：返回 `preferred_username` 和 `nickname`。
- `offline_access`：签发 refresh token。
- 请求额外、缺少或重复 scope 会返回 `invalid_scope`。
- 不返回邮箱、账号同步数据、通行密钥、会话列表或管理数据。

UserInfo 只返回：

```json
{
	"sub": "stable-user-id",
	"preferred_username": "username",
	"nickname": "nickname-or-null"
}
```

外部业务数据必须使用内部映射关联此 `sub`，不要把昵称或用户名当作稳定主键。

## 三、Authorization Code Flow

授权请求必须携带：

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

要求：

- `state` 必须由接入方生成并原样校验。
- `nonce` 必须由接入方生成，并在 ID Token 中校验。
- `code_challenge` 使用 S256，长度 43。
- `code_verifier` 长度 43–128，只使用 RFC 7636 允许的字符。
- authorization code 有效期 60 秒且只能消费一次。
- code 与 client、redirect URI、scope、nonce、PKCE challenge 和用户会话绑定。
- 用户取消时返回 `error=access_denied` 和原始 `state`。
- redirect URI 不匹配时不会跳转到未验证地址。

Token 请求使用 Discovery 的 `token_endpoint`：

```http
POST {token_endpoint}
Authorization: Basic base64(urlencode(client_id):urlencode(client_secret))
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code
&code=...
&redirect_uri=...
&code_verifier=...
```

成功响应：

```json
{
	"access_token": "<opaque>",
	"token_type": "Bearer",
	"expires_in": 600,
	"refresh_token": "<opaque>",
	"id_token": "<signed-jwt>",
	"scope": "openid profile offline_access"
}
```

## 四、Refresh Token

Refresh 请求：

```text
grant_type=refresh_token
refresh_token=...
```

- access token 有效期 10 分钟。
- refresh token 有效期 30 天，每次刷新都会轮换。
- 客户端必须串行刷新，并在请求成功后原子保存新的 refresh token。
- 旧 refresh token 被再次提交时，整个 token family 会立即撤销。
- 多标签页、多进程或多实例接入方必须共享同一把 session 级刷新锁。

## 五、UserInfo、Revocation 与 Introspection

UserInfo 使用 Discovery 的 `userinfo_endpoint`：

```http
GET {userinfo_endpoint}
Authorization: Bearer <access_token>
```

Revocation 使用 Discovery 的 `revocation_endpoint`、`client_secret_basic` 和
表单字段 `token`。撤销 refresh token 会撤销同一个 token family 的全部
access/refresh token。

Introspection 使用 Discovery 的 `introspection_endpoint`、
`client_secret_basic` 和表单字段 `token`。可检查 access token 或尚未消费的
refresh token。无效、过期、撤销或账号已不可用时返回：

```json
{ "active": false }
```

## 六、ID Token 校验

至少校验：

- 使用 Discovery 返回的 `jwks_uri` 和 JWT header 的 `kid` 获取公钥。
- `alg=EdDSA`。
- `iss` 与 Discovery issuer 完全一致。
- `aud` 包含当前 client ID。
- `exp` 未过期，`iat` 不在不合理的未来时间。
- ID Token 的 `nonce` 与本次登录 state 中保存的 nonce 一致。
- `sub` 与 UserInfo 的 `sub` 一致。

## 七、Redirect URI

授权确认页本身固定为 `/oauth/authorize`。client 只配置回调：

| 类型          | 管理员字段                    | 匹配规则                      |
| ------------- | ----------------------------- | ----------------------------- |
| Web HTTPS     | `https_redirect_uris`         | 完整 URI 精确匹配             |
| 本地 loopback | `loopback_redirect_paths`     | 仅配置 path，端口由客户端选择 |
| 自定义协议    | `custom_scheme_redirect_uris` | 完整 URI 精确匹配             |

loopback 允许 `localhost`、`127.0.0.1` 或 `[::1]`，不允许 HTTPS URI 模糊匹配。

## 八、Back-Channel Logout

管理员为 client 配置 `backchannel_logout_uri`。用户在夜雀助手撤销授权、账号被
禁用或删除、client 被禁用或删除、密码被重置时，主站会向该 URI 发送：

```http
POST /registered/logout-endpoint
Content-Type: application/x-www-form-urlencoded

logout_token=<signed-jwt>
```

Logout Token 要求：

- JWT header 的 `typ=logout+jwt`，`alg=EdDSA`。
- `iss` 等于 issuer。
- `aud` 包含 client ID。
- `iat`、`exp`、`jti`、`sub` 有效。
- `events` 包含 `http://schemas.openid.net/event/backchannel-logout`。
- 不得包含 `nonce`。
- 接入方必须按 `jti` 防重放，并撤销该 `sub` 在当前服务中的 session。
- 成功处理返回 2xx；重复 `jti` 仍返回 2xx，但不再执行副作用。

主站在 5 秒后超时，失败会指数退避重试。接入方必须在处理完成后再返回 2xx。

## 九、管理员创建 Client

管理员需要在 `/admin/oauth` 创建 client，并配置：

| 字段                          | 说明                                 |
| ----------------------------- | ------------------------------------ |
| `id`                          | 稳定 client ID                       |
| `name`                        | 授权确认页展示的服务名称             |
| `name_translations`           | 可选本地化名称                       |
| `loopback_redirect_paths`     | 本地客户端允许的回调 path            |
| `custom_scheme_redirect_uris` | 自定义协议回调完整 URI               |
| `https_redirect_uris`         | Web 服务 HTTPS 回调完整 URI          |
| `backchannel_logout_uri`      | 可选，后端注销接收地址，必须为 HTTPS |

至少配置一种 redirect URI。创建 client 或新增 secret 时，原始
`client_secret` 只返回一次，数据库和应用日志不会保存原始值。

接入方需要向管理员提供：

- 展示名称和稳定 client ID。
- 一种或多种 redirect URI。
- 可选 Back-Channel Logout URI。

## 十、错误处理

| 错误                     | 处理方式                                       |
| ------------------------ | ---------------------------------------------- |
| `invalid_client`         | 检查 client ID、secret 和 Basic 编码；不要重试 |
| `invalid_grant`          | code/refresh 无效、过期、已消费或账号状态变化  |
| `invalid_scope`          | scope 必须完全匹配固定集合                     |
| `invalid_request`        | 检查表单、redirect URI、PKCE 和 OAuth 参数     |
| `access_denied`          | 用户取消或账号当前不允许继续                   |
| `unsupported_grant_type` | 只支持 `authorization_code` 和 `refresh_token` |

刷新遇到 `invalid_grant` 时必须撤销本地 session 并要求用户重新登录。HTTP 5xx、
429 或网络失败属于临时故障，不应立即删除用户数据。

## 十一、联调清单

- 通过 Discovery 初始化完整 endpoint URL，不硬编码 issuer 路径，也不假定
  Token、UserInfo 或 JWKS 与 issuer 同源。
- 验证 S256 PKCE、state 和 nonce。
- 验证 token 只保存在服务端。
- 串行刷新并保存轮换后的 refresh token。
- 验证 access token 过期、refresh token 重放和 revoke。
- 验证账号禁用、删除、授权撤销后刷新失效。
- 配置并验证 Back-Channel Logout Token 签名、`jti` 防重放和 session 撤销。
- 日志中不得输出 client secret、code、access token、refresh token 或完整 Logout Token。
