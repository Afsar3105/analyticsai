
import "server-only";

import { parse } from "pgsql-ast-parser";

export interface SqlValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Functions permitted in generated analytical SQL.
 *
 * Unknown functions are rejected by default.
 */
const ALLOWED_FUNCTIONS = new Set([
  // Aggregation
  "array_agg",
  "avg",
  "bool_and",
  "bool_or",
  "count",
  "json_agg",
  "json_object_agg",
  "jsonb_agg",
  "jsonb_object_agg",
  "max",
  "min",
  "string_agg",
  "sum",

  // Statistical aggregation
  "stddev",
  "stddev_pop",
  "stddev_samp",
  "variance",
  "var_pop",
  "var_samp",

  // Numeric
  "abs",
  "ceil",
  "ceiling",
  "div",
  "floor",
  "greatest",
  "least",
  "mod",
  "power",
  "round",
  "sign",
  "sqrt",
  "trunc",

  // Date and time
  "age",
  "date_part",
  "date_trunc",
  "extract",
  "now",

  // Text
  "ascii",
  "btrim",
  "char_length",
  "concat",
  "concat_ws",
  "initcap",
  "length",
  "lower",
  "ltrim",
  "md5",
  "replace",
  "reverse",
  "rtrim",
  "split_part",
  "substring",
  "to_char",
  "trim",
  "upper",

  // Conditional and conversion
  "coalesce",
  "nullif",
  "to_date",
  "to_number",
  "to_timestamp",

  // JSON construction
  "json_build_array",
  "json_build_object",
  "jsonb_build_array",
  "jsonb_build_object",

  // Window functions
  "cume_dist",
  "dense_rank",
  "first_value",
  "lag",
  "last_value",
  "lead",
  "nth_value",
  "ntile",
  "percent_rank",
  "rank",
  "row_number",
]);

const ALLOWED_STATEMENT_TYPES = new Set([
  "select",
  "union",
  "union all",
  "with",
  "with recursive",
]);

const BLOCKED_STATEMENT_TYPES = new Set([
  "insert",
  "update",
  "delete",
  "truncate",
  "create",
  "alter",
  "drop",
  "grant",
  "revoke",
]);

interface AstNode {
  [key: string]: unknown;
}

/**
 * Recursively checks the parsed SQL AST.
 *
 * This includes nested SELECT statements, CTEs,
 * subqueries, joins, and function arguments.
 */
function inspectAst(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const error = inspectAst(item);

      if (error) {
        return error;
      }
    }

    return null;
  }

  if (!value || typeof value !== "object") {
    return null;
  }

  const node = value as AstNode;

  // Reject data-modifying statements, including
  // statements inside WITH clauses.
  if (
    typeof node.type === "string" &&
    BLOCKED_STATEMENT_TYPES.has(node.type.toLowerCase())
  ) {
    return "Only read-only SELECT queries are allowed.";
  }

  // Reject SELECT INTO and row-locking clauses.
  if (node.into) {
    return "SELECT INTO is not allowed.";
  }

  if (node.for) {
    return "Row-locking queries are not allowed.";
  }

  // Validate every function call.
  if (node.type === "call") {
    const functionNode = node.function;

    if (!functionNode || typeof functionNode !== "object") {
      return "Invalid SQL function.";
    }

    const functionDetails = functionNode as AstNode;

    const functionName =
      typeof functionDetails.name === "string"
        ? functionDetails.name.toLowerCase()
        : "";

    const functionSchema =
      typeof functionDetails.schema === "string"
        ? functionDetails.schema
        : undefined;

    // Only allow approved, unqualified functions.
    if (
      functionSchema ||
      !ALLOWED_FUNCTIONS.has(functionName)
    ) {
      return "The SQL query contains a restricted function.";
    }
  }

  // Continue through all nested AST properties.
  for (const child of Object.values(node)) {
    const error = inspectAst(child);

    if (error) {
      return error;
    }
  }

  return null;
}

export function validateSqlQuery(sql: string): SqlValidationResult {
  // 1. Reject empty queries.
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

  try {
    // 3. Parse the SQL into an AST.
    const statements = parse(sql);

    // Only one SQL statement is permitted.
    if (statements.length !== 1) {
      return {
        valid: false,
        error: "Only one SQL statement is allowed.",
      };
    }

    const statement = statements[0] as { type?: string };

    // 4. Permit SELECT, UNION, and read-only CTE queries.
    if (
      typeof statement.type !== "string" ||
      !ALLOWED_STATEMENT_TYPES.has(statement.type.toLowerCase())
    ) {
      return {
        valid: false,
        error: "Only SELECT queries are allowed.",
      };
    }

    // 5. Inspect the entire AST recursively.
    const astError = inspectAst(statement);

    if (astError) {
      return {
        valid: false,
        error: astError,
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
