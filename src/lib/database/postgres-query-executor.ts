
import "server-only";

import type { Pool, PoolClient } from "pg";

import { validateSqlQuery } from "./sql-validator";

const MAX_ROWS = 100;
const QUERY_TIMEOUT_MS = 5000;
const LOCK_TIMEOUT_MS = 2000;
const CURSOR_NAME = "analyticsai_result_cursor";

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
  // 1. Validate SQL before acquiring a database connection.
  const validation = validateSqlQuery(sql);

  if (!validation.valid) {
    throw new Error(validation.error || "Invalid SQL query.");
  }

  const client: PoolClient = await pool.connect();

  let transactionStarted = false;
  let releaseError: Error | undefined;

  try {
    // 2. Start a read-only transaction.
    await client.query("BEGIN READ ONLY");
    transactionStarted = true;

    // 3. Apply execution and lock timeouts.
    await client.query(
      `SET LOCAL statement_timeout = '${QUERY_TIMEOUT_MS}ms'`
    );

    await client.query(
      `SET LOCAL lock_timeout = '${LOCK_TIMEOUT_MS}ms'`
    );

    // 4. Remove trailing semicolons.
    const normalizedSql = sql.trim().replace(/;+\s*$/, "");

    // 5. Declare a cursor for the original query.
    // NO SCROLL prevents backward cursor movement.
    await client.query(
      `DECLARE ${CURSOR_NAME} NO SCROLL CURSOR FOR ${normalizedSql}`
    );

    // 6. Fetch only 101 rows.
    // The extra row determines whether results were truncated.
    const result = await client.query(
      `FETCH FORWARD ${MAX_ROWS + 1} FROM ${CURSOR_NAME}`
    );

    const truncated = result.rows.length > MAX_ROWS;

    const rows = result.rows.slice(0, MAX_ROWS);

    // 7. Close the cursor before committing.
    await client.query(`CLOSE ${CURSOR_NAME}`);

    // 8. Commit the read-only transaction.
    await client.query("COMMIT");
    transactionStarted = false;

    return {
      success: true,
      rows,
      rowCount: rows.length,
      truncated,
    };
  } catch {
    // 9. Roll back if the transaction is still active.
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Discard the connection if rollback fails.
        releaseError = new Error(
          "Database transaction cleanup failed."
        );
      }
    }

    // Do not log raw database errors or connection details.
    console.error("PostgreSQL query execution failed.");

    throw new Error("Unable to execute the database query.");
  } finally {
    // 10. Always release the connection.
    // Passing an error makes pg discard an unhealthy connection.
    client.release(releaseError);
  }
}
