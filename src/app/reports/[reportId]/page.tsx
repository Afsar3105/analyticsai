
import WorkspaceSidebar from "@/components/layout/WorkspaceSidebar";
import ReportDetailsWorkspace from "@/components/reports/ReportDetailsWorkspace";
import styles from "@/components/dashboard/DashboardShell.module.css";

export const instant = false;

interface ReportPageProps {
  params: Promise<{
    reportId: string;
  }>;
}

export default async function ReportDetailsPage({
  params,
}: ReportPageProps) {
  const { reportId } = await params;

  return (
    <div className={styles.dashboard}>
      <WorkspaceSidebar activePage="reports" />

      <main className={styles.main}>
        <header className={styles.topbar}>
          <div>
            <span className={styles.breadcrumb}>Workspace / Reports /</span>
            <strong>Report Details</strong>
          </div>

          <span className={styles.guestBadge}>
            ● AnalyticsAI Workspace
          </span>
        </header>

        <ReportDetailsWorkspace reportId={reportId} />
      </main>
    </div>
  );
}
