/**
 * Agent 全局配置
 *
 * 集中管理 Agent 运行参数，支持通过环境变量覆盖默认值。
 * 生产环境建议通过 .env 文件配置敏感信息。
 */

import type { AgentConfig } from "./types";

/** Deepseek API 默认配置 */
export const DEEPSEEK_CONFIG = {
  baseURL: process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com",
  apiKey: process.env.DEEPSEEK_API_KEY ?? "",
  /** 默认模型：deepseek-v4-flash 适合高吞吐场景 */
  defaultModel: process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash",
  /** 推理模型：deepseek-v4-pro 适合复杂任务 */
  reasoningModel: process.env.DEEPSEEK_REASONING_MODEL ?? "deepseek-v4-pro",
} as const;

/** 默认 Agent 配置 */
export const DEFAULT_AGENT_CONFIG: AgentConfig = {
  model: DEEPSEEK_CONFIG.defaultModel,
  systemPrompt: `你是一个智能助手，具备使用工具解决问题的能力。

工作原则：
1. 仔细分析用户问题，判断是否需要调用工具
2. 需要计算时使用 calculator 工具，不要心算
3. 需要当前时间时使用 datetime 工具
4. 回答要准确、简洁、有条理
5. 使用中文与用户交流（除非用户要求其他语言）
6. 工具调用失败时，向用户说明原因并尝试其他方案`,
  maxToolRounds: 10,
  temperature: 0.7,
  stream: true,
  thinkingEnabled: false,
  reasoningEffort: "medium",
};

/** 会话存储配置 */
export const SESSION_CONFIG = {
  /** 单会话最大消息数 */
  maxMessagesPerSession: 200,
  /** 会话过期时间（毫秒），默认 7 天 */
  sessionTTL: 7 * 24 * 60 * 60 * 1000,
  /** 最大并发会话数（内存存储限制） */
  maxSessions: 1000,
} as const;

/** API 限流配置 */
export const RATE_LIMIT_CONFIG = {
  /** 每分钟最大请求数 */
  maxRequestsPerMinute: 60,
  /** 单次请求最大 token 数 */
  maxTokensPerRequest: 32000,
} as const;
