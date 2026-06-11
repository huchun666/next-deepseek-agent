/**
 * Agent 核心类型定义
 *
 * 本文件定义了整个 Agent 系统的核心数据结构，
 * 包括消息、工具、会话、流式事件等类型。
 * 所有模块应从此处导入类型，保持类型一致性。
 */

/** 消息角色，与 OpenAI/Deepseek API 保持一致 */
export type MessageRole = "system" | "user" | "assistant" | "tool";

/** 工具调用请求（模型发起） */
export interface ToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

/** 单条对话消息 */
export interface Message {
  id: string;
  role: MessageRole;
  content: string | null;
  /** 助手消息可能包含的工具调用 */
  toolCalls?: ToolCall[];
  /** 工具响应消息关联的调用 ID */
  toolCallId?: string;
  /** 消息创建时间戳 */
  createdAt: number;
  /** 推理/思考内容（Deepseek thinking mode） */
  reasoningContent?: string;
}

/** 工具参数 JSON Schema 定义 */
export interface ToolParameterSchema {
  type: "object";
  properties: Record<
    string,
    {
      type: string;
      description: string;
      enum?: string[];
    }
  >;
  required?: string[];
}

/** 工具定义（注册到 Agent 的工具描述） */
export interface ToolDefinition {
  name: string;
  description: string;
  parameters: ToolParameterSchema;
}

/** 工具执行上下文 */
export interface ToolContext {
  sessionId: string;
  userId?: string;
}

/** 工具执行结果 */
export interface ToolResult {
  success: boolean;
  output: string;
  error?: string;
}

/** 工具处理器函数签名 */
export type ToolHandler = (
  args: Record<string, unknown>,
  context: ToolContext
) => Promise<ToolResult>;

/** 完整工具注册项 */
export interface RegisteredTool extends ToolDefinition {
  handler: ToolHandler;
}

/** Agent 运行配置 */
export interface AgentConfig {
  /** 使用的模型 ID */
  model: string;
  /** 系统提示词 */
  systemPrompt: string;
  /** 最大工具调用轮次（防止无限循环） */
  maxToolRounds: number;
  /** 温度参数 */
  temperature: number;
  /** 是否启用流式输出 */
  stream: boolean;
  /** 是否启用思考模式 */
  thinkingEnabled: boolean;
  /** 推理强度 */
  reasoningEffort: "low" | "medium" | "high";
}

/** 会话元数据 */
export interface Session {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, unknown>;
}

/** 流式事件类型 */
export type StreamEventType =
  | "message_start"
  | "content_delta"
  | "reasoning_delta"
  | "tool_call_start"
  | "tool_call_delta"
  | "tool_call_end"
  | "tool_result"
  | "message_end"
  | "error"
  | "done";

/** 流式事件载荷 */
export interface StreamEvent {
  type: StreamEventType;
  data: Record<string, unknown>;
}

/** Agent 运行结果 */
export interface AgentRunResult {
  sessionId: string;
  message: Message;
  toolCallsExecuted: number;
  totalTokens?: number;
}
