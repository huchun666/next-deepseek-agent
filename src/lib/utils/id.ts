/**
 * ID 生成工具
 */

import { randomUUID } from "crypto";

/** 生成唯一 ID */
export function generateId(): string {
  return randomUUID();
}

/** 从首条用户消息生成会话标题 */
export function generateSessionTitle(firstMessage: string): string {
  const trimmed = firstMessage.trim();
  if (trimmed.length <= 30) return trimmed;
  return trimmed.slice(0, 30) + "...";
}
