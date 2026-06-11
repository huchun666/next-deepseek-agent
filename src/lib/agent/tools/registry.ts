/**
 * 工具注册表
 *
 * 管理所有可用工具的注册、查找和执行。
 * 采用注册表模式，便于动态扩展工具。
 */

import type {
  RegisteredTool,
  ToolContext,
  ToolDefinition,
  ToolResult,
} from "../core/types";
import { AppError, ErrorCode } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { calculatorTool } from "./builtin/calculator";
import { datetimeTool } from "./builtin/datetime";

/** 内置工具列表 */
const BUILTIN_TOOLS: RegisteredTool[] = [calculatorTool, datetimeTool];

export class ToolRegistry {
  private tools: Map<string, RegisteredTool> = new Map();

  constructor() {
    // 注册内置工具
    for (const tool of BUILTIN_TOOLS) {
      this.register(tool);
    }
  }

  /** 注册工具 */
  register(tool: RegisteredTool): void {
    if (this.tools.has(tool.name)) {
      logger.warn(`工具 ${tool.name} 已存在，将被覆盖`);
    }
    this.tools.set(tool.name, tool);
    logger.debug(`工具已注册: ${tool.name}`);
  }

  /** 注销工具 */
  unregister(name: string): boolean {
    return this.tools.delete(name);
  }

  /** 获取工具定义列表（供 LLM 使用，不含 handler） */
  getDefinitions(): ToolDefinition[] {
    return Array.from(this.tools.values()).map(
      ({ handler: _, ...def }) => def
    );
  }

  /** 获取单个工具 */
  get(name: string): RegisteredTool | undefined {
    return this.tools.get(name);
  }

  /** 执行工具 */
  async execute(
    name: string,
    args: Record<string, unknown>,
    context: ToolContext
  ): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      throw new AppError(ErrorCode.TOOL_ERROR, `工具不存在: ${name}`);
    }

    logger.info(`执行工具: ${name}`, { sessionId: context.sessionId, args });

    try {
      const result = await tool.handler(args, context);
      logger.info(`工具执行完成: ${name}`, {
        success: result.success,
        sessionId: context.sessionId,
      });
      return result;
    } catch (error) {
      logger.error(`工具执行失败: ${name}`, {
        error: String(error),
        sessionId: context.sessionId,
      });
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "工具执行异常",
      };
    }
  }

  /** 列出所有已注册工具名称 */
  listTools(): string[] {
    return Array.from(this.tools.keys());
  }
}

/** 全局工具注册表单例 */
let registryInstance: ToolRegistry | null = null;

export function getToolRegistry(): ToolRegistry {
  if (!registryInstance) {
    registryInstance = new ToolRegistry();
  }
  return registryInstance;
}
