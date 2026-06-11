/**
 * Agent 模块统一导出
 *
 * 外部模块应从此处导入 Agent 相关功能，
 * 避免直接依赖内部实现细节。
 */

export { AgentOrchestrator, createAgent } from "./core/agent";
export { DEFAULT_AGENT_CONFIG, DEEPSEEK_CONFIG } from "./core/config";
export type {
  AgentConfig,
  Message,
  Session,
  StreamEvent,
  ToolDefinition,
  ToolResult,
} from "./core/types";
export { getLLMProvider } from "./llm/deepseek";
export { getSessionManager } from "./session/manager";
export { getToolRegistry } from "./tools/registry";
