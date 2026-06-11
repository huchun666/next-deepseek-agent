"use client";

import { Bot, User, Wrench } from "lucide-react";
import type { ChatMessage } from "@/types/chat";

interface MessageItemProps {
  message: ChatMessage;
}

export function MessageItem({ message }: MessageItemProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={`flex gap-3 px-4 py-5 ${isUser ? "bg-transparent" : "bg-zinc-50/50 dark:bg-zinc-900/30"}`}
    >
      {/* 头像 */}
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
          isUser
            ? "bg-blue-600 text-white"
            : "bg-emerald-600 text-white"
        }`}
      >
        {isUser ? <User size={16} /> : <Bot size={16} />}
      </div>

      {/* 内容 */}
      <div className="min-w-0 flex-1 space-y-2">
        <div className="text-xs font-medium text-zinc-500">
          {isUser ? "你" : "Agent"}
        </div>

        {/* 推理过程 */}
        {message.reasoningContent && (
          <details className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/30">
            <summary className="cursor-pointer font-medium text-amber-700 dark:text-amber-400">
              思考过程
            </summary>
            <pre className="mt-2 whitespace-pre-wrap font-mono text-xs text-amber-800 dark:text-amber-300">
              {message.reasoningContent}
            </pre>
          </details>
        )}

        {/* 工具调用 */}
        {message.toolCalls && message.toolCalls.length > 0 && (
          <div className="space-y-1">
            {message.toolCalls.map((tc) => (
              <div
                key={tc.id}
                className="flex items-center gap-2 rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs dark:border-purple-800 dark:bg-purple-950/30"
              >
                <Wrench size={12} className="text-purple-600" />
                <span className="font-medium text-purple-700 dark:text-purple-400">
                  {tc.name}
                </span>
                <span className="text-purple-500">
                  {tc.arguments.slice(0, 60)}
                  {tc.arguments.length > 60 ? "..." : ""}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* 消息正文 */}
        <div className="prose prose-sm max-w-none text-zinc-800 dark:prose-invert dark:text-zinc-200">
          <p className="whitespace-pre-wrap leading-relaxed">
            {message.content}
            {message.isStreaming && (
              <span className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-emerald-500" />
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
