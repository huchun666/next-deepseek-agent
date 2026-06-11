/**
 * 前端聊天相关类型
 */

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  reasoningContent?: string;
  toolCalls?: Array<{
    id: string;
    name: string;
    arguments: string;
  }>;
  isStreaming?: boolean;
  createdAt: number;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messageCount?: number;
}

export interface AgentConfig {
  model: string;
  thinkingEnabled: boolean;
  temperature: number;
}

export type ChatStatus = "idle" | "loading" | "streaming" | "error";
