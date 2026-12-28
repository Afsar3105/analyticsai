
import "server-only";

import type { Pool } from "pg";

import { validateSqlQuery } from "./sql-validator";

const MAX_ROWS = 100;
const QUERY_TIMEOUT_MS = 5000;

export interface QueryExecutionResult {
  success: boolean;
  rows: Record<string, unknown>[];
  rowCount: number;
  truncated: boolean;
}

export async function executePostgresQuery(
  pool: Pool,
  sql: string
): Promise<QueryExecutionResult> {
  // 1. Validate SQL before execution.
  const validation = validateSqlQuery(sql);

  if (!validation.valid) {
    throw new Error(validation.error || "Invalid SQL query.");
  }

  const client = await pool.connect();

  let transactionStarted = false;

  try {
    // 2. Start a read-only transaction.
    await client.query("BEGIN READ ONLY");
    transactionStarted = true;

    // 3. Set execution and lock timeouts.
    await client.query(
      `SET LOCAL statement_timeout = '${QUERY_TIMEOUT_MS}ms'`
    );

    await client.query("SET LOCAL lock_timeout = '2000ms'");

    // 4. Remove trailing semicolons.
    const normalizedSql = sql.trim().replace(/;+\s*$/, "");

    // 5. Limit the database result to 101 rows.
    // The extra row tells us whether the result was truncated.
    const limitedSql = `
      SELECT *
      FROM (
        ${normalizedSql}
      ) AS analyticsai_result
      LIMIT ${MAX_ROWS + 1}
    `;

    const result = await client.query(limitedSql);

    const truncated = result.rows.length > MAX_ROWS;

    const rows = result.rows.slice(0, MAX_ROWS);

    // 6. Finish the transaction.
    await client.query("COMMIT");
    transactionStarted = false;

    return {
      success: true,
      rows,
      rowCount: rows.length,
      truncated,
    };
  } catch (error) {
    // Roll back if anything fails.
    if (transactionStarted) {
      await client.query("ROLLBACK").catch(() => undefined);
    }

    console.error("PostgreSQL query execution failed:", error);

    throw new Error("Unable to execute the database query.");
  } finally {
    // Always return the connection to the pool.
    client.release();
  }
}
