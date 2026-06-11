/**
 * 聊天 Hook
 *
 * 封装与 Agent API 的交互逻辑，包括：
 * - 会话管理
 * - 流式消息发送
 * - SSE 事件解析
 */

"use client";

import { useCallback } from "react";
import { useChatStore } from "@/store/chatStore";
import type { ChatMessage } from "@/types/chat";

export function useChat() {
  const sessions = useChatStore((s) => s.sessions);
  const currentSessionId = useChatStore((s) => s.currentSessionId);
  const messages = useChatStore((s) => s.messages);
  const status = useChatStore((s) => s.status);
  const error = useChatStore((s) => s.error);
  const sidebarOpen = useChatStore((s) => s.sidebarOpen);
  const config = useChatStore((s) => s.config);
  const toggleSidebar = useChatStore((s) => s.toggleSidebar);
  const setConfig = useChatStore((s) => s.setConfig);

  /** 加载会话列表 */
  const loadSessions = useCallback(async () => {
    const { setSessions, setError } = useChatStore.getState();
    try {
      const res = await fetch("/api/sessions");
      const data = await res.json();
      if (data.sessions) {
        setSessions(data.sessions);
      }
    } catch {
      setError("加载会话列表失败");
    }
  }, []);

  /** 加载指定会话的消息 */
  const loadSession = useCallback(async (sessionId: string) => {
    const { setCurrentSessionId, setMessages, setError } =
      useChatStore.getState();
    try {
      const res = await fetch(`/api/sessions/${sessionId}`);
      const data = await res.json();
      if (data.session) {
        setCurrentSessionId(sessionId);
        setMessages(
          data.session.messages
            .filter(
              (m: { role: string }) =>
                m.role === "user" || m.role === "assistant"
            )
            .map(
              (m: {
                id: string;
                role: string;
                content: string;
                reasoningContent?: string;
                createdAt: number;
              }) => ({
                id: m.id,
                role: m.role as "user" | "assistant",
                content: m.content ?? "",
                reasoningContent: m.reasoningContent,
                createdAt: m.createdAt,
              })
            )
        );
      }
    } catch {
      setError("加载会话失败");
    }
  }, []);

  /** 创建新会话 */
  const createSession = useCallback(() => {
    const { reset, setCurrentSessionId, setMessages } =
      useChatStore.getState();
    reset();
    setCurrentSessionId(null);
    setMessages([]);
  }, []);

  /** 删除会话 */
  const deleteSession = useCallback(async (sessionId: string) => {
    const { sessions, currentSessionId, setSessions, reset, setError } =
      useChatStore.getState();
    try {
      await fetch(`/api/sessions/${sessionId}`, { method: "DELETE" });
      setSessions(sessions.filter((s) => s.id !== sessionId));
      if (currentSessionId === sessionId) {
        reset();
      }
    } catch {
      setError("删除会话失败");
    }
  }, []);

  /** 发送消息（流式） */
  const sendMessage = useCallback(async (content: string) => {
    const store = useChatStore.getState();
    if (!content.trim() || store.status === "streaming") return;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: content.trim(),
      createdAt: Date.now(),
    };
    store.addMessage(userMessage);

    const assistantMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: "",
      isStreaming: true,
      createdAt: Date.now(),
    };
    store.addMessage(assistantMessage);
    store.setStatus("streaming");
    store.setError(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(store.currentSessionId
            ? { sessionId: store.currentSessionId }
            : {}),
          message: content.trim(),
          stream: true,
          config: store.config,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error?.message ?? "请求失败");
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("无法读取响应流");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6);
          if (!jsonStr) continue;

          try {
            const event = JSON.parse(jsonStr);
            handleStreamEvent(event);
          } catch {
            // 忽略解析失败的行
          }
        }
      }

      // 标记流式结束
      const { messages: currentMessages, setMessages, setStatus } =
        useChatStore.getState();
      const last = currentMessages[currentMessages.length - 1];
      if (last?.isStreaming) {
        setMessages(
          currentMessages.map((m, i) =>
            i === currentMessages.length - 1
              ? { ...m, isStreaming: false }
              : m
          )
        );
      }

      setStatus("idle");

      // 刷新会话列表（新对话会出现在侧边栏）
      const { setSessions, setError } = useChatStore.getState();
      try {
        const listRes = await fetch("/api/sessions");
        const listData = await listRes.json();
        if (listData.sessions) {
          setSessions(listData.sessions);
        }
      } catch {
        setError("加载会话列表失败");
      }
    } catch (error) {
      const { setStatus, setError, messages: currentMessages, setMessages } =
        useChatStore.getState();
      setStatus("error");
      setError(error instanceof Error ? error.message : "发送失败");
      const last = currentMessages[currentMessages.length - 1];
      if (last?.role === "assistant" && !last.content) {
        setMessages(currentMessages.slice(0, -1));
      }
    }
  }, []);

  return {
    sessions,
    currentSessionId,
    messages,
    status,
    error,
    sidebarOpen,
    config,
    loadSessions,
    loadSession,
    createSession,
    deleteSession,
    sendMessage,
    toggleSidebar,
    setConfig,
  };
}

/** 处理 SSE 流式事件 */
function handleStreamEvent(event: {
  type: string;
  data: Record<string, unknown>;
}) {
  const store = useChatStore.getState();

  switch (event.type) {
    case "content_delta":
      store.appendToLastMessage(event.data.content as string);
      break;

    case "reasoning_delta":
      store.appendReasoningToLastMessage(event.data.content as string);
      break;

    case "message_start":
      if (event.data.sessionId && !store.currentSessionId) {
        store.setCurrentSessionId(event.data.sessionId as string);
      }
      break;

    case "error":
      store.setError(event.data.message as string);
      store.setStatus("error");
      break;

    case "done":
      store.setStatus("idle");
      break;
  }
}
