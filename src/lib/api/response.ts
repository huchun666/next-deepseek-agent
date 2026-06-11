/**
 * SSE 流式响应工具
 *
 * 将 Agent 的 AsyncGenerator 事件转换为 Server-Sent Events 格式。
 */

import type { StreamEvent } from "@/lib/agent";

/** 格式化 SSE 数据行 */
export function formatSSE(event: StreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

/** 创建 SSE Response */
export function createSSEResponse(
  generator: AsyncGenerator<StreamEvent>
): Response {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of generator) {
          controller.enqueue(encoder.encode(formatSSE(event)));
        }
        controller.close();
      } catch (error) {
        const errorEvent: StreamEvent = {
          type: "error",
          data: {
            message:
              error instanceof Error ? error.message : "流式响应异常",
          },
        };
        controller.enqueue(encoder.encode(formatSSE(errorEvent)));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

/** 统一 JSON 错误响应 */
export function jsonError(
  message: string,
  status: number,
  code?: string
): Response {
  return Response.json({ error: { message, code } }, { status });
}

/** 统一 JSON 成功响应 */
export function jsonSuccess<T>(data: T, status = 200): Response {
  return Response.json(data, { status });
}
