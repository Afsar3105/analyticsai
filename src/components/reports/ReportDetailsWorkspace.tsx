
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import styles from "./ReportDetailsWorkspace.module.css";

import ReportVisualizations from "./ReportVisualizations";

interface SavedReportDetails {
  id: string;
  title: string;
  question: string;
  sql_query: string;
  database_connection_id: string | null;
  database_name: string | null;
  database_type: string;
  result_rows: Record<string, unknown>[];
  row_count: number;
  truncated: boolean;
  explanation: string | null;
  selected_tool: string | null;
  created_at: string;
  updated_at: string;
}

interface ReportDetailsWorkspaceProps {
  reportId: string;
}

export default function ReportDetailsWorkspace({
  reportId,
}: ReportDetailsWorkspaceProps) {
  const [report, setReport] = useState<SavedReportDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/reports/${reportId}`, {
        method: "GET",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          response.status === 401
            ? "Please sign in to view this report."
            : data.error || "Unable to load this report."
        );
      }

      setReport(data.report);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading this report."
      );
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  async function copySql() {
    if (!report?.sql_query) return;

    try {
      await navigator.clipboard.writeText(report.sql_query);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Unable to copy SQL. Please copy it manually.");
    }
  }

  function formatDate(date: string) {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Unknown date";
    }

    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(parsedDate);
  }

  function formatCellValue(value: unknown): string {
    if (value === null || value === undefined) {
      return "—";
    }

    if (typeof value === "object") {
      return JSON.stringify(value);
    }

    return String(value);
  }

  if (loading) {
    return (
      <section className={styles.workspace}>
        <div className={styles.messageState}>
          <div className={styles.loader} />
          <p>Loading your saved report...</p>
        </div>
      </section>
    );
  }

  if (error || !report) {
    return (
      <section className={styles.workspace}>
        <Link href="/reports" className={styles.backLink}>
          ← Back to Reports
        </Link>

        <div className={styles.messageState}>
          <div className={styles.stateIcon}>!</div>
          <h2>Unable to open report</h2>
          <p>{error || "This report could not be found."}</p>

          <button
            type="button"
            className={styles.primaryButton}
            onClick={fetchReport}
          >
            Try again
          </button>
        </div>
      </section>
    );
  }

  const resultRows = Array.isArray(report.result_rows)
    ? report.result_rows
    : [];

  const columns =
    resultRows.length > 0
      ? Object.keys(resultRows[0])
      : [];

  return (
    <section className={styles.workspace}>
      <Link href="/reports" className={styles.backLink}>
        ← Back to Reports
      </Link>

      <div className={styles.pageHeader}>
        <div className={styles.headerContent}>
          <span className={styles.eyebrow}>SAVED ANALYSIS REPORT</span>
          <h1>{report.title}</h1>
          <p>{report.question}</p>
        </div>

        <span className={styles.databaseType}>
          {report.database_type.toUpperCase()}
        </span>
      </div>

      <div className={styles.metadataGrid}>
        <div className={styles.metadataCard}>
          <span>Database</span>
          <strong>{report.database_name || "Database"}</strong>
        </div>

        <div className={styles.metadataCard}>
          <span>Result rows</span>
          <strong>{report.row_count ?? resultRows.length}</strong>
        </div>

        <div className={styles.metadataCard}>
          <span>Saved on</span>
          <strong>{formatDate(report.created_at)}</strong>
        </div>

        <div className={styles.metadataCard}>
          <span>Analysis type</span>
          <strong>
            {report.selected_tool || "Standard analysis"}
          </strong>
        </div>
      </div>

      <div className={styles.contentGrid}>
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.panelEyebrow}>GENERATED QUERY</span>
              <h2>SQL Query</h2>
            </div>

            <button
              type="button"
              className={styles.copyButton}
              onClick={copySql}
            >
              {copied ? "✓ Copied" : "Copy SQL"}
            </button>
          </div>

          <pre className={styles.sqlBlock}>
            <code>{report.sql_query}</code>
          </pre>
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.panelEyebrow}>AI INSIGHTS</span>
              <h2>Analysis Explanation</h2>
            </div>
          </div>

          {report.explanation ? (
            <p className={styles.explanation}>
              {report.explanation}
            </p>
          ) : (
            <p className={styles.emptyText}>
              No explanation was saved for this report.
            </p>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.panelEyebrow}>QUERY OUTPUT</span>
              <h2>Results</h2>
              <p className={styles.panelDescription}>
                {report.row_count ?? resultRows.length} rows returned
              </p>
            </div>
          </div>

          {report.truncated && (
            <div className={styles.truncatedNotice}>
              Results were limited when this analysis was originally run.
              Only the saved rows are displayed here.
            </div>
          )}

          {resultRows.length === 0 ? (
            <div className={styles.emptyResults}>
              No result rows were saved for this report.
            </div>
          ) : (
            <div className={styles.tableWrapper}>
              <table className={styles.resultsTable}>
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th key={column}>{column}</th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {resultRows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {columns.map((column) => (
                        <td key={column}>
                          {formatCellValue(row[column])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      <ReportVisualizations
            rows={report.result_rows}
            rowCount={report.row_count}
            truncated={report.truncated}
            />
            
    </section>
  );
}
