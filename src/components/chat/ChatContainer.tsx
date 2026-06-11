"use client";

import { useEffect } from "react";
import { useChat } from "@/hooks/useChat";
import { ChatInput } from "./ChatInput";
import { MessageList } from "./MessageList";
import { SessionSidebar } from "./SessionSidebar";
import { SettingsPanel } from "./SettingsPanel";

export function ChatContainer() {
  const {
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
  } = useChat();

  // 仅在组件挂载时加载一次会话列表
  useEffect(() => {
    loadSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex h-screen overflow-hidden">
      <SessionSidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        open={sidebarOpen}
        onToggle={toggleSidebar}
        onSelect={loadSession}
        onCreate={createSession}
        onDelete={deleteSession}
      />

      <main className="relative flex flex-1 flex-col overflow-hidden">
        {/* 顶栏 */}
        <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            {!sidebarOpen && <div className="w-9" />}
            <div>
              <h1 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                Deepseek Agent
              </h1>
              <p className="text-xs text-zinc-400">
                {config.model}
                {config.thinkingEnabled && " · 思考模式"}
              </p>
            </div>
          </div>
          <SettingsPanel config={config} onChange={setConfig} />
        </header>

        {/* 错误提示 */}
        {error && (
          <div className="mx-4 mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/30 dark:text-red-400">
            {error}
          </div>
        )}

        {/* 消息列表 */}
        <MessageList messages={messages} status={status} />

        {/* 输入框 */}
        <ChatInput
          onSend={sendMessage}
          disabled={status === "error"}
          status={status}
        />
      </main>
    </div>
  );
}
