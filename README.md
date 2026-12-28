# AnalyticsAI

**Ask questions. Get insights. Make data-driven decisions.**

AnalyticsAI is an AI-powered data analytics platform that allows users to explore databases using natural language. Instead of manually writing SQL queries, users can ask questions in plain English and receive generated SQL, query results, AI-powered explanations, and interactive visualizations.

## Overview

AnalyticsAI connects to PostgreSQL databases and uses Google's Gemini AI to translate natural-language questions into SQL queries.

Users can explore their data, understand results through AI-generated explanations, visualize trends, and save analyses as reports.

The goal is to make database analytics more accessible without requiring users to write SQL manually.

## Features

### AI-Powered SQL Generation
- Ask questions about your data using natural language.
- Generate SQL queries using Google Gemini.
- Validate generated queries before execution.
- Execute read-only queries against PostgreSQL databases.

### Database Connections
- Connect to PostgreSQL databases.
- Test database connections before saving them.
- Save database connections securely.
- Manage previously saved connections.
- Explore sample databases to understand the platform.

### Data Analysis and Visualization
- View query results in structured tables.
- Generate interactive bar charts and line charts.
- Calculate key performance indicators (KPIs).
- View AI-generated analysis explanations.

### Saved Reports
- Save completed analyses.
- Access previously saved reports.
- Review SQL queries and their results.
- Revisit AI-generated explanations and visualizations.

### Authentication
- User registration and login.
- Secure session management.
- Password reset functionality.
- User-specific saved reports and database connections.

## Supported Integrations

| Integration | Availability |
|---|---|
| PostgreSQL | Available |
| MySQL | Coming soon |
| Microsoft SQL Server | Coming soon |
| SQLite | Coming soon |
| MongoDB | Coming soon |
| Excel / CSV uploads | Coming soon |

PostgreSQL is the currently supported database integration. Additional database and file integrations are planned for future releases.

## How It Works

1. **Ask a question:** The user enters a question in plain English.
2. **Understand the schema:** AnalyticsAI retrieves relevant database schema information.
3. **Generate SQL:** Google Gemini converts the question into a SQL query.
4. **Validate the query:** The application checks that the generated query is permitted.
5. **Execute the query:** The validated read-only query runs against PostgreSQL.
6. **Present insights:** Results are displayed with interactive visualizations and AI-generated explanations.
7. **Save the analysis:** Users can save their completed analyses as reports.

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js | Full-stack application framework |
| React | User interface |
| TypeScript | Type-safe development |
| Google Gemini | Natural-language-to-SQL generation and AI explanations |
| PostgreSQL | Supported analytics database |
| Neon | Managed PostgreSQL infrastructure |
| Supabase | Authentication and application data storage |
| Recharts | Interactive charts and visualizations |
| CSS Modules | Component-level styling |

## Architecture

AnalyticsAI separates application data from the databases users want to analyze.

- **Frontend:** Next.js and React provide the user interface.
- **AI layer:** Gemini generates SQL and analysis explanations.
- **Validation layer:** SQL validation restricts query execution.
- **Database layer:** PostgreSQL connections execute validated queries.
- **Authentication and storage:** Supabase manages authentication, saved connections metadata, and reports.
- **Database hosting:** Neon provides managed PostgreSQL infrastructure.

## Security

AnalyticsAI is designed with security in mind.

- Only read-only SQL queries are permitted through the analytics query execution flow.
- Generated SQL is validated before execution.
- Database credentials are encrypted before being stored.
- Authenticated users can access only their own saved connections and reports.
- Database query execution uses timeouts and result limits.
- Sensitive environment variables are kept outside the source repository.

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm
- A Supabase project
- A Neon PostgreSQL database or another accessible PostgreSQL database
- A Google Gemini API key

### Installation

Clone the repository:

```bash
git clone https://github.com/afsar3105/analyticsai.git
cd analyticsai
```

Install dependencies:

```bash
npm install
```

### Environment Variables

Create a `.env.local` file in the project root.

Configure the following variables:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=

GEMINI_API_KEY=

ANALYTICSAI_ENCRYPTION_KEY=

ANALYTICS_DEMO_DATABASE_URL=
ANALYTICS_TEST_DATABASE_URL=

DATABASE_URL=
DATABASE_URL_UNPOOLED=
```

Fill in the values using your own service credentials.

**Important:** Never commit `.env.local` or expose API keys, database credentials, service-role keys, or encryption keys publicly.

### Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
npm run build
```

## Project Structure

```text
analyticsai/
├── public/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── analyst/
│   │   ├── api/
│   │   ├── data-sources/
│   │   ├── reports/
│   │   ├── login/
│   │   └── signup/
│   ├── components/
│   ├── lib/
│   │   ├── ai/
│   │   ├── database/
│   │   ├── security/
│   │   └── supabase/
│   └── styles/
├── .env.local
├── next.config.ts
├── package.json
└── README.md
```

## Roadmap

- [x] Natural-language-to-SQL generation
- [x] PostgreSQL database integration
- [x] SQL query validation
- [x] Read-only query execution
- [x] AI-generated analysis explanations
- [x] Interactive charts and KPI analytics
- [x] User authentication
- [x] Saved database connections
- [x] Saved reports
- [ ] MySQL integration
- [ ] Microsoft SQL Server integration
- [ ] SQLite integration
- [ ] MongoDB integration
- [ ] Excel and CSV file uploads

## Project Status

AnalyticsAI is under active development. PostgreSQL analytics, AI-powered query generation, visualizations, authentication, and saved reports are implemented. Additional integrations are planned.

## License

A license has not yet been selected for this project.