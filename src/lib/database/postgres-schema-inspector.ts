
import "server-only";

import type { Pool } from "pg";

import type {
  DatabaseColumn,
  DatabaseRelationship,
  DatabaseSchema,
  DatabaseTable,
} from "./database-types";

export async function inspectPostgresSchema(
  pool: Pool
): Promise<DatabaseSchema> {
  // 1. Get the database name.
  const databaseResult = await pool.query<{
    database_name: string;
  }>(`
    SELECT current_database() AS database_name;
  `);

  // 2. Get all public tables.
  const tablesResult = await pool.query<{
    table_name: string;
  }>(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
    ORDER BY table_name;
  `);

  // 3. Get all columns and primary-key information.
  const columnsResult = await pool.query<{
    table_name: string;
    column_name: string;
    data_type: string;
    is_nullable: string;
    column_default: string | null;
    is_primary_key: boolean;
  }>(`
    SELECT
      c.table_name,
      c.column_name,
      c.data_type,
      c.is_nullable,
      c.column_default,
      EXISTS (
        SELECT 1
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
          AND tc.table_name = kcu.table_name
        WHERE tc.constraint_type = 'PRIMARY KEY'
          AND tc.table_schema = c.table_schema
          AND tc.table_name = c.table_name
          AND kcu.column_name = c.column_name
      ) AS is_primary_key
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
    ORDER BY c.table_name, c.ordinal_position;
  `);

  // 4. Get foreign-key relationships.
  const relationshipsResult = await pool.query<{
    table_name: string;
    column_name: string;
    referenced_table: string;
    referenced_column: string;
  }>(`
    SELECT
      kcu.table_name,
      kcu.column_name,
      ccu.table_name AS referenced_table,
      ccu.column_name AS referenced_column
    FROM information_schema.key_column_usage kcu
    JOIN information_schema.table_constraints tc
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage ccu
      ON ccu.constraint_name = tc.constraint_name
      AND ccu.constraint_schema = tc.constraint_schema
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_schema = 'public'
    ORDER BY kcu.table_name, kcu.column_name;
  `);

  // 5. Build the schema structure.
  const tables: DatabaseTable[] = tablesResult.rows.map((table) => {
    const columns: DatabaseColumn[] = columnsResult.rows
      .filter((column) => column.table_name === table.table_name)
      .map((column) => ({
        name: column.column_name,
        dataType: column.data_type,
        nullable: column.is_nullable === "YES",
        defaultValue: column.column_default,
        isPrimaryKey: column.is_primary_key,
      }));

    const relationships: DatabaseRelationship[] =
      relationshipsResult.rows
        .filter((relationship) =>
          relationship.table_name === table.table_name
        )
        .map((relationship) => ({
          columnName: relationship.column_name,
          referencedTable: relationship.referenced_table,
          referencedColumn: relationship.referenced_column,
        }));

    return {
      tableName: table.table_name,
      columns,
      relationships,
    };
  });

  return {
    databaseName: databaseResult.rows[0].database_name,
    tables,
  };
}
