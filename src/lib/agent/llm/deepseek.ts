/**
 * Deepseek LLM Provider
 *
 * 基于 OpenAI SDK 实现 Deepseek API 接入。
 * Deepseek API 兼容 OpenAI Chat Completions 格式，
 * 只需修改 baseURL 和 apiKey 即可使用。
 *
 * @see https://api-docs.deepseek.com/
 */

import OpenAI from "openai";
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "openai/resources/chat/completions";
import { DEEPSEEK_CONFIG } from "../core/config";
import type { Message, ToolDefinition } from "../core/types";
import { AppError, ErrorCode } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import type {
  CompletionRequest,
  CompletionResponse,
  LLMProvider,
  StreamChunk,
} from "./provider";

/** 将内部 Message 转换为 OpenAI 格式 */
function toOpenAIMessages(
  messages: Message[]
): ChatCompletionMessageParam[] {
  return messages.map((msg) => {
    if (msg.role === "tool") {
      return {
        role: "tool" as const,
        content: msg.content ?? "",
        tool_call_id: msg.toolCallId!,
      };
    }

    if (msg.role === "assistant" && msg.toolCalls?.length) {
      return {
        role: "assistant" as const,
        content: msg.content,
        tool_calls: msg.toolCalls.map((tc) => ({
          id: tc.id,
          type: "function" as const,
          function: {
            name: tc.function.name,
            arguments: tc.function.arguments,
          },
        })),
      };
    }

    return {
      role: msg.role as "system" | "user" | "assistant",
      content: msg.content ?? "",
    };
  });
}

/** 将内部 ToolDefinition 转换为 OpenAI 格式 */
function toOpenAITools(tools: ToolDefinition[]): ChatCompletionTool[] {
  return tools.map((tool) => ({
    type: "function" as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters as unknown as Record<string, unknown>,
    },
  }));
}

export class DeepseekProvider implements LLMProvider {
  readonly name = "deepseek";
  private client: OpenAI;

  constructor(apiKey?: string, baseURL?: string) {
    const key = apiKey ?? DEEPSEEK_CONFIG.apiKey;
    if (!key) {
      logger.warn("Deepseek API key 未配置，请在 .env 中设置 DEEPSEEK_API_KEY");
    }

    this.client = new OpenAI({
      apiKey: key,
      baseURL: baseURL ?? DEEPSEEK_CONFIG.baseURL,
    });
  }

  /** 构建请求体公共参数 */
  private buildRequestParams(request: CompletionRequest) {
    const baseParams = {
      model: request.model,
      messages: toOpenAIMessages(request.messages),
      temperature: request.temperature,
      stream: request.stream,
      ...(request.tools?.length
        ? {
            tools: toOpenAITools(request.tools),
            tool_choice: "auto" as const,
          }
        : {}),
      ...(request.thinkingEnabled
        ? {
            thinking: { type: "enabled" as const },
            reasoning_effort: request.reasoningEffort ?? "medium",
          }
        : {}),
    };

    return baseParams;
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    try {
      const params = this.buildRequestParams({ ...request, stream: false });
      const response = await this.client.chat.completions.create(
        params as unknown as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming
      );

      const choice = response.choices[0];
      if (!choice) {
        throw new AppError(ErrorCode.LLM_ERROR, "模型未返回有效响应");
      }

      const message = choice.message;

      return {
        content: message.content,
        reasoningContent: (message as unknown as { reasoning_content?: string })
          .reasoning_content,
        toolCalls: message.tool_calls?.map((tc) => ({
          id: tc.id,
          name: tc.type === "function" ? tc.function.name : "",
          arguments:
            tc.type === "function" ? tc.function.arguments : "",
        })),
        finishReason: choice.finish_reason ?? "stop",
        usage: response.usage
          ? {
              promptTokens: response.usage.prompt_tokens,
              completionTokens: response.usage.completion_tokens,
              totalTokens: response.usage.total_tokens,
            }
          : undefined,
      };
    } catch (error) {
      logger.error("Deepseek API 调用失败", { error: String(error) });
      if (error instanceof AppError) throw error;
      throw new AppError(
        ErrorCode.LLM_ERROR,
        `Deepseek API 错误: ${error instanceof Error ? error.message : "未知错误"}`
      );
    }
  }

  async *stream(request: CompletionRequest): AsyncGenerator<StreamChunk> {
    try {
      const params = this.buildRequestParams({ ...request, stream: true });
      const stream = await this.client.chat.completions.create(
        params as unknown as OpenAI.Chat.Completions.ChatCompletionCreateParamsStreaming
      );

      // OpenAI SDK 流式响应
      for await (const chunk of stream as AsyncIterable<{
        choices: Array<{
          delta: {
            content?: string | null;
            reasoning_content?: string | null;
            tool_calls?: Array<{
              index: number;
              id?: string;
              function?: { name?: string; arguments?: string };
            }>;
          };
          finish_reason?: string | null;
        }>;
        usage?: {
          prompt_tokens: number;
          completion_tokens: number;
          total_tokens: number;
        };
      }>) {
        const choice = chunk.choices[0];
        if (!choice) continue;

        const delta = choice.delta;

        // 推理内容流
        if (delta.reasoning_content) {
          yield {
            type: "reasoning",
            reasoningContent: delta.reasoning_content,
          };
        }

        // 文本内容流
        if (delta.content) {
          yield { type: "content", content: delta.content };
        }

        // 工具调用流
        if (delta.tool_calls) {
          for (const tc of delta.tool_calls) {
            yield {
              type: "tool_call",
              toolCall: {
                index: tc.index,
                id: tc.id,
                name: tc.function?.name,
                arguments: tc.function?.arguments,
              },
            };
          }
        }

        // 结束
        if (choice.finish_reason) {
          yield {
            type: "done",
            finishReason: choice.finish_reason,
            usage: chunk.usage
              ? {
                  promptTokens: chunk.usage.prompt_tokens,
                  completionTokens: chunk.usage.completion_tokens,
                  totalTokens: chunk.usage.total_tokens,
                }
              : undefined,
          };
        }
      }
    } catch (error) {
      logger.error("Deepseek 流式 API 调用失败", { error: String(error) });
      throw new AppError(
        ErrorCode.LLM_ERROR,
        `Deepseek 流式 API 错误: ${error instanceof Error ? error.message : "未知错误"}`
      );
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      if (!DEEPSEEK_CONFIG.apiKey) return false;
      await this.complete({
        messages: [
          {
            id: "health",
            role: "user",
            content: "ping",
            createdAt: Date.now(),
          },
        ],
        model: DEEPSEEK_CONFIG.defaultModel,
        temperature: 0,
        stream: false,
      });
      return true;
    } catch {
      return false;
    }
  }
}

/** 单例 Provider 实例 */
let providerInstance: DeepseekProvider | null = null;

export function getLLMProvider(): DeepseekProvider {
  if (!providerInstance) {
    providerInstance = new DeepseekProvider();
  }
  return providerInstance;
}
