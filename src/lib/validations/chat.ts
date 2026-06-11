/**
 * API 请求/响应 Zod 校验 Schema
 */

import { z } from "zod";

/** POST /api/chat 请求体 */
export const chatRequestSchema = z.object({
  // nullish: 允许 undefined / null（前端新对话时可能传 null）
  sessionId: z.string().uuid().nullish(),
  message: z.string().min(1, "消息不能为空").max(10000, "消息过长"),
  stream: z.boolean().optional().default(true),
  config: z
    .object({
      model: z.string().optional(),
      thinkingEnabled: z.boolean().optional(),
      temperature: z.number().min(0).max(2).optional(),
    })
    .optional(),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

/** POST /api/sessions 请求体 */
export const createSessionSchema = z.object({
  title: z.string().max(100).optional(),
});

/** PATCH /api/sessions/[id] 请求体 */
export const updateSessionSchema = z.object({
  title: z.string().min(1).max(100),
});
