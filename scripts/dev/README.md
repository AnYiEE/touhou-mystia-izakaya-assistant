# 开发服务

## 邮箱验证

启动模拟邮件推送端点：

```bash
pnpm dev:email-mock
```

在另一个终端正常启动应用：

```bash
pnpm dev
```

邮箱验证全局开关默认关闭，需要先在`/admin/email-verification`主动启用。
应用继续读取正常的开发数据库、`.env.local`和其他账号配置。

应用必须将发信适配器指向该端点：

```dotenv
SELF_HOSTED=true
ALIYUN_DM_ACCOUNT_NAME=no-reply@example.com
ALIYUN_DM_ENDPOINT=127.0.0.1:3101
ALIYUN_DM_PROTOCOL=http
# 可选；不配置时请求不发送 TagName
ALIYUN_DM_TAG_NAME=test
EMAIL_VERIFICATION_MAIL_PROVIDER=aliyun
```

如果开发环境没有可用的阿里云默认凭据，可为本地模拟端点设置任意非空的
`ALIBABA_CLOUD_ACCESS_KEY_ID`和`ALIBABA_CLOUD_ACCESS_KEY_SECRET`。

`EMAIL_VERIFICATION_MAIL_PROVIDER`默认是`aliyun`。发信通过
`IMailDeliveryAdapter`隔离供应商；新增供应商时实现该接口并在
`createMailDeliveryAdapter.ts`注册，不需要修改邮箱验证业务。
发件人名称默认使用当前语言的品牌名；阿里云适配器在英语品牌名超过`FromAlias`限制时使用通用名`Account Center`。`TagName`与`ClickTrace=1`成对发送，未配置标签时两者都省略。
启用全局邮箱验证前会预检发信地址、协议和默认凭据链；`TagName`可选，仅在配置后校验格式。预检失败时开关保持关闭。

端点默认监听`http://127.0.0.1:3101`；可通过
`EMAIL_VERIFICATION_MOCK_MAIL_PORT`覆盖端口。

可用接口：

- `GET /health`
- `GET /control`
- `POST /control`
- `DELETE /control`
- `GET /messages`
- `GET /messages/latest`
- `GET /messages/latest/verification-url`
- `DELETE /messages`

捕获的邮件仅保存在进程内存中，进程退出后即清空。模拟端点不会发送真实邮件。

接口行为默认返回成功。可以通过 `/control`临时切换为错误、空响应、畸形响应
或连接中断，测试完成后用`DELETE /control`恢复成功：

```bash
curl -X POST http://127.0.0.1:3101/control \
  -H 'content-type: application/json' \
  -d '{
    "mode": "error",
    "statusCode": 429,
    "errorCode": "Throttling.User",
    "message": "rate limited",
    "retryAfterSeconds": 30
  }'

curl -X DELETE http://127.0.0.1:3101/control
```

`mode`支持`success`、`error`、`empty`、`malformed`和`network-reset`。
