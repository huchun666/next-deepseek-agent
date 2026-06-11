/**
 * GET /api/health - 健康检查
 *
 * 用于负载均衡器和监控系统探测服务状态。
 */

import { DEEPSEEK_CONFIG, getLLMProvider, getSessionManager } from "@/lib/agent";
import { jsonSuccess } from "@/lib/api/response";

export const runtime = "nodejs";

export async function GET() {
  const llmHealthy = DEEPSEEK_CONFIG.apiKey
    ? await getLLMProvider().healthCheck().catch(() => false)
    : false;

  const sessionStats = getSessionManager().getStats();

  return jsonSuccess({
    status: "ok",
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version ?? "0.1.0",
    services: {
      llm: {
        provider: "deepseek",
        configured: !!DEEPSEEK_CONFIG.apiKey,
        healthy: llmHealthy,
        model: DEEPSEEK_CONFIG.defaultModel,
      },
      sessions: sessionStats,
    },
  });
}
