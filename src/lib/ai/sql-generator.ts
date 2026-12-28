
import "server-only";

import { gemini, GEMINI_MODEL } from "./gemini-client";
import { buildSqlPrompt } from "./prompt-builder";
import type { DatabaseSchema } from "@/lib/database/database-types";

export interface SqlGenerationResult {
  success: boolean;
  sql: string | null;
  message?: string;
}

interface GenerateSqlInput {
  question: string;
  schema: DatabaseSchema;
}

export async function generateSqlQuery({
  question,
  schema,
}: GenerateSqlInput): Promise<SqlGenerationResult> {
  if (!question.trim()) {
    return {
      success: false,
      sql: null,
      message: "Please enter a question.",
    };
  }

  try {
    const prompt = buildSqlPrompt({ question, schema });

    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        temperature: 0,
        maxOutputTokens: 1024,
      },
    });

    const generatedText = response.text?.trim();

    if (!generatedText) {
      return {
        success: false,
        sql: null,
        message: "Gemini returned an empty response.",
      };
    }

    if (generatedText === "CANNOT_ANSWER") {
      return {
        success: false,
        sql: null,
        message: "This question cannot be answered using the connected database.",
      };
    }

    const sql = generatedText
      .replace(/^```(?:sql)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    return {
      success: true,
      sql,
    };
  } catch (error) {
    console.error("Gemini SQL generation failed:", error);

    return {
      success: false,
      sql: null,
      message: "Unable to generate SQL. Please try again.",
    };
  }
}
