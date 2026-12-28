
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "AnalyticsAI — Your AI-Powered Data Analyst",
    template: "%s | AnalyticsAI",
  },

  description:
    "Connect your databases, ask questions in natural language, and transform your business data into actionable insights with AnalyticsAI.",

  applicationName: "AnalyticsAI",

  keywords: [
    "AnalyticsAI",
    "AI Analytics",
    "Natural Language SQL",
    "Database Analytics",
    "Business Intelligence",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark">
      <body>{children}</body>
    </html>
  );
}
