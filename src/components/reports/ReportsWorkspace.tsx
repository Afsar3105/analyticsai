
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./ReportsWorkspace.module.css";

import { useRouter } from "next/navigation";

interface SavedReport {
  id: string;
  title: string;
  question: string;
  database_name: string | null;
  database_type: string;
  row_count: number;
  truncated: boolean;
  selected_tool: string | null;
  created_at: string;
  updated_at: string;
}

export default function ReportsWorkspace() {
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/reports/list", {
        method: "GET",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          response.status === 401
            ? "Please sign in to view your saved reports."
            : data.error || "Unable to load reports."
        );
      }

      setReports(data.reports ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading reports."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const filteredReports = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();

    if (!searchTerm) return reports;

    return reports.filter(
      (report) =>
        report.title.toLowerCase().includes(searchTerm) ||
        report.question.toLowerCase().includes(searchTerm) ||
        (report.database_name ?? "").toLowerCase().includes(searchTerm)
    );
  }, [reports, search]);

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

  return (
    <section className={styles.workspace}>
      <div className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>YOUR WORKSPACE</span>
          <h1>My Reports</h1>
          <p>
            View and manage the analysis reports you have saved with AnalyticsAI.
          </p>
        </div>

        <div className={styles.reportCount}>
          <strong>{reports.length}</strong>
          <span>Saved reports</span>
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <span>⌕</span>
          <input
            type="search"
            placeholder="Search reports, questions or databases..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={fetchReports}
          disabled={loading}
        >
          ↻ Refresh
        </button>
      </div>

      {loading ? (
        <div className={styles.messageState}>
          <div className={styles.loader} />
          <p>Loading your reports...</p>
        </div>
      ) : error ? (
        <div className={styles.messageState}>
          <div className={styles.stateIcon}>!</div>
          <h3>Unable to load reports</h3>
          <p>{error}</p>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={fetchReports}
          >
            Try again
          </button>
        </div>
      ) : reports.length === 0 ? (
        <div className={styles.messageState}>
          <div className={styles.emptyIcon}>▥</div>
          <h3>No saved reports yet</h3>
          <p>
            Your saved analysis reports will appear here. Start analysing your
            data and save an analysis as a report.
          </p>
        </div>
      ) : filteredReports.length === 0 ? (
        <div className={styles.messageState}>
          <div className={styles.emptyIcon}>⌕</div>
          <h3>No matching reports</h3>
          <p>Try another search term.</p>
        </div>
      ) : (
        <>
          <div className={styles.resultsHeader}>
            <span>
              Showing {filteredReports.length}{" "}
              {filteredReports.length === 1 ? "report" : "reports"}
            </span>
          </div>

          <div className={styles.reportGrid}>
            {filteredReports.map((report) => (
              <article
              className={styles.reportCard}
              key={report.id}
              onClick={() => router.push(`/reports/${report.id}`)}
              role="link"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  router.push(`/reports/${report.id}`);
                }
              }}
            >
                <div className={styles.cardTop}>
                  <span className={styles.reportIcon}>▥</span>
                  <span className={styles.databaseType}>
                    {report.database_type.toUpperCase()}
                  </span>
                </div>

                <h2>{report.title}</h2>

                <p className={styles.question}>
                  {report.question}
                </p>

                <div className={styles.databaseInfo}>
                  <span>◈</span>
                  <span>{report.database_name || "Database"}</span>
                </div>

                <div className={styles.cardDivider} />

                <div className={styles.cardFooter}>
                  <div className={styles.rowInfo}>
                    <strong>{report.row_count ?? 0}</strong>
                    <span>Result rows</span>
                  </div>

                  <div className={styles.dateInfo}>
                    <span>Saved on</span>
                    <strong>{formatDate(report.created_at)}</strong>
                  </div>
                </div>

                {report.truncated && (
                  <div className={styles.truncatedNotice}>
                    Results were limited to the returned rows.
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
