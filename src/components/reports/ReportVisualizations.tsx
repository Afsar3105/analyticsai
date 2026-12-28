
"use client";

import { useMemo, useState } from "react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  analyzeChartData,
  buildChartData,
  calculateMetric,
} from "@/components/charts/chart-data-utils";

import styles from "./ReportVisualizations.module.css";

interface ReportVisualizationsProps {
  rows: Record<string, unknown>[];
  rowCount: number;
  truncated: boolean;
}

type VisualizationType = "bar" | "line" | "kpi";

const chartColors = [
  "#7895FF",
  "#B18CFF",
  "#38BDF8",
  "#34D399",
  "#FBBF24",
  "#FB7185",
];

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(value);
}

export default function ReportVisualizations({
  rows,
  rowCount,
  truncated,
}: ReportVisualizationsProps) {
  const [selectedVisualization, setSelectedVisualization] =
    useState<VisualizationType>("bar");

  const analysis = useMemo(
    () => analyzeChartData(rows),
    [rows]
  );

  const categoryColumn =
    analysis.suggestedDate ??
    analysis.suggestedCategory ??
    null;

  const selectedMetrics =
    analysis.suggestedMetrics.length > 0
      ? analysis.suggestedMetrics
      : analysis.numericColumns;

  const chartData = useMemo(
    () =>
      buildChartData(
        rows,
        categoryColumn,
        selectedMetrics
      ),
    [rows, categoryColumn, selectedMetrics]
  );

  const hasNumericColumns =
    analysis.numericColumns.length > 0;

  return (
    <section className={styles.visualizations}>
      <div className={styles.sectionHeader}>
        <div>
          <span className={styles.eyebrow}>
            DATA VISUALIZATION
          </span>

          <h2>Charts & Analytics</h2>

          <p>
            Explore visual insights from your saved query results.
          </p>
        </div>
      </div>

      <div className={styles.toolSelector}>
        <button
          type="button"
          className={`${styles.toolButton} ${
            selectedVisualization === "bar"
              ? styles.activeTool
              : ""
          }`}
          onClick={() => setSelectedVisualization("bar")}
        >
          <span>▥</span>
          Bar Chart
        </button>

        <button
          type="button"
          className={`${styles.toolButton} ${
            selectedVisualization === "line"
              ? styles.activeTool
              : ""
          }`}
          onClick={() => setSelectedVisualization("line")}
        >
          <span>⌁</span>
          Line Chart
        </button>

        <button
          type="button"
          className={`${styles.toolButton} ${
            selectedVisualization === "kpi"
              ? styles.activeTool
              : ""
          }`}
          onClick={() => setSelectedVisualization("kpi")}
        >
          <span>▦</span>
          KPI Analytics
        </button>
      </div>

      {selectedVisualization === "bar" && (
        <section className={styles.chartPanel}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.panelEyebrow}>
                COMPARISON
              </span>

              <h3>Bar Chart</h3>

              <p>
                Compare numeric values across categories.
              </p>
            </div>
          </div>

          {!hasNumericColumns || chartData.length === 0 ? (
            <div className={styles.emptyState}>
              No numeric data is available for the bar chart.
            </div>
          ) : (
            <div className={styles.chartWrapper}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{
                    top: 10,
                    right: 20,
                    left: 5,
                    bottom: 10,
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(150,160,190,0.18)"
                  />

                  <XAxis
                    dataKey="category"
                    tick={{ fill: "#AAB4CA", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <YAxis
                    tick={{ fill: "#AAB4CA", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip />

                  {selectedMetrics.map((metric, index) => (
                    <Bar
                      key={metric}
                      dataKey={metric}
                      name={metric}
                      fill={
                        chartColors[index % chartColors.length]
                      }
                      radius={[4, 4, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {selectedVisualization === "line" && (
        <section className={styles.chartPanel}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.panelEyebrow}>
                TRENDS
              </span>

              <h3>Line Chart</h3>

              <p>
                Track numeric values across categories or dates.
              </p>
            </div>
          </div>

          {!hasNumericColumns || chartData.length === 0 ? (
            <div className={styles.emptyState}>
              No numeric data is available for the line chart.
            </div>
          ) : (
            <div className={styles.chartWrapper}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={chartData}
                  margin={{
                    top: 10,
                    right: 20,
                    left: 5,
                    bottom: 10,
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(150,160,190,0.18)"
                  />

                  <XAxis
                    dataKey="category"
                    tick={{ fill: "#AAB4CA", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <YAxis
                    tick={{ fill: "#AAB4CA", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip />

                  {selectedMetrics.map((metric, index) => (
                    <Line
                      key={metric}
                      type="monotone"
                      dataKey={metric}
                      name={metric}
                      stroke={
                        chartColors[index % chartColors.length]
                      }
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 5 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {selectedVisualization === "kpi" && (
        <section className={styles.chartPanel}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.panelEyebrow}>
                PERFORMANCE METRICS
              </span>

              <h3>Key Performance Indicators</h3>

              <p>
                Statistical overview of your saved query results.
              </p>
            </div>
          </div>

          <div className={styles.kpiGrid}>
            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>
                Total rows returned
              </span>

              <strong className={styles.kpiValue}>
                {formatNumber(rowCount)}
              </strong>

              <span className={styles.kpiNote}>
                {truncated
                  ? "Database results exceed the display limit."
                  : "Complete result set."}
              </span>
            </div>

            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>
                Rows displayed
              </span>

              <strong className={styles.kpiValue}>
                {formatNumber(rows.length)}
              </strong>

              <span className={styles.kpiNote}>
                Rows available for calculations.
              </span>
            </div>

            {analysis.numericColumns.map((column) => {
              const stats = calculateMetric(rows, column);

              const metrics = [
                { label: `Sum · ${column}`, value: stats.sum },
                { label: `Average · ${column}`, value: stats.average },
                { label: `Minimum · ${column}`, value: stats.minimum },
                { label: `Maximum · ${column}`, value: stats.maximum },
                { label: `Count · ${column}`, value: stats.count },
              ];

              return metrics.map((metric) => (
                <div
                  key={`${column}-${metric.label}`}
                  className={styles.kpiCard}
                >
                  <span className={styles.kpiLabel}>
                    {metric.label}
                  </span>

                  <strong className={styles.kpiValue}>
                    {formatNumber(metric.value)}
                  </strong>

                  <span className={styles.kpiNote}>
                    Based on displayed rows.
                  </span>
                </div>
              ));
            })}
          </div>

          {analysis.numericColumns.length === 0 && (
            <div className={styles.emptyState}>
              No numeric columns were found in these query results.
            </div>
          )}

          <p className={styles.disclaimer}>
            Statistical calculations use the saved displayed rows.
            {truncated &&
              " These calculations represent the displayed sample, not the complete database result set."}
          </p>
        </section>
      )}
    </section>
  );
}
