
import Link from "next/link";
import styles from "./HowItWorksSection.module.css";

const steps = [
  {
    number: "01",
    icon: "⌘",
    title: "Connect or upload your data",
    description:
      "Connect your database or upload an Excel or CSV file. Your workspace is ready for analysis.",
  },
  {
    number: "02",
    icon: "✦",
    title: "Ask questions naturally",
    description:
      "Type a question in everyday language. AI translates your request into a data query and analyzes the results.",
  },
  {
    number: "03",
    icon: "▥",
    title: "Explore your insights",
    description:
      "View results, charts and insights. Sign in if you want to save your conversations and reports.",
  },
];

export default function HowItWorksSection() {
  return (
    <section id="how-it-works" className={`section ${styles.workflow}`}>
      <div className="container">
        <div className={styles.heading}>
          <span className={styles.eyebrow}>HOW IT WORKS</span>

          <h2 className="section-heading">
            From data to insights.
            <br />
            <span className="text-gradient">It's that simple.</span>
          </h2>

          <p className="section-description">
            No SQL expertise. No complicated setup. Just bring your data
            and start asking questions.
          </p>
        </div>

        <div className={styles.steps}>
          {steps.map((step) => (
            <article className={styles.step} key={step.number}>
              <div className={styles.stepTop}>
                <span className={styles.number}>{step.number}</span>
                <span className={styles.stepIcon}>{step.icon}</span>
              </div>

              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>

        <div className={styles.bottomCta}>
          <div>
            <h3>Ready to explore your data?</h3>
            <p>Start analyzing. No account required.</p>
          </div>

          <Link href="/dashboard" className={styles.ctaButton}>
            Open dashboard <span>→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
