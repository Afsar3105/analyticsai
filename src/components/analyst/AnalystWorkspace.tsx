
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import WorkspaceSidebar from "@/components/layout/WorkspaceSidebar";
import AnalysisToolsPanel, {
  type AnalysisTool,
} from "@/components/charts/AnalysisToolsPanel";
import styles from "./AnalystWorkspace.module.css";

type DatabaseTarget = "demo" | "test";

interface SavedConnection {
  id: string;
  name: string;
  database_type: string;
  database_name: string | null;
  host: string | null;
  port: number | null;
  status: string;
}

interface SavedConnectionsResponse {
  success: boolean;
  connections?: SavedConnection[];
}

interface AnalysisResult {
  rows: Record<string, unknown>[];
  rowCount: number;
  truncated: boolean;
}

interface AnalysisResponse {
  success: boolean;
  target?: DatabaseTarget;
  connectionId?: string;
  question?: string;
  sql?: string;
  explanation?: string | null;
  result?: AnalysisResult;
  message?: string;
  error?: string;
}

interface AnalysisMessage {
  id: number;
  question: string;
  sql?: string;
  explanation?: string | null;
  result?: AnalysisResult;
  selectedTool: AnalysisTool | null;
  databaseConnectionId?: string | null;
  error?: string;
  loading: boolean;
}

const demoQuestions = [
  "Show me the top 10 products by revenue.",
  "How many customers are registered in each city?",
  "Show total revenue by payment status.",
];

const savedDatabaseQuestions = [
  "Give me an overview of the available data.",
  "Show me the number of records in the relevant tables.",
  "Identify useful trends and patterns in the data.",
];

export default function AnalystWorkspace() {
  const [selectedDatabaseId, setSelectedDatabaseId] =
    useState<string>("demo");

  const [savedConnections, setSavedConnections] = useState<
    SavedConnection[]
  >([]);

  const [connectionsLoading, setConnectionsLoading] = useState(true);

  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<AnalysisMessage[]>([]);

  const [savingReportId, setSavingReportId] = useState<number | null>(null);
  const [savedReportIds, setSavedReportIds] = useState<number[]>([]);
  const [reportNotice, setReportNotice] = useState("");

  // Fetch the signed-in user's saved database connections.
  // Guests will receive a 401 response and continue using the demo database.
  useEffect(() => {
    let isMounted = true;

    async function fetchSavedConnections() {
      try {
        const response = await fetch("/api/data-sources/list", {
          method: "GET",
          cache: "no-store",
        });

        if (!response.ok) {
          return;
        }

        const data: SavedConnectionsResponse = await response.json();

        if (isMounted && data.success && data.connections) {
          const activeConnections = data.connections.filter(
            (connection) => connection.status === "active"
          );

          setSavedConnections(activeConnections);
        }
      } catch (error) {
        console.error("Unable to load saved database connections:", error);
      } finally {
        if (isMounted) {
          setConnectionsLoading(false);
        }
      }
    }

    fetchSavedConnections();

    return () => {
      isMounted = false;
    };
  }, []);

  async function handleAskQuestion() {
    const submittedQuestion = question.trim();

    if (!submittedQuestion || loading) {
      return;
    }

    const messageId = Date.now();

    const newMessage: AnalysisMessage = {
      id: messageId,
      question: submittedQuestion,
      selectedTool: null,
      databaseConnectionId:
        selectedDatabaseId === "demo" ? null : selectedDatabaseId,
      loading: true,
    };

    setMessages((current) => [...current, newMessage]);
    setQuestion("");
    setLoading(true);

    try {
      const requestBody =
        selectedDatabaseId === "demo"
          ? {
              target: "demo",
              question: submittedQuestion,
            }
          : {
              connectionId: selectedDatabaseId,
              question: submittedQuestion,
            };

      const response = await fetch("/api/analyst/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      const data: AnalysisResponse = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            data.error ||
            "Unable to complete the analysis."
        );
      }

      setMessages((current) =>
        current.map((message) =>
          message.id === messageId
            ? {
                ...message,
                sql: data.sql || "",
                explanation: data.explanation ?? null,
                result: data.result,
                loading: false,
              }
            : message
        )
      );
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.";

      setMessages((current) =>
        current.map((message) =>
          message.id === messageId
            ? {
                ...message,
                error: errorMessage,
                loading: false,
              }
            : message
        )
      );
    } finally {
      setLoading(false);
    }
  }



  async function handleSaveReport(message: AnalysisMessage) {
    if (!message.sql || !message.result || savingReportId !== null) {
      return;
    }
  
    setSavingReportId(message.id);
    setReportNotice("");
  
    try {
      const response = await fetch("/api/reports/save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title:
            message.question.length > 120
              ? `${message.question.slice(0, 117)}...`
              : message.question,
          question: message.question,
          sql: message.sql,
          result: message.result,
          explanation: message.explanation,
          selectedTool: message.selectedTool,
          databaseConnectionId: message.databaseConnectionId,
        }),
      });
  
      const data = await response.json();
  
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Unable to save report.");
      }
  
      setSavedReportIds((current) => [...current, message.id]);
      setReportNotice("Report saved successfully.");
    } catch (error) {
      setReportNotice(
        error instanceof Error
          ? error.message
          : "Unable to save report."
      );
    } finally {
      setSavingReportId(null);
    }
  }

  function formatCell(value: unknown): string {
    if (value === null || value === undefined) {
      return "—";
    }

    if (typeof value === "object") {
      return JSON.stringify(value);
    }

    return String(value);
  }

  function handleDatabaseChange(value: string) {
    setSelectedDatabaseId(value);
    setMessages([]);
    setQuestion("");
  }

  function handleToolChange(
    messageId: number,
    tool: AnalysisTool | null
  ) {
    setMessages((current) =>
      current.map((message) =>
        message.id === messageId
          ? { ...message, selectedTool: tool }
          : message
      )
    );
  }

  const currentSuggestions =
    selectedDatabaseId === "demo"
      ? demoQuestions
      : savedDatabaseQuestions;

  return (
    <div className={styles.workspaceLayout}>
      <WorkspaceSidebar activePage="analyst" />

      <main className={styles.workspace}>
        {/* Database selector */}
        <section className={styles.databaseBar}>
          <div className={styles.databaseInfo}>
            <div className={styles.databaseIcon}>◈</div>

            <div className={styles.databaseText}>
              <label htmlFor="database-target">
                Select database
              </label>

              <span>Choose the data source to analyse</span>
            </div>
          </div>

          <div className={styles.databaseControls}>
            <select
              id="database-target"
              className={styles.databaseSelect}
              value={selectedDatabaseId}
              onChange={(event) =>
                handleDatabaseChange(event.target.value)
              }
              disabled={loading}
            >
              <option value="demo">
                AnalyticsAI Demo Database — Default database for testing
              </option>

              {connectionsLoading && (
                <option disabled value="loading">
                  Loading saved databases...
                </option>
              )}

              {savedConnections.map((connection) => (
                <option
                  key={connection.id}
                  value={connection.id}
                >
                  {connection.name}
                  {" — "}
                  {connection.database_type.toUpperCase()}
                  {connection.database_name
                    ? ` (${connection.database_name})`
                    : ""}
                </option>
              ))}
            </select>

            <Link
              href="/data-sources"
              className={styles.connectButton}
            >
              + Connect database
            </Link>
          </div>
        </section>

        {/* Chat conversation */}
        <section className={styles.analysisArea}>
          {messages.length === 0 ? (
            <div className={styles.welcomeState}>
              <div className={styles.welcomeIcon}>✦</div>

              <h2>What would you like to analyse?</h2>

              <p>
                Ask a question about your selected database.
                AnalyticsAI will generate SQL and retrieve the results.
              </p>

              <div className={styles.suggestionSection}>
                <h3>Suggested questions</h3>

                <div className={styles.suggestions}>
                  {currentSuggestions.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      className={styles.sampleButton}
                      onClick={() => setQuestion(sample)}
                      disabled={loading}
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className={styles.chatMessages}>
              {messages.map((message) => {
                const resultColumns = message.result?.rows?.length
                  ? Object.keys(message.result.rows[0])
                  : [];

                return (
                  <article
                    key={message.id}
                    className={styles.messageGroup}
                  >
                    {/* User question */}
                    <div className={styles.userMessageRow}>
                      <div className={styles.userMessage}>
                        {message.question}
                      </div>
                    </div>

                    {/* AnalyticsAI response */}
                    <div className={styles.assistantMessageRow}>
                      <div className={styles.assistantAvatar}>✦</div>

                      <div className={styles.assistantMessage}>
                        <div className={styles.assistantName}>
                          AnalyticsAI
                        </div>

                        {message.loading && (
                          <div className={styles.status}>
                            Analysing your question, generating SQL,
                            and retrieving results...
                          </div>
                        )}

                        {message.error && (
                          <div
                            className={`${styles.status} ${styles.error}`}
                          >
                            {message.error}
                          </div>
                        )}

                        {message.sql && message.result && (
                          <>
                            <div className={styles.answerText}>
                              Your analysis is ready.
                            </div>

                            {/* Collapsible generated SQL */}
                            <div className={styles.panel}>
                              <details className={styles.sqlDisclosure}>
                                <summary className={styles.sqlSummary}>
                                  <span>Generated SQL</span>

                                  <span className={styles.sqlHint}>
                                    View query
                                  </span>
                                </summary>

                                <pre className={styles.sqlCode}>
                                  {message.sql}
                                </pre>
                              </details>
                            </div>

                            {/* Query results */}
                            <div className={styles.panel}>
                              <h3 className={styles.panelTitle}>
                                Query results
                              </h3>

                              <p className={styles.resultMeta}>
                                {message.result.rowCount} rows returned
                                {message.result.truncated
                                  ? " · Results limited to 100 rows"
                                  : ""}
                              </p>

                              {message.result.rows.length > 0 ? (
                                <div className={styles.tableWrapper}>
                                  <table className={styles.resultsTable}>
                                    <thead>
                                      <tr>
                                        {resultColumns.map((column) => (
                                          <th key={column}>{column}</th>
                                        ))}
                                      </tr>
                                    </thead>

                                    <tbody>
                                      {message.result.rows.map(
                                        (row, rowIndex) => (
                                          <tr key={rowIndex}>
                                            {resultColumns.map((column) => (
                                              <td key={column}>
                                                {formatCell(row[column])}
                                              </td>
                                            ))}
                                          </tr>
                                        )
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                              ) : (
                                <div className={styles.emptyResults}>
                                  The query completed successfully but
                                  returned no rows.
                                </div>
                              )}
                            </div>

                            {/* Interactive analytics tools */}
                            <AnalysisToolsPanel
                              rows={message.result.rows}
                              rowCount={message.result.rowCount}
                              truncated={message.result.truncated}
                              explanation={message.explanation}
                              selectedTool={message.selectedTool}
                              onToolChange={(tool) =>
                                handleToolChange(message.id, tool)
                              }
                            />


<div className={styles.reportActions}>
  <button
    type="button"
    className={styles.connectButton}
    onClick={() => handleSaveReport(message)}
    disabled={
      savingReportId !== null ||
      savedReportIds.includes(message.id)
    }
  >
    {savedReportIds.includes(message.id)
      ? "✓ Report saved"
      : savingReportId === message.id
        ? "Saving..."
        : "Save report"}
  </button>

  {reportNotice && savingReportId === null && (
    <span className={styles.status}>
      {reportNotice}
    </span>
  )}
</div>

                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Fixed question composer */}
        <section className={styles.questionComposer}>
          <textarea
            className={styles.questionInput}
            placeholder="Ask anything about your selected database..."
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();

                if (!loading && question.trim()) {
                  handleAskQuestion();
                }
              }
            }}
            disabled={loading}
            rows={2}
          />

          <div className={styles.composerFooter}>
            <span className={styles.helperText}>
              Powered by Gemini AI · Enter to ask · Shift + Enter for a new line
            </span>

            <button
              type="button"
              className={styles.askButton}
              onClick={handleAskQuestion}
              disabled={loading || !question.trim()}
            >
              {loading ? "Analyzing..." : "✦ Ask AnalyticsAI"}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
