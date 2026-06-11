# Deepseek Agent

基于 **Next.js 16** + **Deepseek V4** 构建的生产级 AI Agent 平台。

## 特性

- **ReAct Agent 架构** — 推理 + 工具调用循环，支持多轮自主决策
- **Deepseek V4 接入** — 兼容 OpenAI SDK，支持 flash/pro 双模型切换
- **流式 SSE 响应** — 实时打字机效果，支持推理过程展示
- **工具系统** — 可扩展的工具注册表，内置计算器、日期时间工具
- **会话管理** — 多会话 CRUD，自动标题生成
- **生产级架构** — 分层设计、统一错误处理、结构化日志、Zod 校验

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env.local
```

编辑 `.env.local`，填入你的 Deepseek API Key：

```
DEEPSEEK_API_KEY=sk-xxxxxxxx
```

> API Key 申请地址：https://platform.deepseek.com/

### 3. 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:3000

### 4. 生产构建

```bash
npm run build
npm start
```

## 项目结构

```
src/
├── app/                    # Next.js App Router
│   ├── api/                # API 路由
│   │   ├── chat/           # Agent 对话接口（SSE 流式）
│   │   ├── sessions/       # 会话 CRUD
│   │   └── health/         # 健康检查
│   ├── layout.tsx
│   └── page.tsx
├── components/             # React 组件
│   └── chat/               # 聊天 UI 组件
├── hooks/                  # 自定义 Hooks
├── lib/
│   ├── agent/              # Agent 核心引擎
│   │   ├── core/           # 编排器、类型、配置
│   │   ├── llm/            # LLM Provider（Deepseek）
│   │   ├── tools/          # 工具注册表 + 内置工具
│   │   └── session/        # 会话管理
│   ├── api/                # API 工具（SSE、响应封装）
│   ├── utils/              # 日志、错误、ID 生成
│   └── validations/        # Zod 校验 Schema
├── store/                  # Zustand 状态管理
└── types/                  # 前端类型定义
```

## API 文档

### POST /api/chat

发送消息给 Agent，支持流式和非流式。

**请求体：**

```json
{
  "sessionId": "uuid（可选，不传则自动创建）",
  "message": "用户消息",
  "stream": true,
  "config": {
    "model": "deepseek-v4-flash",
    "thinkingEnabled": false,
    "temperature": 0.7
  }
}
```

**流式响应（SSE）：**

```
data: {"type":"content_delta","data":{"content":"你好"}}
data: {"type":"done","data":{}}
```

### GET /api/sessions

获取所有会话列表。

### POST /api/sessions

创建新会话。

### GET /api/health

健康检查，返回 LLM 连接状态和会话统计。

## 扩展指南

### 添加自定义工具

在 `src/lib/agent/tools/builtin/` 下创建工具文件：

```typescript
import type { RegisteredTool } from "../../core/types";

export const myTool: RegisteredTool = {
  name: "my_tool",
  description: "工具描述",
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", description: "查询参数" },
    },
    required: ["query"],
  },
  handler: async (args, context) => {
    return { success: true, output: "结果" };
  },
};
```

然后在 `src/lib/agent/tools/registry.ts` 中注册。

### 切换 LLM Provider

实现 `LLMProvider` 接口（见 `src/lib/agent/llm/provider.ts`），
在 `getLLMProvider()` 工厂函数中切换实例。

### 持久化会话

当前使用内存存储。生产环境建议：

- **Redis** — 高频读写 + TTL 自动过期
- **PostgreSQL** — 复杂查询 + 长期持久化

替换 `SessionManager` 中的 `Map` 为对应存储后端即可。

## 技术栈

| 层级 | 技术 |
|------|------|
| 框架 | Next.js 16 (App Router) |
| 语言 | TypeScript 5 |
| UI | Tailwind CSS 4 + Lucide Icons |
| 状态 | Zustand |
| LLM | Deepseek V4 (OpenAI SDK) |
| 校验 | Zod |
| 样式 | Tailwind CSS 4 |

## 架构文档

详细架构设计请参阅 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## License

MIT
