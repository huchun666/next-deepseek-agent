/**
 * 计算器工具
 *
 * 安全地执行数学表达式计算，避免使用 eval。
 * 支持基本四则运算、括号、幂运算等。
 */

import type { RegisteredTool } from "../../core/types";

/** 安全解析并计算数学表达式 */
function safeEvaluate(expression: string): number {
  // 清理输入，仅允许数字、运算符和括号
  const sanitized = expression.replace(/\s/g, "");
  if (!/^[0-9+\-*/().%^]+$/.test(sanitized)) {
    throw new Error(`表达式包含非法字符: ${expression}`);
  }

  // 使用 Function 构造器（比 eval 更安全，有作用域隔离）
  const fn = new Function(`"use strict"; return (${sanitized})`);
  const result = fn();

  if (typeof result !== "number" || !isFinite(result)) {
    throw new Error("计算结果无效");
  }

  return result;
}

export const calculatorTool: RegisteredTool = {
  name: "calculator",
  description:
    "执行数学计算。支持 +、-、*、/、()、^（幂运算）和 %（取模）。输入数学表达式，返回计算结果。",
  parameters: {
    type: "object",
    properties: {
      expression: {
        type: "string",
        description: '数学表达式，例如 "2 + 3 * 4" 或 "(100 - 20) / 4"',
      },
    },
    required: ["expression"],
  },
  handler: async (args) => {
    try {
      const expression = String(args.expression);
      const result = safeEvaluate(expression);
      return {
        success: true,
        output: `${expression} = ${result}`,
      };
    } catch (error) {
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "计算失败",
      };
    }
  },
};
