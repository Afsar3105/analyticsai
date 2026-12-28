
"use client";

import WorkspaceSidebar from "@/components/layout/WorkspaceSidebar";
import ReportsWorkspace from "@/components/reports/ReportsWorkspace";
import styles from "@/components/dashboard/DashboardShell.module.css";

export default function ReportsShell() {
  return (
    <div className={styles.dashboard}>
      <WorkspaceSidebar activePage="reports" />

      <main className={styles.main}>
        <header className={styles.topbar}>
          <div>
            <span className={styles.breadcrumb}>Workspace /</span>
            <strong>Reports</strong>
          </div>

          <span className={styles.guestBadge}>
            ● AnalyticsAI Workspace
          </span>
        </header>

        <ReportsWorkspace />
      </main>
    </div>
  );
}
