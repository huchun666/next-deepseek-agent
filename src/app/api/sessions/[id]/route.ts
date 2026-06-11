/**
 * GET    /api/sessions/[id] - 获取会话详情
 * DELETE /api/sessions/[id] - 删除会话
 * PATCH  /api/sessions/[id] - 更新会话标题
 */

import { getSessionManager } from "@/lib/agent";
import { normalizeError } from "@/lib/utils/errors";
import { updateSessionSchema } from "@/lib/validations/chat";
import { jsonError, jsonSuccess } from "@/lib/api/response";

export const runtime = "nodejs";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = getSessionManager().getOrThrow(id);
    return jsonSuccess({ session });
  } catch (error) {
    const appError = normalizeError(error);
    return jsonError(appError.message, appError.statusCode, appError.code);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const deleted = getSessionManager().delete(id);
    if (!deleted) {
      return jsonError("会话不存在", 404);
    }
    return jsonSuccess({ deleted: true });
  } catch (error) {
    const appError = normalizeError(error);
    return jsonError(appError.message, appError.statusCode, appError.code);
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = updateSessionSchema.safeParse(body);

    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "参数无效", 400);
    }

    const session = getSessionManager().updateTitle(id, parsed.data.title);
    return jsonSuccess({ session });
  } catch (error) {
    const appError = normalizeError(error);
    return jsonError(appError.message, appError.statusCode, appError.code);
  }
}
