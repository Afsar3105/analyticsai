
import styles from "./IntegrationsSection.module.css";

const databases = [
  {
    name: "PostgreSQL",
    detail: "Relational database",
    icon: "🐘",
    available: true,
  },
  {
    name: "MySQL",
    detail: "Relational database",
    icon: "🐬",
    available: false,
  },
  {
    name: "Microsoft SQL Server",
    detail: "Relational database",
    icon: "▦",
    available: false,
  },
  {
    name: "SQLite",
    detail: "Lightweight database",
    icon: "◉",
    available: false,
  },
  {
    name: "MongoDB",
    detail: "Document database",
    icon: "🍃",
    available: false,
  },
];

export default function IntegrationsSection() {
  return (
    <section id="integrations" className={`section ${styles.integrations}`}>
      <div className="container">
        <div className={styles.heading}>
          <span className={styles.eyebrow}>CONNECT YOUR DATA</span>

          <h2 className="section-heading">
            Your data, wherever
            <br />
            <span className="text-gradient">it lives.</span>
          </h2>

          <p className="section-description">
            Connect your database or upload a spreadsheet.
            AnalyticsAI brings your data into one place for analysis.
          </p>
        </div>

        <div className={styles.content}>
          <div className={styles.databasePanel}>
            <div className={styles.panelHeader}>
              <div>
                <h3>Database integrations</h3>
                <p>Connect your existing data sources.</p>
              </div>

              <span className={styles.panelIcon}>⌘</span>
            </div>

            <div className={styles.databaseList}>
              {databases.map((database) => (
                <div
                  className={`${styles.databaseItem} ${
                    database.available ? styles.availableDatabase : styles.comingSoonDatabase
                  }`}
                  key={database.name}
                >
                  <span className={styles.databaseIcon}>
                    {database.icon}
                  </span>

                  <div className={styles.databaseInfo}>
                    <h4>{database.name}</h4>
                    <p>{database.detail}</p>
                  </div>

                  <span
                    className={
                      database.available
                        ? styles.availableBadge
                        : styles.comingSoonBadge
                    }
                  >
                    {database.available ? "Available" : "Coming soon"}
                  </span>

                  {database.available && (
                    <span className={styles.arrow}>↗</span>
                  )}
                </div>
              ))}
            </div>

            <p className={styles.note}>
              More database integrations are coming as AnalyticsAI grows.
            </p>
          </div>

          <div className={styles.uploadPanel}>
            <div className={styles.uploadIcon}>↥</div>

            <span className={styles.uploadLabel}>FILE UPLOAD</span>

            <span className={styles.uploadComingSoon}>
              COMING SOON
            </span>

            <h3>Bring your spreadsheets to life.</h3>

            <p>
              Excel and CSV uploads are coming soon.
              Soon, you will be able to analyze your spreadsheet data
              directly with AnalyticsAI.
            </p>

            <div className={styles.fileTypes}>
              <span>.XLSX</span>
              <span>.XLS</span>
              <span>.CSV</span>
            </div>

            <p className={styles.uploadFootnote}>
              Spreadsheet analysis is currently under development.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
