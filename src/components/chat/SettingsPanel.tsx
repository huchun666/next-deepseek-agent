"use client";

import { Settings } from "lucide-react";
import { useState } from "react";
import type { AgentConfig } from "@/types/chat";

interface SettingsPanelProps {
  config: AgentConfig;
  onChange: (config: Partial<AgentConfig>) => void;
}

export function SettingsPanel({ config, onChange }: SettingsPanelProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
        title="设置"
      >
        <Settings size={16} />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-11 z-50 w-72 rounded-xl border border-zinc-200 bg-white p-4 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
            <h3 className="mb-3 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              Agent 设置
            </h3>

            {/* 模型选择 */}
            <div className="mb-3">
              <label className="mb-1 block text-xs text-zinc-500">模型</label>
              <select
                value={config.model}
                onChange={(e) => onChange({ model: e.target.value })}
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
              >
                <option value="deepseek-v4-flash">deepseek-v4-flash（快速）</option>
                <option value="deepseek-v4-pro">deepseek-v4-pro（推理）</option>
              </select>
            </div>

            {/* 思考模式 */}
            <div className="mb-3 flex items-center justify-between">
              <label className="text-xs text-zinc-500">思考模式</label>
              <button
                onClick={() =>
                  onChange({ thinkingEnabled: !config.thinkingEnabled })
                }
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  config.thinkingEnabled
                    ? "bg-emerald-600"
                    : "bg-zinc-300 dark:bg-zinc-600"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    config.thinkingEnabled ? "left-5" : "left-0.5"
                  }`}
                />
              </button>
            </div>

            {/* 温度 */}
            <div className="mb-1">
              <label className="mb-1 flex justify-between text-xs text-zinc-500">
                <span>温度</span>
                <span>{config.temperature}</span>
              </label>
              <input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={config.temperature}
                onChange={(e) =>
                  onChange({ temperature: parseFloat(e.target.value) })
                }
                className="w-full accent-emerald-600"
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
