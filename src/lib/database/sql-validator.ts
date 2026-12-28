
import "server-only";

import { parse } from "pgsql-ast-parser";

export interface SqlValidationResult {
  valid: boolean;
  error?: string;
}

const BLOCKED_PATTERNS = [
  /\bselect\s+into\b/i,
  /\bfor\s+(update|share|no\s+key\s+update|key\s+share)\b/i,
  /\b(pg_sleep|pg_read_file|pg_read_binary_file|pg_write_file|pg_ls_dir)\s*\(/i,
  /\b(nextval|setval|lo_import|lo_export|dblink)\s*\(/i,
  /\b(copy|call|execute|prepare|deallocate|listen|notify)\b/i,
];

export function validateSqlQuery(sql: string): SqlValidationResult {
  // 1. Check empty queries.
  if (!sql || !sql.trim()) {
    return {
      valid: false,
      error: "SQL query cannot be empty.",
    };
  }

  // 2. Limit query length.
  if (sql.length > 10_000) {
    return {
      valid: false,
      error: "SQL query is too long.",
    };
  }

  // 3. Reject blocked operations and dangerous functions.
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(sql)) {
      return {
        valid: false,
        error: "The SQL query contains a restricted operation.",
      };
    }
  }

  // 4. Parse the SQL into an abstract syntax tree.
  try {
    const statements = parse(sql);

    // Only one SQL statement is permitted.
    if (statements.length !== 1) {
      return {
        valid: false,
        error: "Only one SQL statement is allowed.",
      };
    }

    // 5. Allow only SELECT statements.
    const statement = statements[0] as { type?: string };

    if (statement.type !== "select") {
      return {
        valid: false,
        error: "Only SELECT queries are allowed.",
      };
    }

    return {
      valid: true,
    };
  } catch {
    return {
      valid: false,
      error: "Invalid SQL syntax.",
    };
  }
}
