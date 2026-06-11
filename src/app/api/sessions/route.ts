/**
 * GET  /api/sessions - 列出所有会话
 * POST /api/sessions - 创建新会话
 */

import { getSessionManager } from "@/lib/agent";
import { normalizeError } from "@/lib/utils/errors";
import { createSessionSchema } from "@/lib/validations/chat";
import { jsonError, jsonSuccess } from "@/lib/api/response";

export const runtime = "nodejs";

export async function GET() {
  try {
    const sessions = getSessionManager().list();
    return jsonSuccess({
      sessions: sessions.map(({ id, title, createdAt, updatedAt }) => ({
        id,
        title,
        createdAt,
        updatedAt,
        messageCount: getSessionManager().getMessages(id).length,
      })),
    });
  } catch (error) {
    const appError = normalizeError(error);
    return jsonError(appError.message, appError.statusCode, appError.code);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = createSessionSchema.safeParse(body);

    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "参数无效", 400);
    }

    const session = getSessionManager().create(parsed.data.title);
    return jsonSuccess({ session }, 201);
  } catch (error) {
    const appError = normalizeError(error);
    return jsonError(appError.message, appError.statusCode, appError.code);
  }
}
