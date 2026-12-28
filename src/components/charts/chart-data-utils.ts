
export type ChartColumnType =
  | "numeric"
  | "category"
  | "date"
  | "identifier";

export interface ChartColumn {
  name: string;
  type: ChartColumnType;
  uniqueValues: number;
  sampleValues: string[];
}

export interface ChartAnalysis {
  columns: ChartColumn[];
  numericColumns: string[];
  categoryColumns: string[];
  dateColumns: string[];
  identifierColumns: string[];
  suggestedCategory: string | null;
  suggestedDate: string | null;
  suggestedMetrics: string[];
}

export interface ChartDataRow {
  category: string;
  [key: string]: string | number;
}

function parseNumericValue(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  // Support values such as "12,500", "₹12,500" and "15%".
  const cleaned = value
    .trim()
    .replace(/[₹$€£,\s]/g, "")
    .replace(/%$/, "");

  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }

  const parsed = Number(cleaned);

  return Number.isFinite(parsed) ? parsed : null;
}

function isDateValue(value: unknown): boolean {
  if (value instanceof Date) {
    return !Number.isNaN(value.getTime());
  }

  if (typeof value !== "string" || !value.trim()) {
    return false;
  }

  const text = value.trim();

  // Avoid interpreting plain numbers or years as dates.
  if (/^\d+(\.\d+)?$/.test(text)) {
    return false;
  }

  const looksLikeDate =
    /^\d{4}[-/]\d{1,2}([-/]\d{1,2})?/.test(text) ||
    /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(text) ||
    /^\d{4}-\d{2}-\d{2}T/.test(text);

  if (!looksLikeDate) {
    return false;
  }

  return !Number.isNaN(Date.parse(text));
}

function isDateColumn(
  name: string,
  values: unknown[]
): boolean {
  const dateName =
    /date|time|timestamp|created_at|updated_at|month|day/i.test(name);

  if (dateName) {
    return true;
  }

  const validValues = values.filter(
    (value) => value !== null && value !== undefined && value !== ""
  );

  if (!validValues.length) {
    return false;
  }

  const dateCount = validValues.filter(isDateValue).length;

  return dateCount / validValues.length >= 0.7;
}

function isIdentifierColumn(
  name: string,
  values: unknown[]
): boolean {
  const identifierName =
    /(^id$|_id$|^id_|identifier|uuid|guid|_key$|^key$|_code$|^code$)/i;

  if (identifierName.test(name)) {
    return true;
  }

  // Recognise UUID-like columns even when their names are not descriptive.
  const nonEmpty = values.filter(
    (value) => value !== null && value !== undefined
  );

  return (
    nonEmpty.length > 0 &&
    nonEmpty.every(
      (value) =>
        typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(value)
    )
  );
}

function getDisplayValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
}

export function analyzeChartData(
  rows: Record<string, unknown>[]
): ChartAnalysis {
  if (!rows.length) {
    return {
      columns: [],
      numericColumns: [],
      categoryColumns: [],
      dateColumns: [],
      identifierColumns: [],
      suggestedCategory: null,
      suggestedDate: null,
      suggestedMetrics: [],
    };
  }

  const columnNames = Array.from(
    new Set(rows.flatMap((row) => Object.keys(row)))
  );

  const columns: ChartColumn[] = columnNames.map((name) => {
    const values = rows.map((row) => row[name]);

    const nonEmptyValues = values.filter(
      (value) => value !== null && value !== undefined && value !== ""
    );

    const uniqueValues = new Set(
      nonEmptyValues.map(getDisplayValue)
    ).size;

    const sampleValues = Array.from(
      new Set(nonEmptyValues.map(getDisplayValue))
    ).slice(0, 3);

    let type: ChartColumnType;

    if (isIdentifierColumn(name, values)) {
      type = "identifier";
    } else if (isDateColumn(name, values)) {
      type = "date";
    } else {
      const numericCount = nonEmptyValues.filter(
        (value) => parseNumericValue(value) !== null
      ).length;

      if (
        nonEmptyValues.length > 0 &&
        numericCount / nonEmptyValues.length >= 0.7
      ) {
        type = "numeric";
      } else {
        type = "category";
      }
    }

    return {
      name,
      type,
      uniqueValues,
      sampleValues,
    };
  });

  const numericColumns = columns
    .filter((column) => column.type === "numeric")
    .map((column) => column.name);

  const categoryColumns = columns
    .filter((column) => column.type === "category")
    .map((column) => column.name);

  const dateColumns = columns
    .filter((column) => column.type === "date")
    .map((column) => column.name);

  const identifierColumns = columns
    .filter((column) => column.type === "identifier")
    .map((column) => column.name);

  // Prefer a date for time-based analysis.
  const suggestedDate = dateColumns[0] ?? null;

  // Otherwise prefer a category with a manageable number of unique values.
  const suggestedCategory =
    categoryColumns.find((name) => {
      const column = columns.find((item) => item.name === name);

      return column ? column.uniqueValues <= 50 : false;
    }) ??
    categoryColumns[0] ??
    null;

  return {
    columns,
    numericColumns,
    categoryColumns,
    dateColumns,
    identifierColumns,
    suggestedCategory,
    suggestedDate,
    suggestedMetrics: numericColumns.slice(0, 2),
  };
}

export function buildChartData(
  rows: Record<string, unknown>[],
  categoryColumn: string | null,
  metricColumns: string[]
): ChartDataRow[] {
  if (!rows.length || !metricColumns.length) {
    return [];
  }

  return rows.map((row, index) => {
    const categoryValue = categoryColumn
      ? row[categoryColumn]
      : `Row ${index + 1}`;

    const chartRow: ChartDataRow = {
      category:
        categoryValue === null || categoryValue === undefined
          ? `Row ${index + 1}`
          : getDisplayValue(categoryValue),
    };

    metricColumns.forEach((metric) => {
      chartRow[metric] = parseNumericValue(row[metric]) ?? 0;
    });

    return chartRow;
  });
}

export function calculateMetric(
  rows: Record<string, unknown>[],
  column: string
) {
  const values = rows
    .map((row) => parseNumericValue(row[column]))
    .filter((value): value is number => value !== null);

  if (!values.length) {
    return {
      count: 0,
      sum: 0,
      average: 0,
      minimum: 0,
      maximum: 0,
    };
  }

  const sum = values.reduce((total, value) => total + value, 0);

  return {
    count: values.length,
    sum,
    average: sum / values.length,
    minimum: Math.min(...values),
    maximum: Math.max(...values),
  };
}
