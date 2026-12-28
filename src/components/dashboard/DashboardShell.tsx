
"use client";

import WorkspaceSidebar from "@/components/layout/WorkspaceSidebar";
import DataSourcesWorkspace from "@/components/data-sources/DataSourcesWorkspace";
import styles from "./DashboardShell.module.css";

export default function DashboardShell() {
  return (
    <div className={styles.dashboard}>
      <WorkspaceSidebar activePage="data-sources" />

      <main className={styles.main}>
        <header className={styles.topbar}>
          <div>
            <span className={styles.breadcrumb}>Workspace /</span>
            <strong>Data sources</strong>
          </div>

          <span className={styles.guestBadge}>
            ● AnalyticsAI Workspace
          </span>
        </header>

        <DataSourcesWorkspace />
      </main>
    </div>
  );
}
