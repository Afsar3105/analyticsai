
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";

import styles from "./DataSourcesWorkspace.module.css";

type ConnectionMode = "fields" | "url";

interface ConnectionResult {
  success: boolean;
  database?: string;
  role?: string;
  tables?: string[];
  message?: string;
  saved?: boolean;
}

interface SavedConnection {
  id: string;
  name: string;
  database_type: string;
  host: string | null;
  port: number | null;
  database_name: string | null;
  status: "active" | "inactive" | "error";
  last_tested_at: string | null;
  created_at: string;
}

type ConnectionAccess = "loading" | "signed-in" | "guest" | "error";

export default function DataSourcesWorkspace() {
  const [mode, setMode] = useState<ConnectionMode>("fields");

  const [host, setHost] = useState("");
  const [port, setPort] = useState("5432");
  const [database, setDatabase] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [ssl, setSsl] = useState(true);
  const [connectionString, setConnectionString] = useState("");

  const [connectionName, setConnectionName] = useState(
    "My PostgreSQL Database"
  );

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<ConnectionResult | null>(null);

  const [connections, setConnections] = useState<SavedConnection[]>([]);
  const [connectionAccess, setConnectionAccess] =
    useState<ConnectionAccess>("loading");
  const [connectionsLoading, setConnectionsLoading] = useState(true);
  const [connectionsMessage, setConnectionsMessage] = useState("");
  const [disconnectingId, setDisconnectingId] = useState<string | null>(
    null
  );

  const loadSavedConnections = useCallback(async () => {
    setConnectionsLoading(true);
    setConnectionsMessage("");

    try {
      const response = await fetch("/api/data-sources/list", {
        method: "GET",
        cache: "no-store",
      });

      const data = await response.json();

      if (response.status === 401) {
        setConnections([]);
        setConnectionAccess("guest");
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to load saved connections."
        );
      }

      setConnections(data.connections ?? []);
      setConnectionAccess("signed-in");
    } catch {
      setConnectionsMessage(
        "Unable to load your saved databases. Please try again."
      );
      setConnectionAccess("error");
    } finally {
      setConnectionsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSavedConnections();
  }, [loadSavedConnections]);

  function getConnectionPayload() {
    return mode === "fields"
      ? {
          mode,
          host,
          port: Number(port),
          database,
          username,
          password,
          ssl,
        }
      : {
          mode,
          connectionString,
        };
  }

  async function handleTestConnection(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setLoading(true);
    setResult(null);

    try {
      const response = await fetch(
        "/api/data-sources/test-connection",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(getConnectionPayload()),
        }
      );

      const data: ConnectionResult = await response.json();

      setResult(data);
    } catch {
      setResult({
        success: false,
        message: "Unable to reach AnalyticsAI. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveConnection() {
    if (!connectionName.trim()) {
      setResult({
        success: false,
        message: "Please enter a connection name.",
      });
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/data-sources/save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...getConnectionPayload(),
          name: connectionName.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setResult((previous) => ({
          success: true,
          database: previous?.database,
          role: previous?.role,
          tables: previous?.tables,
          message:
            data.message || "Unable to save the database connection.",
        }));

        return;
      }

      setResult((previous) =>
        previous
          ? {
              ...previous,
              saved: true,
              message: data.message || "Connection saved successfully.",
            }
          : previous
      );

      // Clear credentials from component state after saving.
      setPassword("");
      setConnectionString("");

      // Refresh the connected database list.
      await loadSavedConnections();
    } catch {
      setResult((previous) => ({
        success: true,
        database: previous?.database,
        role: previous?.role,
        tables: previous?.tables,
        message: "Unable to reach AnalyticsAI. Please try again.",
      }));
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect(connection: SavedConnection) {
    const confirmed = window.confirm(
      `Disconnect "${connection.name}" from AnalyticsAI? This removes the saved connection from your workspace. Your actual database and its data will not be deleted.`
    );

    if (!confirmed) {
      return;
    }

    setDisconnectingId(connection.id);
    setConnectionsMessage("");

    try {
      const response = await fetch("/api/data-sources/disconnect", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          connectionId: connection.id,
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        setConnectionAccess("guest");
        setConnections([]);
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to disconnect this database."
        );
      }

      setConnections((previous) =>
        previous.filter((item) => item.id !== connection.id)
      );

      setConnectionsMessage(
        `"${connection.name}" was disconnected successfully.`
      );
    } catch (error) {
      setConnectionsMessage(
        error instanceof Error
          ? error.message
          : "Unable to disconnect this database. Please try again."
      );
    } finally {
      setDisconnectingId(null);
    }
  }

  function changeMode(nextMode: ConnectionMode) {
    setMode(nextMode);
    setResult(null);
  }

  function formatDate(value: string | null) {
    if (!value) {
      return "Not tested";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Not available";
    }

    return date.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  return (
    <section className={styles.workspace}>
      <div className={styles.heading}>
        <span className={styles.eyebrow}>DATA SOURCES</span>
        <h1>Connect your database</h1>
        <p>
          Connect your PostgreSQL database to explore your business
          data and generate insights using AI.
        </p>
      </div>

      <div className={styles.connectionCard}>
        <div className={styles.cardHeading}>
          <div className={styles.databaseIcon}>◈</div>
          <div>
            <h2>PostgreSQL connection</h2>
            <p>Connect Neon, Supabase, or any PostgreSQL database.</p>
          </div>
        </div>

        <div className={styles.modeSwitch}>
          <button
            type="button"
            className={mode === "fields" ? styles.modeActive : ""}
            onClick={() => changeMode("fields")}
          >
            Individual fields
          </button>

          <button
            type="button"
            className={mode === "url" ? styles.modeActive : ""}
            onClick={() => changeMode("url")}
          >
            Connection string
          </button>
        </div>

        <form onSubmit={handleTestConnection} className={styles.form}>
          {mode === "fields" ? (
            <>
              <div className={styles.field}>
                <label htmlFor="database-host">Host</label>
                <input
                  id="database-host"
                  type="text"
                  placeholder="ep-example.region.aws.neon.tech"
                  value={host}
                  onChange={(event) => setHost(event.target.value)}
                  autoComplete="off"
                  required
                />
              </div>

              <div className={styles.fieldGrid}>
                <div className={styles.field}>
                  <label htmlFor="database-port">Port</label>
                  <input
                    id="database-port"
                    type="number"
                    min="1"
                    max="65535"
                    value={port}
                    onChange={(event) => setPort(event.target.value)}
                    required
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="database-name">Database name</label>
                  <input
                    id="database-name"
                    type="text"
                    placeholder="neondb"
                    value={database}
                    onChange={(event) => setDatabase(event.target.value)}
                    autoComplete="off"
                    required
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label htmlFor="database-username">Username</label>
                <input
                  id="database-username"
                  type="text"
                  placeholder="Database username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="off"
                  required
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="database-password">Password</label>
                <input
                  id="database-password"
                  type="password"
                  placeholder="Database password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>

              <label className={styles.sslOption}>
                <input
                  type="checkbox"
                  checked={ssl}
                  onChange={(event) => setSsl(event.target.checked)}
                />
                <span>
                  <strong>Use SSL connection</strong>
                  <small>
                    Recommended for hosted databases such as Neon.
                  </small>
                </span>
              </label>
            </>
          ) : (
            <div className={styles.field}>
              <label htmlFor="connection-string">
                PostgreSQL connection string
              </label>
              <textarea
                id="connection-string"
                rows={4}
                placeholder="postgresql://username:password@host:5432/database?sslmode=require"
                value={connectionString}
                onChange={(event) =>
                  setConnectionString(event.target.value)
                }
                autoComplete="off"
                required
              />
              <small className={styles.fieldHint}>
                Your connection string is sent to the AnalyticsAI
                server for testing. It is not saved until you choose
                Save connection.
              </small>
            </div>
          )}

          <button
            type="submit"
            className={styles.testButton}
            disabled={loading || saving}
          >
            {loading ? (
              <>
                <span className={styles.spinner} />
                Testing connection...
              </>
            ) : (
              "Test connection →"
            )}
          </button>
        </form>

        {result && (
          <div
            className={`${styles.result} ${
              result.success
                ? styles.resultSuccess
                : styles.resultError
            }`}
            role="status"
            aria-live="polite"
          >
            {result.success ? (
              <>
                <div className={styles.resultTitle}>
                  <span>✓</span>
                  {result.saved
                    ? "Connection saved successfully"
                    : "Connection successful"}
                </div>

                <div className={styles.databaseDetails}>
                  <div>
                    <small>Database</small>
                    <strong>{result.database}</strong>
                  </div>

                  <div>
                    <small>Connected role</small>
                    <strong>{result.role}</strong>
                  </div>

                  <div>
                    <small>Tables found</small>
                    <strong>{result.tables?.length ?? 0}</strong>
                  </div>
                </div>

                <div className={styles.tableList}>
                  <strong>Available tables</strong>

                  {result.tables && result.tables.length > 0 ? (
                    <div className={styles.tableTags}>
                      {result.tables.map((table) => (
                        <span key={table}>{table}</span>
                      ))}
                    </div>
                  ) : (
                    <p>No tables found in the public schema.</p>
                  )}
                </div>

                {!result.saved ? (
                  <div className={styles.form}>
                    <div className={styles.field}>
                      <label htmlFor="connection-display-name">
                        Connection name
                      </label>
                      <input
                        id="connection-display-name"
                        type="text"
                        maxLength={100}
                        placeholder="e.g. Production Database"
                        value={connectionName}
                        onChange={(event) =>
                          setConnectionName(event.target.value)
                        }
                        required
                      />
                      <small className={styles.fieldHint}>
                        Choose a name to identify this database in
                        your workspace.
                      </small>
                    </div>

                    <button
                      type="button"
                      className={styles.testButton}
                      onClick={handleSaveConnection}
                      disabled={saving || !connectionName.trim()}
                    >
                      {saving ? (
                        <>
                          <span className={styles.spinner} />
                          Saving connection...
                        </>
                      ) : (
                        "Save connection →"
                      )}
                    </button>

                    <p className={styles.successNote}>
                      Your credentials will be encrypted before
                      being stored.
                    </p>
                  </div>
                ) : (
                  <p className={styles.successNote}>
                    {result.message}
                  </p>
                )}

                {result.message && !result.saved && (
                  <p className={styles.fieldHint}>
                    {result.message}
                  </p>
                )}
              </>
            ) : (
              <>
                <div className={styles.resultTitle}>
                  <span>!</span>
                  Connection failed
                </div>
                <p>{result.message}</p>
              </>
            )}
          </div>
        )}
      </div>

      <section className={styles.savedSection}>
        <div className={styles.savedHeading}>
          <div>
            <span className={styles.eyebrow}>YOUR WORKSPACE</span>
            <h2>Connected databases</h2>
            <p>
              Your saved database connections are available whenever
              you sign in.
            </p>
          </div>

          {connectionAccess === "signed-in" && (
            <span className={styles.connectionCount}>
              {connections.length}{" "}
              {connections.length === 1 ? "database" : "databases"}
            </span>
          )}
        </div>

        {connectionsLoading || connectionAccess === "loading" ? (
          <div className={styles.savedMessage}>
            <span className={styles.spinner} />
            Loading your saved databases...
          </div>
        ) : connectionAccess === "guest" ? (
          <div className={styles.savedMessage}>
            <h3>Sign in to manage your databases</h3>
            <p>
              You can test a database connection as a guest, but
              saving and managing connections requires an account.
            </p>
            <Link href="/login" className={styles.signInLink}>
              Sign in to your account →
            </Link>
          </div>
        ) : connectionAccess === "error" ? (
          <div className={styles.savedMessage}>
            <p>{connectionsMessage}</p>
            <button
              type="button"
              className={styles.retryButton}
              onClick={loadSavedConnections}
            >
              Try again
            </button>
          </div>
        ) : connections.length === 0 ? (
          <div className={styles.savedMessage}>
            <h3>No connected databases yet</h3>
            <p>
              Test a PostgreSQL connection above and save it to make
              it available in your Analyst workspace.
            </p>
          </div>
        ) : (
          <div className={styles.savedList}>
            {connections.map((connection) => (
              <article
                className={styles.savedCard}
                key={connection.id}
              >
                <div className={styles.savedCardTop}>
                  <div className={styles.savedDatabaseIcon}>◈</div>

                  <div className={styles.savedCardInfo}>
                    <h3>{connection.name}</h3>
                    <p>
                      {connection.database_type.toUpperCase()} ·{" "}
                      {connection.database_name || "Database name unavailable"}
                    </p>
                  </div>

                  <span
                    className={`${styles.status} ${
                      connection.status === "active"
                        ? styles.statusActive
                        : styles.statusInactive
                    }`}
                  >
                    {connection.status}
                  </span>
                </div>

                <div className={styles.savedMetadata}>
                  <div>
                    <small>Host</small>
                    <strong>{connection.host || "Not available"}</strong>
                  </div>

                  <div>
                    <small>Port</small>
                    <strong>{connection.port ?? "Default"}</strong>
                  </div>

                  <div>
                    <small>Last tested</small>
                    <strong>{formatDate(connection.last_tested_at)}</strong>
                  </div>
                </div>

                <div className={styles.savedCardFooter}>
                  <span>
                    Added {formatDate(connection.created_at)}
                  </span>

                  <button
                    type="button"
                    className={styles.disconnectButton}
                    onClick={() => handleDisconnect(connection)}
                    disabled={disconnectingId === connection.id}
                  >
                    {disconnectingId === connection.id
                      ? "Disconnecting..."
                      : "Disconnect"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {connectionsMessage && connectionAccess === "signed-in" && (
          <p className={styles.savedFeedback} role="status">
            {connectionsMessage}
          </p>
        )}
      </section>

      <div className={styles.securityNote}>
        <span>🔒</span>
        <p>
          Credentials are not saved during testing. When you choose
          Save connection, AnalyticsAI encrypts them before storing
          them on the server. Disconnecting removes the saved
          connection from AnalyticsAI only; it does not delete your
          actual database or its data.
        </p>
      </div>
    </section>
  );
}
