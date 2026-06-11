/**
 * POST /api/chat - Agent 对话接口
 *
 * 支持流式（SSE）和非流式两种模式。
 * 自动创建会话（若未提供 sessionId）。
 *
 * @example
 * // 流式请求
 * fetch('/api/chat', {
 *   method: 'POST',
 *   body: JSON.stringify({ message: '你好', stream: true })
 * })
 */

import { createAgent, getSessionManager } from "@/lib/agent";
import { ErrorCode, normalizeError } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { chatRequestSchema } from "@/lib/validations/chat";
import { createSSEResponse, jsonError, jsonSuccess } from "@/lib/api/response";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = chatRequestSchema.safeParse(body);

    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message ?? "请求参数无效",
        400,
        ErrorCode.VALIDATION_ERROR
      );
    }

    const { sessionId: inputSessionId, message, stream, config } =
      parsed.data;

    // 获取或创建会话
    const sessionManager = getSessionManager();
    let sessionId = inputSessionId;

    if (sessionId) {
      sessionManager.getOrThrow(sessionId);
    } else {
      const session = sessionManager.create();
      sessionId = session.id;
    }

    // 创建 Agent 实例
    const agent = createAgent({
      model: config?.model,
      thinkingEnabled: config?.thinkingEnabled,
      temperature: config?.temperature,
      stream: stream ?? true,
    });

    logger.info("收到对话请求", { sessionId, stream });

    // 流式模式
    if (stream) {
      const generator = agent.runStream(sessionId, message);
      return createSSEResponse(generator);
    }

    // 非流式模式
    const result = await agent.run(sessionId, message);
    return jsonSuccess({
      sessionId,
      message: result,
    });
  } catch (error) {
    const appError = normalizeError(error);
    logger.error("对话 API 错误", {
      code: appError.code,
      message: appError.message,
    });
    return jsonError(appError.message, appError.statusCode, appError.code);
  }
}
