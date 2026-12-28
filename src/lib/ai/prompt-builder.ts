
import type { DatabaseSchema } from "@/lib/database/database-types";

interface SqlPromptInput {
  question: string;
  schema: DatabaseSchema;
}

export function buildSqlPrompt({
  question,
  schema,
}: SqlPromptInput): string {
  const schemaDescription = schema.tables
    .map((table) => {
      const columns = table.columns
        .map((column) => {
          const primaryKey = column.isPrimaryKey ? " PRIMARY KEY" : "";
          const nullable = column.nullable ? " NULLABLE" : " NOT NULL";

          return `  - ${column.name} (${column.dataType})${primaryKey}${nullable}`;
        })
        .join("\n");

      const relationships = table.relationships
        .map(
          (relationship) =>
            `  - ${relationship.columnName} references ${relationship.referencedTable}.${relationship.referencedColumn}`
        )
        .join("\n");

      return `Table: ${table.tableName}\nColumns:\n${columns}\nRelationships:\n${relationships || "  - None"}`;
    })
    .join("\n\n");

  return `
You are AnalyticsAI, an expert PostgreSQL analytics assistant.

Your task is to convert the user's natural-language question into
one valid PostgreSQL SELECT query.

DATABASE INFORMATION:
Database: ${schema.databaseName}

DATABASE SCHEMA:
${schemaDescription}

STRICT RULES:
1. Generate only one PostgreSQL SELECT query.
2. Never generate INSERT, UPDATE, DELETE, DROP, ALTER, CREATE, or TRUNCATE.
3. Use only tables and columns present in the supplied schema.
4. Use correct JOIN conditions based on the supplied relationships.
5. Do not assume columns or tables that are not provided.
6. Never use SELECT * unless the user explicitly requests all columns.
7. Use clear and meaningful column aliases.
8. Do not include explanations, Markdown, or code fences.
9. Do not generate multiple SQL statements.
10. If the question cannot be answered using the schema, return exactly:
CANNOT_ANSWER

USER QUESTION:
${question.trim()}

Return only the SQL query or CANNOT_ANSWER.
`.trim();
}
