
import styles from "./FeaturesSection.module.css";

const features = [
  {
    icon: "✦",
    title: "Ask questions in plain English",
    description:
      "Ask questions about your business data without writing SQL queries. Let AI understand your request and find the answers.",
    accent: "blue",
  },
  {
    icon: "▦",
    title: "Connect your database",
    description:
      "Connect supported databases and explore your business data directly from one intelligent workspace.",
    accent: "purple",
  },
  {
    icon: "↥",
    title: "Upload Excel and CSV",
    description:
      "Upload spreadsheets and analyze your data without manually creating formulas or complicated reports.",
    accent: "blue",
  },
  {
    icon: "◫",
    title: "Interactive visualizations",
    description:
      "Turn query results into charts, tables and easy-to-understand visual reports.",
    accent: "purple",
  },
  {
    icon: "✧",
    title: "AI-powered insights",
    description:
      "Discover patterns, trends and useful business insights from your data.",
    accent: "blue",
  },
  {
    icon: "◷",
    title: "Save your conversations",
    description:
      "Sign in whenever you want to save your chats, reports and previous analysis.",
    accent: "purple",
  },
];

export default function FeaturesSection() {
  return (
    <section id="features" className={`section ${styles.features}`}>
      <div className="container">
        <div className={styles.heading}>
          <span className={styles.eyebrow}>WHAT YOU CAN DO</span>

          <h2 className="section-heading">
            Everything you need to
            <br />
            <span className="text-gradient">understand your data.</span>
          </h2>

          <p className="section-description">
            From asking simple questions to discovering deeper insights,
            AnalyticsAI makes data analysis accessible to everyone.
          </p>
        </div>

        <div className={styles.grid}>
          {features.map((feature) => (
            <article
              className={styles.card}
              key={feature.title}
            >
              <div
                className={`${styles.icon} ${styles[feature.accent]}`}
              >
                {feature.icon}
              </div>

              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
