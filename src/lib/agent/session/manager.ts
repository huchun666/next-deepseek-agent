/**
 * 会话管理器
 *
 * 负责会话的 CRUD 操作和消息持久化。
 * 当前使用内存存储，生产环境可替换为 Redis/PostgreSQL。
 *
 * 替换方案：
 * - Redis: 适合高频读写、需要 TTL 的场景
 * - PostgreSQL: 适合需要复杂查询、持久化的场景
 */

import type { Message, Session } from "../core/types";
import { SESSION_CONFIG } from "../core/config";
import { AppError, ErrorCode } from "@/lib/utils/errors";
import { generateId, generateSessionTitle } from "@/lib/utils/id";
import { logger } from "@/lib/utils/logger";

export class SessionManager {
  private sessions: Map<string, Session> = new Map();

  /** 创建新会话 */
  create(title?: string): Session {
    if (this.sessions.size >= SESSION_CONFIG.maxSessions) {
      this.cleanupExpiredSessions();
    }

    const now = Date.now();
    const session: Session = {
      id: generateId(),
      title: title ?? "新对话",
      messages: [],
      createdAt: now,
      updatedAt: now,
    };

    this.sessions.set(session.id, session);
    logger.info("会话已创建", { sessionId: session.id });
    return session;
  }

  /** 获取会话 */
  get(sessionId: string): Session | undefined {
    return this.sessions.get(sessionId);
  }

  /** 获取或抛出错误 */
  getOrThrow(sessionId: string): Session {
    const session = this.get(sessionId);
    if (!session) {
      throw new AppError(
        ErrorCode.SESSION_NOT_FOUND,
        `会话不存在: ${sessionId}`,
        404
      );
    }
    return session;
  }

  /** 列出所有会话（按更新时间倒序） */
  list(): Session[] {
    return Array.from(this.sessions.values()).sort(
      (a, b) => b.updatedAt - a.updatedAt
    );
  }

  /** 添加消息到会话 */
  addMessage(sessionId: string, message: Message): Session {
    const session = this.getOrThrow(sessionId);

    // 检查消息数量限制
    if (session.messages.length >= SESSION_CONFIG.maxMessagesPerSession) {
      throw new AppError(
        ErrorCode.AGENT_ERROR,
        "会话消息数已达上限",
        400
      );
    }

    session.messages.push(message);
    session.updatedAt = Date.now();

    // 首条用户消息自动设置标题
    if (
      message.role === "user" &&
      session.messages.filter((m) => m.role === "user").length === 1
    ) {
      session.title = generateSessionTitle(message.content ?? "");
    }

    this.sessions.set(sessionId, session);
    return session;
  }

  /** 批量添加消息 */
  addMessages(sessionId: string, messages: Message[]): Session {
    for (const msg of messages) {
      this.addMessage(sessionId, msg);
    }
    return this.getOrThrow(sessionId);
  }

  /** 获取会话消息历史 */
  getMessages(sessionId: string): Message[] {
    return this.getOrThrow(sessionId).messages;
  }

  /** 更新会话标题 */
  updateTitle(sessionId: string, title: string): Session {
    const session = this.getOrThrow(sessionId);
    session.title = title;
    session.updatedAt = Date.now();
    this.sessions.set(sessionId, session);
    return session;
  }

  /** 删除会话 */
  delete(sessionId: string): boolean {
    const deleted = this.sessions.delete(sessionId);
    if (deleted) {
      logger.info("会话已删除", { sessionId });
    }
    return deleted;
  }

  /** 清理过期会话 */
  private cleanupExpiredSessions(): void {
    const now = Date.now();
    let cleaned = 0;

    for (const [id, session] of this.sessions) {
      if (now - session.updatedAt > SESSION_CONFIG.sessionTTL) {
        this.sessions.delete(id);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.info(`已清理 ${cleaned} 个过期会话`);
    }
  }

  /** 获取统计信息 */
  getStats() {
    return {
      totalSessions: this.sessions.size,
      maxSessions: SESSION_CONFIG.maxSessions,
    };
  }
}

/** 全局会话管理器单例 */
let managerInstance: SessionManager | null = null;

export function getSessionManager(): SessionManager {
  if (!managerInstance) {
    managerInstance = new SessionManager();
  }
  return managerInstance;
}
