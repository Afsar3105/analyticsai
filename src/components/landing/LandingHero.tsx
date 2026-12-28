
import styles from "./LandingHero.module.css";

export default function LandingHero() {
  const bars = [38, 55, 43, 68, 51, 78, 60, 88, 70, 95, 76, 100];

  return (
    <section className={styles.hero}>
      <div className={styles.backgroundGlow} />
      <div className={styles.gridPattern} />

      <div className={`container ${styles.heroContainer}`}>

        {/* HERO CONTENT */}

        <div className={styles.heroContent}>
          <div className={styles.eyebrow}>
            <span className={styles.statusDot} />
            <span>INTRODUCING YOUR AI DATA ANALYST</span>
            <span className={styles.eyebrowArrow}>↗</span>
          </div>

          <h1 className={styles.heading}>
            Your data has
            <br />
            answers.
            <br />
            <span>Ask AI.</span>
          </h1>

          <p className={styles.description}>
            Turn complex databases into clear business insights.
            Ask questions in plain English and let AI do the
            analysis, SQL generation and visualization for you.
          </p>

          <div className={styles.heroActions}>
            <a href="/dashboard" className={styles.primaryButton}>
              Start analyzing
              <span>→</span>
            </a>

            <a href="#how-it-works" className={styles.secondaryButton}>
              <span className={styles.playIcon}>▶</span>
              See how it works
            </a>
          </div>

          <div className={styles.trustInfo}>
            <div className={styles.avatarStack}>
              <span>A</span>
              <span>D</span>
              <span>M</span>
              <span>+</span>
            </div>

            <p>
              Built for people who work with data
            </p>
          </div>
        </div>

        {/* DASHBOARD PREVIEW */}

        <div className={styles.visualArea}>
        <div className={`${styles.orbit} ${styles.orbitOne}`} />
        <div className={`${styles.orbit} ${styles.orbitTwo}`} />

          <div className={styles.floatingLabel}>
            <span className={styles.floatingIcon}>✦</span>
            AI-powered insights
          </div>

          <div className={styles.dashboard}>
            {/* Dashboard header */}

            <div className={styles.dashboardHeader}>
              <div>
                <div className={styles.dashboardTitle}>
                  Analytics Overview
                </div>
                <div className={styles.dashboardSubtitle}>
                  Your business at a glance
                </div>
              </div>

              <div className={styles.liveIndicator}>
                <span />
                LIVE
              </div>
            </div>

            {/* Metric cards */}

            <div className={styles.metrics}>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>
                  Total Revenue
                </span>
                <strong>$84,254</strong>
                <span className={styles.metricGrowth}>
                  ↗ 12.8%
                </span>
              </div>

              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>
                  Customers
                </span>
                <strong>2,420</strong>
                <span className={styles.metricGrowth}>
                  ↗ 8.4%
                </span>
              </div>

              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>
                  Conversion
                </span>
                <strong>6.82%</strong>
                <span className={styles.metricGrowth}>
                  ↗ 2.1%
                </span>
              </div>
            </div>

            {/* Chart */}

            <div className={styles.chartCard}>
              <div className={styles.chartHeader}>
                <div>
                  <strong>Revenue Analytics</strong>
                  <span>Monthly performance</span>
                </div>

                <span className={styles.chartPeriod}>
                  Last 12 months⌄
                </span>
              </div>

              <div className={styles.chart}>
                <div className={styles.chartYAxis}>
                  <span>$100k</span>
                  <span>$75k</span>
                  <span>$50k</span>
                  <span>$25k</span>
                  <span>$0</span>
                </div>

                <div className={styles.chartPlot}>
                  <div className={styles.chartGrid}>
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>

                  <div className={styles.barGroup}>
                    {bars.map((height, index) => (
                      <div
                        key={index}
                        className={styles.bar}
                        style={{
                          height: `${height}%`,
                          animationDelay: `${index * 60}ms`,
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className={styles.chartMonths}>
                <span>Jan</span>
                <span>Mar</span>
                <span>May</span>
                <span>Jul</span>
                <span>Sep</span>
                <span>Nov</span>
              </div>
            </div>

            {/* AI Insight */}

            <div className={styles.aiInsight}>
              <div className={styles.aiIcon}>✦</div>

              <div>
                <strong>AI Insight</strong>
                <p>
                  Revenue is trending upward. Your strongest
                  growth is coming from returning customers.
                </p>
              </div>

              <span className={styles.insightArrow}>↗</span>
            </div>
          </div>

          <div className={styles.floatingBadge}>
            <span>✦</span>
            Ask in plain English
          </div>
        </div>
      </div>

      {/* BOTTOM SCROLL INDICATOR */}

      <div className={styles.scrollIndicator}>
        <span />
        Explore AnalyticsAI
      </div>
    </section>
  );
}
