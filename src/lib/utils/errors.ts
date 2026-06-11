/**
 * 统一错误处理
 *
 * 定义应用级错误类型，便于 API 层统一捕获和响应。
 */

/** 错误码枚举 */
export enum ErrorCode {
  VALIDATION_ERROR = "VALIDATION_ERROR",
  AUTHENTICATION_ERROR = "AUTHENTICATION_ERROR",
  RATE_LIMIT_ERROR = "RATE_LIMIT_ERROR",
  SESSION_NOT_FOUND = "SESSION_NOT_FOUND",
  LLM_ERROR = "LLM_ERROR",
  TOOL_ERROR = "TOOL_ERROR",
  AGENT_ERROR = "AGENT_ERROR",
  INTERNAL_ERROR = "INTERNAL_ERROR",
}

/** 应用自定义错误 */
export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly statusCode: number = 500,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "AppError";
  }

  toJSON() {
    return {
      code: this.code,
      message: this.message,
      details: this.details,
    };
  }
}

/** 将未知错误转换为 AppError */
export function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof Error) {
    return new AppError(ErrorCode.INTERNAL_ERROR, error.message);
  }

  return new AppError(ErrorCode.INTERNAL_ERROR, "未知错误");
}
