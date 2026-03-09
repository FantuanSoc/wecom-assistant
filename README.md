# 企业微信个人助理（MVP）

这是一个可直接跑起来的企业微信助理：
- 企业微信应用内给机器人发消息
- 支持待办：新增、查看、完成、删除
- SQLite 本地持久化
- 可选每天 09:00 主动推送今日待办

## 1) 本地启动

```bash
npm install
cp .env.example .env
npm run dev
```

健康检查：
```bash
curl http://localhost:3000/health
```

## 2) 企业微信后台配置（不认证也可先跑）

1. 进入企业微信管理后台 -> `应用管理` -> `自建` -> 新建应用。
2. 记录应用信息：
- AgentId -> `WECOM_AGENT_ID`
- Secret -> `WECOM_SECRET`
- CorpId（企业ID）-> `WECOM_CORP_ID`
3. 在应用的 `接收消息` 中配置：
- URL: `https://你的域名/wecom/callback`
- Token: 自定义，填到 `WECOM_TOKEN`
- EncodingAESKey: 43 位随机串，填到 `WECOM_ENCODING_AES_KEY`
- 消息加解密方式建议先选 `明文模式`（MVP 最稳）
4. 可见范围只选你自己。
5. 在企业微信客户端里进入该应用，给它发：`帮助`。

## 3) 让“你自己的微信”收到消息

推荐方式：
1. 先在手机上安装并登录企业微信，用企业微信收助理消息（最稳）。
2. 如果你要在个人微信侧收到提醒，去企业微信中开启 `微信插件` 并绑定同一手机号/微信（具体可用性以你的账号状态和后台显示为准）。

## 4) 环境变量说明

见 `.env.example`。

重点：
- `WECOM_OWNER_USER_ID` 必须填你在企业微信里的 `userid`，用于主动推送。
- `ENABLE_MORNING_PUSH=true` 才会每天 09:00 推送。

## 5) 指令示例

- `帮助`
- `加待办 明天 跟财务确认合同`
- `今天待办`
- `2026-03-10 待办`
- `完成 3`
- `删除 3`

## 6) API（Bearer 鉴权）

Header:
```text
Authorization: Bearer <API_TOKEN>
```

- `GET /api/todos?date=YYYY-MM-DD`
- `POST /api/todos` body: `{ "text": "xx", "type": "work", "date": "2026-03-09" }`
- `PATCH /api/todos/:id`
- `DELETE /api/todos/:id`
- `POST /api/push/morning`

## 7) 注意

- 当前实现按 `明文模式` 回调处理；如果切到兼容/安全模式，需要补充消息解密逻辑。
- 若公网联调，必须使用可访问的 HTTPS 地址。
