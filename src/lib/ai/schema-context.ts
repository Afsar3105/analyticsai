
import "server-only";

import type { Pool } from "pg";

import {
  getPostgresPool,
  type DatabaseTarget,
} from "@/lib/database/postgres-connection";

import { inspectPostgresSchema } from "@/lib/database/postgres-schema-inspector";
import type { DatabaseSchema } from "@/lib/database/database-types";

export async function getDatabaseSchemaFromPool(
  pool: Pool
): Promise<DatabaseSchema> {
  const schema = await inspectPostgresSchema(pool);

  if (schema.tables.length === 0) {
    throw new Error("No database tables were found.");
  }

  return schema;
}

export async function getDatabaseSchema(
  target: DatabaseTarget
): Promise<DatabaseSchema> {
  const pool = getPostgresPool(target);

  return getDatabaseSchemaFromPool(pool);
}
