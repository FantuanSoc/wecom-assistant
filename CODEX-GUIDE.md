# 吉光片羽 · 给 Codex 的搭建指南

> 这是一个个人效率系统，用飞书聊天管理待办和灵感。你对飞书说"帮我加个明天开会"，AI 就帮你加好；说"看看今天还剩啥"，就列出清单。每天早上 9 点自动推送今日待办。

---

## 一、系统整体架构

```
飞书聊天 → 服务端(Express + AI) → SQLite 数据库
                ↑
        REST API（给 Widget / 外部调用）
                ↑
        定时任务（每天早上推送今日清单）
```

核心组件：
1. **Express 服务端** — 处理飞书消息、REST API、定时推送
2. **AI 路由** — 用 LLM + Tool Use 理解用户意图，自动执行增删改查
3. **SQLite 数据库** — 存待办和灵感笔记
4. **飞书 Bot** — 用户交互入口
5. **定时推送** — 每天早上发今日清单

---

## 二、搭建步骤

### Step 1: 初始化项目

```bash
mkdir my-assistant && cd my-assistant
npm init -y
npm install express better-sqlite3 dotenv croner
npm install -D typescript @types/node @types/express @types/better-sqlite3 tsx
npx tsc --init
```

tsconfig.json 关键配置：
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true
  }
}
```

package.json 加：
```json
{
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js"
  }
}
```

### Step 2: 数据库层

创建 `src/store/db.ts`：
- 用 better-sqlite3 创建 SQLite 数据库
- 开启 WAL 模式
- 建两张表：

```sql
CREATE TABLE IF NOT EXISTS todos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  done INTEGER DEFAULT 0,
  type TEXT DEFAULT 'work',    -- 'work' 或 'life'
  date TEXT NOT NULL,           -- YYYY-MM-DD
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content TEXT NOT NULL,
  category TEXT DEFAULT 'idea',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

创建 `src/store/todos.ts`，实现：
- `getTodos(date: string)` — 按日期查询
- `getTodayTodos()` — 查今天的
- `addTodo(text, type?, date?)` — 添加（date 不传默认今天）
- `toggleTodo(id)` — 切换完成状态
- `deleteTodo(id)` — 删除

创建 `src/store/notes.ts`，实现：
- `addNote(content, category?)` — 添加灵感
- `getRecentNotes(limit?)` — 查最近 N 条

### Step 3: REST API

创建 `src/api/todos.ts` 和 `src/api/notes.ts`：

```
GET    /api/todos              → 今日待办（支持 ?date=YYYY-MM-DD）
POST   /api/todos              → 添加待办 { text, type?, date? }
PATCH  /api/todos/:id          → 勾选/取消
DELETE /api/todos/:id          → 删除

GET    /api/notes?limit=10     → 最近灵感
POST   /api/notes              → 添加灵感 { content, category? }
```

加一个简单的 Bearer Token 认证中间件保护 API。

### Step 4: 飞书 Bot

#### 4a. 在飞书开放平台创建应用
1. 去 https://open.feishu.cn 创建企业自建应用
2. 开启「机器人」能力
3. 配置消息事件订阅：`im.message.receive_v1`
4. 记下 App ID、App Secret、Verification Token、Encrypt Key

#### 4b. 实现飞书对接

创建 `src/feishu/verify.ts`：
- 处理飞书的 URL 验证（challenge-response）

创建 `src/feishu/client.ts`：
- `getTenantToken()` — 获取/缓存飞书 tenant_access_token
- `replyMessage(messageId, text)` — 回复消息
- `sendMessage(openId, text)` — 主动发消息（用于推送）

创建 `src/feishu/event.ts`：
- 处理 `im.message.receive_v1` 事件
- 做事件去重（同一条消息飞书可能推多次）
- 只处理文本消息，忽略 Bot 自己发的
- 提取文本后交给 AI 路由处理

### Step 5: AI 路由（核心）

创建 `src/ai/router.ts`：

**用 LLM 的 Tool Use 能力让 AI 自动执行操作。**

定义 6 个工具给 LLM：
1. `add_todo(text, type?, date?)` — 添加待办
2. `toggle_todo(todo_id)` — 勾选
3. `delete_todo(todo_id)` — 删除
4. `add_note(text)` — 记灵感
5. `list_todos(date?)` — 查看待办（支持指定日期）
6. `list_notes()` — 查看灵感

**处理流程（两轮调用）：**
1. 拿到用户消息 → 构建 system prompt（包含当前待办清单 + 今天日期）
2. 第一轮调 LLM：带工具定义，AI 决定调哪些工具
3. 执行所有工具调用，拿到结果
4. 第二轮调 LLM：不带工具，让 AI 根据执行结果生成自然语言回复

**System Prompt 要点：**
- 告诉 AI 今天的日期和星期几
- 附上当前待办清单（带 ID，方便 AI 匹配）
- 设定 AI 的性格（像朋友聊天，不像客服）
- 规则：操作非今天的待办前，先 list_todos(date) 查出 ID

**LLM 选择：**
- 可以用 OpenRouter 调 Claude Sonnet
- 也可以直接用 OpenAI API、Anthropic API 等
- 关键是要支持 Tool Use / Function Calling

### Step 6: 定时推送

创建 `src/scheduler/morning.ts`：
- 用 croner 库设置每天早上 9:00 的定时任务（注意时区）
- 拉取今天的待办，格式化成好看的消息
- 通过飞书 sendMessage 推送给用户

### Step 7: 主入口

创建 `src/index.ts`：
```typescript
// 加载环境变量
// 创建 Express app
// 挂载路由：
//   POST /feishu/webhook → 飞书消息回调
//   GET/POST/PATCH/DELETE /api/todos → REST API（带 auth）
//   GET/POST /api/notes → REST API（带 auth）
//   POST /api/push/morning → 手动触发推送（带 auth）
//   GET /health → 健康检查
// 启动定时任务
// 监听端口
```

### Step 8: 环境变量

创建 `.env`：
```
FEISHU_APP_ID=你的飞书应用ID
FEISHU_APP_SECRET=你的飞书应用密钥
FEISHU_VERIFICATION_TOKEN=飞书验证token
FEISHU_ENCRYPT_KEY=飞书加密key
FEISHU_OWNER_OPEN_ID=你的飞书open_id（用于接收推送）

OPENROUTER_API_KEY=你的OpenRouter密钥（或其他LLM的key）

PORT=3000
API_TOKEN=随便设一个密钥保护REST-API
```

### Step 9: 部署

推荐 Railway（免费额度够用）：
1. 代码推到 GitHub
2. Railway 关联 GitHub 仓库
3. 设置 Root Directory 为项目根目录
4. 添加所有环境变量
5. 之后每次 git push 自动部署

部署后把服务器地址填回飞书的事件订阅 URL：
```
https://你的域名/feishu/webhook
```

---

## 三、使用方式

部署完成后，在飞书里直接和 Bot 聊天：

- "帮我加个明天下午开会" → 自动添加到明天
- "今天还剩啥" → 列出今日待办
- "第3个做完了" → 自动勾选
- "看看周三的安排" → 查指定日期
- "记个想法：可以做个xx产品" → 记录灵感
- 每天早上 9 点自动收到今日清单推送

---

## 四、后续可扩展

- **桌面 Widget**：用 Ubersicht 等工具从 API 拉数据展示在桌面
- **周报生成**：根据一周的完成记录自动生成周报
- **多用户支持**：给 todo 表加 user_id 字段
- **提醒功能**：给 todo 加时间字段，到点推送提醒
