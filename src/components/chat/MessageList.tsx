"use client";

import { useEffect, useRef } from "react";
import { Bot } from "lucide-react";
import type { ChatMessage } from "@/types/chat";
import { MessageItem } from "./MessageItem";

interface MessageListProps {
  messages: ChatMessage[];
  status: string;
}

export function MessageList({ messages, status }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-900/30">
          <Bot size={32} className="text-emerald-600" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-zinc-800 dark:text-zinc-200">
            Deepseek Agent
          </h2>
          <p className="mt-2 max-w-md text-sm text-zinc-500">
            基于 Deepseek V4 的智能 Agent，支持工具调用、推理思考和多轮对话。
            试试问我：&ldquo;现在几点了？&rdquo; 或 &ldquo;计算 123 × 456&rdquo;
          </p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {[
            "现在北京时间几点？",
            "计算 (256 + 128) × 3",
            "今天是星期几？",
            "100 的平方根是多少？",
          ].map((suggestion) => (
            <SuggestionChip key={suggestion} text={suggestion} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      {messages.map((message) => (
        <MessageItem key={message.id} message={message} />
      ))}
      {status === "streaming" && messages.length > 0 && !messages[messages.length - 1]?.isStreaming && (
        <div className="flex items-center gap-2 px-4 py-3 text-sm text-zinc-400">
          <div className="h-2 w-2 animate-bounce rounded-full bg-emerald-500 [animation-delay:0ms]" />
          <div className="h-2 w-2 animate-bounce rounded-full bg-emerald-500 [animation-delay:150ms]" />
          <div className="h-2 w-2 animate-bounce rounded-full bg-emerald-500 [animation-delay:300ms]" />
          <span>Agent 思考中...</span>
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  );
}

function SuggestionChip({ text }: { text: string }) {
  return (
    <button
      className="rounded-lg border border-zinc-200 px-3 py-2 text-left text-xs text-zinc-600 transition-colors hover:border-emerald-300 hover:bg-emerald-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/30"
      onClick={() => {
        const event = new CustomEvent("suggestion-click", { detail: text });
        window.dispatchEvent(event);
      }}
    >
      {text}
    </button>
  );
}
