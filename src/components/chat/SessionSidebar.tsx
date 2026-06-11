"use client";

import { MessageSquarePlus, PanelLeftClose, PanelLeft, Trash2 } from "lucide-react";
import type { ChatSession } from "@/types/chat";

interface SessionSidebarProps {
  sessions: ChatSession[];
  currentSessionId: string | null;
  open: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
}

export function SessionSidebar({
  sessions,
  currentSessionId,
  open,
  onToggle,
  onSelect,
  onCreate,
  onDelete,
}: SessionSidebarProps) {
  if (!open) {
    return (
      <button
        onClick={onToggle}
        className="absolute left-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
      >
        <PanelLeft size={18} />
      </button>
    );
  }

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
      {/* 头部 */}
      <div className="flex items-center justify-between border-b border-zinc-200 p-3 dark:border-zinc-800">
        <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          对话历史
        </span>
        <div className="flex gap-1">
          <button
            onClick={onCreate}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-800"
            title="新对话"
          >
            <MessageSquarePlus size={16} />
          </button>
          <button
            onClick={onToggle}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-800"
          >
            <PanelLeftClose size={16} />
          </button>
        </div>
      </div>

      {/* 会话列表 */}
      <div className="flex-1 overflow-y-auto p-2">
        {sessions.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs text-zinc-400">
            暂无对话记录
          </p>
        ) : (
          sessions.map((session) => (
            <div
              key={session.id}
              className={`group mb-1 flex cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors ${
                currentSessionId === session.id
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
                  : "text-zinc-600 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800"
              }`}
              onClick={() => onSelect(session.id)}
            >
              <span className="truncate">{session.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(session.id);
                }}
                className="hidden h-6 w-6 shrink-0 items-center justify-center rounded text-zinc-400 hover:text-red-500 group-hover:flex"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
