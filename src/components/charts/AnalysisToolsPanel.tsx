
"use client";

import { useEffect, useMemo, useState } from "react";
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
} from "./chart-data-utils";

import styles from "./AnalysisToolsPanel.module.css";

export type AnalysisTool = "bar" | "line" | "kpi" | "explanation";

interface AnalysisToolsPanelProps {
  rows: Record<string, unknown>[];
  rowCount: number;
  truncated: boolean;
  explanation?: string | null;
  selectedTool: AnalysisTool | null;
  onToolChange: (tool: AnalysisTool | null) => void;
}

const toolOptions: {
  id: AnalysisTool;
  label: string;
}[] = [
  { id: "bar", label: "Bar chart" },
  { id: "line", label: "Line chart" },
  { id: "kpi", label: "KPI" },
  { id: "explanation", label: "Explanation" },
];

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

export default function AnalysisToolsPanel({
  rows,
  rowCount,
  truncated,
  explanation,
  selectedTool,
  onToolChange,
}: AnalysisToolsPanelProps) {
  const analysis = useMemo(
    () => analyzeChartData(rows),
    [rows]
  );

  const [categoryColumn, setCategoryColumn] = useState("");
  const [selectedMetrics, setSelectedMetrics] = useState<string[]>([]);

  // Set sensible defaults whenever a new result arrives.
  useEffect(() => {
    const defaultCategory =
      analysis.suggestedDate ??
      analysis.suggestedCategory ??
      "";

    setCategoryColumn(defaultCategory);
    setSelectedMetrics(analysis.suggestedMetrics);
  }, [analysis]);

  const chartData = useMemo(
    () =>
      buildChartData(
        rows,
        categoryColumn || null,
        selectedMetrics
      ),
    [rows, categoryColumn, selectedMetrics]
  );

  function handleToolClick(tool: AnalysisTool) {
    onToolChange(selectedTool === tool ? null : tool);
  }

  function handleMetricChange(metric: string) {
    setSelectedMetrics((current) =>
      current.includes(metric)
        ? current.filter((item) => item !== metric)
        : [...current, metric]
    );
  }

  const hasNumericColumns = analysis.numericColumns.length > 0;

  function renderChartControls() {
    return (
      <div className={styles.chartControls}>
        <div className={styles.controlGroup}>
          <label
            htmlFor="chart-category"
            className={styles.controlLabel}
          >
            Category / X-axis
          </label>

          <select
            id="chart-category"
            className={styles.columnSelect}
            value={categoryColumn}
            onChange={(event) =>
              setCategoryColumn(event.target.value)
            }
          >
            <option value="">Row number</option>

            {analysis.categoryColumns.map((column) => (
              <option key={column} value={column}>
                {column}
              </option>
            ))}

            {analysis.dateColumns.map((column) => (
              <option key={column} value={column}>
                {column} (Date)
              </option>
            ))}
          </select>
        </div>

        <div className={styles.controlGroup}>
          <span className={styles.controlLabel}>
            Numeric metrics
          </span>

          <div className={styles.metricOptions}>
            {analysis.numericColumns.map((metric) => (
              <label
                key={metric}
                className={styles.metricOption}
              >
                <input
                  type="checkbox"
                  checked={selectedMetrics.includes(metric)}
                  onChange={() => handleMetricChange(metric)}
                />
                <span>{metric}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.toolsContainer}>
      <div className={styles.toolSelector}>
        {toolOptions.map((tool) => (
          <button
            key={tool.id}
            type="button"
            className={`${styles.toolButton} ${
              selectedTool === tool.id ? styles.activeTool : ""
            }`}
            onClick={() => handleToolClick(tool.id)}
          >
            {tool.label}
          </button>
        ))}
      </div>

      {selectedTool && (
        <div className={styles.toolPanel}>
          {/* BAR CHART */}
          {selectedTool === "bar" && (
            <>
              <h3 className={styles.panelTitle}>
                Bar chart
              </h3>

              <p className={styles.panelDescription}>
                Compare numeric values across categories.
              </p>

              {hasNumericColumns && renderChartControls()}

              {!hasNumericColumns || !selectedMetrics.length ? (
                <p className={styles.emptyMessage}>
                  Select at least one numeric metric to display
                  the chart.
                </p>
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
            </>
          )}

          {/* LINE CHART */}
          {selectedTool === "line" && (
            <>
              <h3 className={styles.panelTitle}>
                Line chart
              </h3>

              <p className={styles.panelDescription}>
                Track and compare numeric values across categories
                or dates.
              </p>

              {hasNumericColumns && renderChartControls()}

              {!hasNumericColumns || !selectedMetrics.length ? (
                <p className={styles.emptyMessage}>
                  Select at least one numeric metric to display
                  the chart.
                </p>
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
            </>
          )}

          {/* KPI ANALYTICS */}
          {selectedTool === "kpi" && (
            <>
              <h3 className={styles.panelTitle}>
                Key performance indicators
              </h3>

              <p className={styles.panelDescription}>
                Detailed statistical overview of your query results.
              </p>

              <div className={styles.kpiGrid}>
                {/* Actual database row count */}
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

                {/* Displayed rows */}
                <div className={styles.kpiCard}>
                  <span className={styles.kpiLabel}>
                    Rows displayed
                  </span>

                  <strong className={styles.kpiValue}>
                    {formatNumber(rows.length)}
                  </strong>

                  <span className={styles.kpiNote}>
                    Rows available for charts and calculations.
                  </span>
                </div>

                {/* Statistical KPIs for every numeric column */}
                {analysis.numericColumns.map((column) => {
                  const stats = calculateMetric(rows, column);

                  const metrics = [
                    {
                      label: `Sum · ${column}`,
                      value: stats.sum,
                    },
                    {
                      label: `Average · ${column}`,
                      value: stats.average,
                    },
                    {
                      label: `Minimum · ${column}`,
                      value: stats.minimum,
                    },
                    {
                      label: `Maximum · ${column}`,
                      value: stats.maximum,
                    },
                    {
                      label: `Count · ${column}`,
                      value: stats.count,
                    },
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
                        Based on displayed rows
                      </span>
                    </div>
                  ));
                })}
              </div>

              {analysis.numericColumns.length === 0 && (
                <p className={styles.emptyMessage}>
                  No numeric columns were found in these query results.
                  Try a query that returns numerical values to see
                  statistical KPIs.
                </p>
              )}

              <p className={styles.kpiNote}>
                Statistical calculations use the rows displayed in
                the results table. When results are limited, these
                calculations represent the displayed sample, not
                the complete database result set.
              </p>
            </>
          )}

          {/* NATURAL LANGUAGE EXPLANATION */}
          {selectedTool === "explanation" && (
            <>
              <h3 className={styles.panelTitle}>
                Analysis explanation
              </h3>

              <p className={styles.explanationText}>
                {explanation ||
                  "An explanation is not available for this result."}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
