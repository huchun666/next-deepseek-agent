# 架构设计文档

## 概述

本项目是一个生产级 AI Agent 平台，采用 **ReAct（Reasoning + Acting）** 架构模式，
通过 Next.js App Router 提供 Web UI 和 API 服务，底层接入 Deepseek V4 大语言模型。

## 系统架构

```
┌─────────────────────────────────────────────────────────┐
│                      前端 (React)                        │
│  ChatContainer → useChat Hook → Zustand Store           │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTP / SSE
┌──────────────────────▼──────────────────────────────────┐
│                   API Layer (Next.js)                    │
│  /api/chat  │  /api/sessions  │  /api/health            │
│  Zod 校验   │  SSE 流式封装    │  统一错误响应            │
└──────────────────────┬──────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────┐
│                  Agent Orchestrator                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────────┐  │
│  │ Session  │  │   LLM    │  │    Tool Registry     │  │
│  │ Manager  │  │ Provider │  │  calculator/datetime │  │
│  └──────────┘  └──────────┘  └──────────────────────┘  │
└──────────────────────┬──────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────┐
│              Deepseek API (OpenAI Compatible)          │
│  deepseek-v4-flash  │  deepseek-v4-pro                 │
└─────────────────────────────────────────────────────────┘
```

## 核心模块

### 1. Agent Orchestrator（编排器）

**文件：** `src/lib/agent/core/agent.ts`

Agent 系统的核心引擎，实现 ReAct 循环：

```
用户输入 → 构建消息 → 调用 LLM → 解析响应
                                    │
                          ┌─────────┴─────────┐
                          │                   │
                     无工具调用            有工具调用
                          │                   │
                     返回最终回复      执行工具 → 结果反馈 → 再次调用 LLM
```

关键设计决策：

- **最大工具轮次限制**（默认 10 轮），防止无限循环
- **流式和非流式双模式**，通过 AsyncGenerator 统一事件模型
- **配置可覆盖**，每次请求可指定 model、temperature 等参数

### 2. LLM Provider（模型层）

**文件：** `src/lib/agent/llm/deepseek.ts`

采用 **Provider 抽象模式**，定义统一接口：

```typescript
interface LLMProvider {
  complete(request): Promise<CompletionResponse>;  // 非流式
  stream(request): AsyncGenerator<StreamChunk>;     // 流式
  healthCheck(): Promise<boolean>;                  // 健康检查
}
```

Deepseek 实现基于 OpenAI SDK，只需修改 `baseURL` 和 `apiKey`。
切换其他模型提供商只需实现同一接口。

### 3. Tool Registry（工具系统）

**文件：** `src/lib/agent/tools/registry.ts`

注册表模式管理工具：

```
ToolRegistry
  ├── register(tool)     # 注册工具
  ├── getDefinitions()   # 获取工具描述（供 LLM 使用）
  ├── execute(name, args, context)  # 执行工具
  └── listTools()        # 列出所有工具
```

每个工具包含：
- **定义**（name, description, parameters JSON Schema）
- **处理器**（handler 函数）

内置工具：
| 工具 | 功能 |
|------|------|
| calculator | 安全数学表达式计算 |
| datetime | 获取当前日期时间（支持时区） |

### 4. Session Manager（会话管理）

**文件：** `src/lib/agent/session/manager.ts`

当前使用内存 Map 存储，接口设计便于替换：

```typescript
class SessionManager {
  create(title?): Session
  get(sessionId): Session | undefined
  addMessage(sessionId, message): Session
  delete(sessionId): boolean
  list(): Session[]
}
```

生产环境替换方案：
- **Redis**：`Map` → Redis Hash + TTL
- **PostgreSQL**：`Map` → Prisma/Drizzle ORM

### 5. 流式事件协议

Agent 通过 SSE 推送以下事件类型：

| 事件 | 说明 |
|------|------|
| `message_start` | 消息开始 |
| `content_delta` | 文本内容增量 |
| `reasoning_delta` | 推理内容增量 |
| `tool_call_start` | 工具调用开始 |
| `tool_call_delta` | 工具参数增量 |
| `tool_result` | 工具执行结果 |
| `message_end` | 消息结束 |
| `error` | 错误 |
| `done` | 全部完成 |

## 数据流

### 流式对话时序

```
Client                    API                  Agent                Deepseek
  │                        │                     │                     │
  │── POST /api/chat ─────►│                     │                     │
  │                        │── runStream() ─────►│                     │
  │                        │                     │── stream() ────────►│
  │                        │                     │◄── content_delta ───│
  │◄── SSE: content_delta ─│◄── yield event ─────│                     │
  │                        │                     │◄── tool_call ───────│
  │                        │                     │── execute tool ──►  │
  │                        │                     │── stream() ────────►│
  │◄── SSE: content_delta ─│◄── yield event ─────│◄── content_delta ───│
  │◄── SSE: done ──────────│◄── yield done ──────│                     │
```

## 错误处理

三层错误处理策略：

1. **Zod 校验** — API 入口参数校验，返回 400
2. **AppError** — 业务错误（会话不存在、工具失败等），带错误码
3. **normalizeError** — 兜底未知错误，统一格式

```typescript
enum ErrorCode {
  VALIDATION_ERROR,
  SESSION_NOT_FOUND,
  LLM_ERROR,
  TOOL_ERROR,
  AGENT_ERROR,
  INTERNAL_ERROR,
}
```

## 安全考虑

- API Key 仅通过环境变量配置，不暴露给前端
- 工具执行有参数校验和沙箱隔离（calculator 不使用 eval）
- 会话消息数上限防止内存溢出
- 工具调用轮次上限防止无限循环
- 输入长度限制（10000 字符）

## 部署建议

### Vercel

```bash
vercel deploy
```

环境变量在 Vercel Dashboard 中配置 `DEEPSEEK_API_KEY`。

### Docker

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY . .
RUN npm run build
EXPOSE 4000
CMD ["npm", "start"]
```

### 生产优化

1. **会话持久化** — 替换内存存储为 Redis/PostgreSQL
2. **限流** — 在 API 层添加 rate limiting（见 config 中的 RATE_LIMIT_CONFIG）
3. **监控** — 接入 APM（如 Sentry、Datadog）
4. **日志** — 替换 console 为 pino/winston，接入 ELK
5. **缓存** — LLM 响应缓存（相同 prompt 复用）

## 扩展路线图

- [ ] Redis 会话持久化
- [ ] 用户认证（NextAuth.js）
- [ ] RAG 知识库检索工具
- [ ] Web Search 工具
- [ ] 多 Agent 协作
- [ ] MCP 协议支持
- [ ] 对话导出/分享
- [ ] Token 用量统计
