/**
 * 聊天状态管理 (Zustand)
 *
 * 管理会话列表、当前会话、消息和 UI 状态。
 */

import { create } from "zustand";
import type {
  AgentConfig,
  ChatMessage,
  ChatSession,
  ChatStatus,
} from "@/types/chat";

interface ChatState {
  // 会话
  sessions: ChatSession[];
  currentSessionId: string | null;

  // 消息
  messages: ChatMessage[];

  // UI 状态
  status: ChatStatus;
  error: string | null;
  sidebarOpen: boolean;

  // Agent 配置
  config: AgentConfig;

  // Actions
  setSessions: (sessions: ChatSession[]) => void;
  setCurrentSessionId: (id: string | null) => void;
  setMessages: (messages: ChatMessage[]) => void;
  addMessage: (message: ChatMessage) => void;
  updateLastMessage: (content: string) => void;
  appendToLastMessage: (delta: string) => void;
  appendReasoningToLastMessage: (delta: string) => void;
  setStatus: (status: ChatStatus) => void;
  setError: (error: string | null) => void;
  toggleSidebar: () => void;
  setConfig: (config: Partial<AgentConfig>) => void;
  reset: () => void;
}

const DEFAULT_CONFIG: AgentConfig = {
  model: "deepseek-v4-flash",
  thinkingEnabled: false,
  temperature: 0.7,
};

export const useChatStore = create<ChatState>((set, get) => ({
  sessions: [],
  currentSessionId: null,
  messages: [],
  status: "idle",
  error: null,
  sidebarOpen: true,
  config: DEFAULT_CONFIG,

  setSessions: (sessions) => set({ sessions }),

  setCurrentSessionId: (id) => set({ currentSessionId: id }),

  setMessages: (messages) => set({ messages }),

  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),

  updateLastMessage: (content) =>
    set((state) => {
      const messages = [...state.messages];
      const last = messages[messages.length - 1];
      if (last) {
        messages[messages.length - 1] = { ...last, content };
      }
      return { messages };
    }),

  appendToLastMessage: (delta) =>
    set((state) => {
      const messages = [...state.messages];
      const last = messages[messages.length - 1];
      if (last) {
        messages[messages.length - 1] = {
          ...last,
          content: last.content + delta,
        };
      }
      return { messages };
    }),

  appendReasoningToLastMessage: (delta) =>
    set((state) => {
      const messages = [...state.messages];
      const last = messages[messages.length - 1];
      if (last) {
        messages[messages.length - 1] = {
          ...last,
          reasoningContent: (last.reasoningContent ?? "") + delta,
        };
      }
      return { messages };
    }),

  setStatus: (status) => set({ status }),

  setError: (error) => set({ error }),

  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),

  setConfig: (config) =>
    set((state) => ({ config: { ...state.config, ...config } })),

  reset: () =>
    set({
      messages: [],
      currentSessionId: null,
      status: "idle",
      error: null,
    }),
}));
