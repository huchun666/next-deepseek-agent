/**
 * Agent 编排器
 *
 * Agent 系统的核心引擎，负责：
 * 1. 接收用户输入
 * 2. 调用 LLM 生成响应
 * 3. 处理工具调用循环（ReAct 模式）
 * 4. 流式输出事件
 *
 * 架构模式：ReAct (Reasoning + Acting)
 * - 模型推理 → 决定是否调用工具 → 执行工具 → 将结果反馈给模型 → 循环
 */

import type {
  AgentConfig,
  Message,
  StreamEvent,
  ToolCall,
} from "../core/types";
import { DEFAULT_AGENT_CONFIG } from "../core/config";
import { getLLMProvider } from "../llm/deepseek";
import type { StreamChunk } from "../llm/provider";
import { getSessionManager } from "../session/manager";
import { getToolRegistry } from "../tools/registry";
import { AppError, ErrorCode } from "@/lib/utils/errors";
import { generateId } from "@/lib/utils/id";
import { logger } from "@/lib/utils/logger";

export class AgentOrchestrator {
  private config: AgentConfig;

  constructor(config?: Partial<AgentConfig>) {
    this.config = { ...DEFAULT_AGENT_CONFIG, ...config };
  }

  /**
   * 运行 Agent（非流式）
   * 适用于简单场景或测试
   */
  async run(sessionId: string, userMessage: string): Promise<Message> {
    const sessionManager = getSessionManager();
    const llm = getLLMProvider();
    const toolRegistry = getToolRegistry();

    // 添加用户消息
    const userMsg: Message = {
      id: generateId(),
      role: "user",
      content: userMessage,
      createdAt: Date.now(),
    };
    sessionManager.addMessage(sessionId, userMsg);

    let toolRounds = 0;

    while (toolRounds <= this.config.maxToolRounds) {
      const messages = this.buildMessages(sessionId);
      const response = await llm.complete({
        messages,
        tools: toolRegistry.getDefinitions(),
        model: this.config.model,
        temperature: this.config.temperature,
        stream: false,
        thinkingEnabled: this.config.thinkingEnabled,
        reasoningEffort: this.config.reasoningEffort,
      });

      // 无工具调用，返回最终回复
      if (!response.toolCalls?.length) {
        const assistantMsg: Message = {
          id: generateId(),
          role: "assistant",
          content: response.content,
          reasoningContent: response.reasoningContent,
          createdAt: Date.now(),
        };
        sessionManager.addMessage(sessionId, assistantMsg);
        return assistantMsg;
      }

      // 处理工具调用
      toolRounds++;
      await this.handleToolCalls(
        sessionId,
        response.content,
        response.toolCalls,
        response.reasoningContent
      );
    }

    throw new AppError(
      ErrorCode.AGENT_ERROR,
      `工具调用轮次超过上限 (${this.config.maxToolRounds})`
    );
  }

  /**
   * 运行 Agent（流式）
   * 通过 AsyncGenerator 推送 SSE 事件
   */
  async *runStream(
    sessionId: string,
    userMessage: string
  ): AsyncGenerator<StreamEvent> {
    const sessionManager = getSessionManager();
    const llm = getLLMProvider();
    const toolRegistry = getToolRegistry();

    // 添加用户消息
    const userMsg: Message = {
      id: generateId(),
      role: "user",
      content: userMessage,
      createdAt: Date.now(),
    };
    sessionManager.addMessage(sessionId, userMsg);

    yield { type: "message_start", data: { sessionId } };

    let toolRounds = 0;

    while (toolRounds <= this.config.maxToolRounds) {
      const messages = this.buildMessages(sessionId);
      const stream = llm.stream({
        messages,
        tools: toolRegistry.getDefinitions(),
        model: this.config.model,
        temperature: this.config.temperature,
        stream: true,
        thinkingEnabled: this.config.thinkingEnabled,
        reasoningEffort: this.config.reasoningEffort,
      });

      // 收集流式响应
      let content = "";
      let reasoningContent = "";
      const toolCallsMap = new Map<
        number,
        { id: string; name: string; arguments: string }
      >();
      let finishReason = "";

      for await (const chunk of stream) {
        const events = this.processStreamChunk(
          chunk,
          toolCallsMap,
          (c) => {
            content += c;
          },
          (r) => {
            reasoningContent += r;
          }
        );
        for (const event of events) {
          yield event;
        }

        if (chunk.type === "done") {
          finishReason = chunk.finishReason ?? "stop";
        }
      }

      const toolCalls = Array.from(toolCallsMap.values());

      // 无工具调用，保存并结束
      if (!toolCalls.length || finishReason === "stop") {
        const assistantMsg: Message = {
          id: generateId(),
          role: "assistant",
          content: content || null,
          reasoningContent: reasoningContent || undefined,
          toolCalls: toolCalls.length
            ? toolCalls.map((tc) => ({
                id: tc.id,
                type: "function" as const,
                function: {
                  name: tc.name,
                  arguments: tc.arguments,
                },
              }))
            : undefined,
          createdAt: Date.now(),
        };
        sessionManager.addMessage(sessionId, assistantMsg);

        yield {
          type: "message_end",
          data: {
            messageId: assistantMsg.id,
            content: assistantMsg.content,
          },
        };
        yield { type: "done", data: {} };
        return;
      }

      // 执行工具调用
      toolRounds++;
      await this.handleToolCalls(
        sessionId,
        content,
        toolCalls,
        reasoningContent
      );

      for (const tc of toolCalls) {
        yield {
          type: "tool_result",
          data: { toolName: tc.name, toolCallId: tc.id },
        };
      }
    }

    yield {
      type: "error",
      data: { message: "工具调用轮次超过上限" },
    };
  }

  /** 构建发送给 LLM 的消息列表（含 system prompt） */
  private buildMessages(sessionId: string): Message[] {
    const sessionManager = getSessionManager();
    const history = sessionManager.getMessages(sessionId);

    const systemMessage: Message = {
      id: "system",
      role: "system",
      content: this.config.systemPrompt,
      createdAt: 0,
    };

    return [systemMessage, ...history];
  }

  /** 处理工具调用并写入会话 */
  private async handleToolCalls(
    sessionId: string,
    content: string | null,
    toolCalls: Array<{ id: string; name: string; arguments: string }>,
    reasoningContent?: string
  ): Promise<void> {
    const sessionManager = getSessionManager();
    const toolRegistry = getToolRegistry();

    // 保存助手消息（含 tool_calls）
    const assistantMsg: Message = {
      id: generateId(),
      role: "assistant",
      content,
      reasoningContent,
      toolCalls: toolCalls.map((tc) => ({
        id: tc.id,
        type: "function" as const,
        function: { name: tc.name, arguments: tc.arguments },
      })),
      createdAt: Date.now(),
    };
    sessionManager.addMessage(sessionId, assistantMsg);

    // 执行每个工具并保存结果
    for (const tc of toolCalls) {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.arguments);
      } catch {
        logger.warn(`工具参数解析失败: ${tc.name}`, {
          arguments: tc.arguments,
        });
      }

      const result = await toolRegistry.execute(tc.name, args, {
        sessionId,
      });

      const toolMsg: Message = {
        id: generateId(),
        role: "tool",
        content: result.success ? result.output : `错误: ${result.error}`,
        toolCallId: tc.id,
        createdAt: Date.now(),
      };
      sessionManager.addMessage(sessionId, toolMsg);
    }
  }

  /** 将 LLM 流式 chunk 转换为 StreamEvent */
  private processStreamChunk(
    chunk: StreamChunk,
    toolCallsMap: Map<
      number,
      { id: string; name: string; arguments: string }
    >,
    onContent: (content: string) => void,
    onReasoning: (reasoning: string) => void
  ): StreamEvent[] {
    const events: StreamEvent[] = [];

    switch (chunk.type) {
      case "content":
        if (chunk.content) {
          onContent(chunk.content);
          events.push({
            type: "content_delta",
            data: { content: chunk.content },
          });
        }
        break;

      case "reasoning":
        if (chunk.reasoningContent) {
          onReasoning(chunk.reasoningContent);
          events.push({
            type: "reasoning_delta",
            data: { content: chunk.reasoningContent },
          });
        }
        break;

      case "tool_call":
        if (chunk.toolCall) {
          const { index, id, name, arguments: args } = chunk.toolCall;
          if (!toolCallsMap.has(index)) {
            toolCallsMap.set(index, {
              id: id ?? generateId(),
              name: name ?? "",
              arguments: args ?? "",
            });
            if (name) {
              events.push({
                type: "tool_call_start",
                data: { toolName: name, index },
              });
            }
          } else {
            const existing = toolCallsMap.get(index)!;
            if (id) existing.id = id;
            if (name) existing.name = name;
            if (args) existing.arguments += args;
            events.push({
              type: "tool_call_delta",
              data: { index, arguments: args },
            });
          }
        }
        break;
    }

    return events;
  }
}

/** 创建 Agent 实例的工厂函数 */
export function createAgent(config?: Partial<AgentConfig>): AgentOrchestrator {
  return new AgentOrchestrator(config);
}
