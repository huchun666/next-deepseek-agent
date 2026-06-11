/**
 * 日期时间工具
 *
 * 获取当前日期时间信息，支持时区和格式化。
 */

import type { RegisteredTool } from "../../core/types";

export const datetimeTool: RegisteredTool = {
  name: "datetime",
  description:
    "获取当前日期和时间信息。可指定时区和输出格式。",
  parameters: {
    type: "object",
    properties: {
      timezone: {
        type: "string",
        description:
          'IANA 时区名称，例如 "Asia/Shanghai"、"America/New_York"。默认为 UTC。',
      },
      format: {
        type: "string",
        description:
          '输出格式："full"（完整）、"date"（仅日期）、"time"（仅时间）。默认 "full"。',
        enum: ["full", "date", "time"],
      },
    },
  },
  handler: async (args) => {
    try {
      const timezone = (args.timezone as string) ?? "UTC";
      const format = (args.format as string) ?? "full";
      const now = new Date();

      const options: Intl.DateTimeFormatOptions = {
        timeZone: timezone,
      };

      switch (format) {
        case "date":
          options.year = "numeric";
          options.month = "long";
          options.day = "numeric";
          options.weekday = "long";
          break;
        case "time":
          options.hour = "2-digit";
          options.minute = "2-digit";
          options.second = "2-digit";
          options.hour12 = false;
          break;
        default:
          options.year = "numeric";
          options.month = "long";
          options.day = "numeric";
          options.weekday = "long";
          options.hour = "2-digit";
          options.minute = "2-digit";
          options.second = "2-digit";
          options.hour12 = false;
      }

      const formatted = new Intl.DateTimeFormat("zh-CN", options).format(now);
      const timestamp = now.getTime();

      return {
        success: true,
        output: JSON.stringify({
          formatted,
          timestamp,
          timezone,
          iso: now.toISOString(),
        }),
      };
    } catch (error) {
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "获取时间失败",
      };
    }
  },
};
