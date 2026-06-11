/**
 * LLM Provider 抽象接口
 *
 * 定义 LLM 提供商的统一接口，便于切换不同模型后端。
 * 当前实现：DeepseekProvider
 * 可扩展：OpenAIProvider, AnthropicProvider 等
 */

import type { Message, ToolDefinition } from "../core/types";

/** LLM 完成请求参数 */
export interface CompletionRequest {
  messages: Message[];
  tools?: ToolDefinition[];
  model: string;
  temperature: number;
  stream: boolean;
  thinkingEnabled?: boolean;
  reasoningEffort?: "low" | "medium" | "high";
}

/** LLM 非流式响应 */
export interface CompletionResponse {
  content: string | null;
  reasoningContent?: string;
  toolCalls?: Array<{
    id: string;
    name: string;
    arguments: string;
  }>;
  finishReason: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/** 流式 chunk */
export interface StreamChunk {
  type: "content" | "reasoning" | "tool_call" | "done";
  content?: string;
  reasoningContent?: string;
  toolCall?: {
    index: number;
    id?: string;
    name?: string;
    arguments?: string;
  };
  finishReason?: string;
  usage?: CompletionResponse["usage"];
}

/** LLM Provider 接口 */
export interface LLMProvider {
  /** Provider 名称 */
  readonly name: string;

  /** 非流式补全 */
  complete(request: CompletionRequest): Promise<CompletionResponse>;

  /** 流式补全，返回 AsyncGenerator */
  stream(request: CompletionRequest): AsyncGenerator<StreamChunk>;

  /** 健康检查 */
  healthCheck(): Promise<boolean>;
}
