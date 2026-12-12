# TRACEON
### Smart Incident Log Analyzer & Investigation System

<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=24&duration=3000&pause=1000&color=B7F34D&center=true&vCenter=true&width=800&lines=Turn+Raw+Logs+Into+Actionable+Insights;Detect+Patterns.+Investigate+Incidents.;Understand+Your+Logs.+Find+The+Root+Cause." alt="TRACEON animated title" />
</p>

<p align="center">
  An AI-assisted log investigation platform that transforms large, repetitive application logs into structured insights, potential root causes, and actionable debugging recommendations.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Project-TRACEON-B7F34D?style=for-the-badge" />
  <img src="https://img.shields.io/badge/AI-Google%20Gemini-blueviolet?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Frontend-React-61DAFB?style=for-the-badge" />
</p>

---

## Overview

Modern applications generate large volumes of logs containing information about system activity, warnings, exceptions, and failures.

When an incident occurs, developers and DevOps engineers often need to examine thousands of log entries manually to understand what went wrong.

**TRACEON** aims to simplify this process through automated log preprocessing and AI-assisted investigation.

Instead of sending repetitive raw logs directly to an AI model, TRACEON extracts important information, groups similar error patterns, consolidates duplicate entries, and generates a condensed structured summary.

Google Gemini analyzes this summary to generate an incident overview, potential root-cause hypotheses, supporting evidence, and debugging recommendations.

## The Problem

- Large log files are difficult to investigate manually.
- Repeated errors make important information harder to identify.
- Finding the underlying cause of an incident can be time-consuming.
- Sending unnecessary log content to AI models increases input token consumption.
- Developers need actionable debugging information rather than thousands of raw log lines.

## Our Approach

TRACEON follows a structured investigation pipeline:

1. **Ingest** – Upload a log file or paste raw log content.
2. **Parse** – Extract timestamps, severity levels, services, and error messages.
3. **Preprocess** – Normalize similar entries and consolidate repetitive patterns.
4. **Analyze** – Generate occurrence statistics and a condensed log summary.
5. **Investigate** – Send the structured summary to Google Gemini.
6. **Visualize** – Display incident timelines, root-cause hypotheses, evidence, and recommendations.

## Key Features

### Log Ingestion
- Upload application and server log files.
- Paste raw log content for analysis.
- Work with predefined sample scenarios.

### Intelligent Preprocessing
- Extract timestamps and severity levels.
- Identify services and error messages.
- Normalize similar log patterns.
- Group recurring errors.
- Consolidate duplicate entries while preserving occurrence counts.
- Identify first and last occurrences.

### Token Reduction Analysis
- Compare original and condensed log sizes.
- Estimate input token reduction.
- Identify repetitive information removed during preprocessing.
- Prepare structured summaries for AI analysis.

### AI-Powered Investigation
- Generate incident summaries.
- Build chronological incident timelines.
- Identify ranked root-cause hypotheses.
- Present supporting log evidence.
- Suggest debugging and verification steps.

### Incident Analytics
- Visualize error distributions.
- Identify frequently occurring patterns.
- Explore incident severity and trends.
- Understand the sequence of system failures.

## System Architecture

```mermaid
flowchart TD
    A[User] --> B[React + TypeScript Frontend]
    B --> C[FastAPI Backend]
    C --> D[Log Preprocessing Engine]
    D --> E[Parsing and Normalization]
    E --> F[Grouping and Deduplication]
    F --> G[Condensed JSON Summary]
    G --> H[Google Gemini API]
    H --> I[Incident Analysis]
    I --> J[TRACEON Dashboard]
    J --> K[Timeline, Evidence and Recommendations]
```

## Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React | Interactive user interface |
| Language | TypeScript | Type-safe frontend development |
| Styling | Tailwind CSS | Responsive UI design |
| Backend | Python | Log processing and application logic |
| API Framework | FastAPI | Backend API development |
| AI Integration | Google Gemini API | AI-assisted incident investigation |
| Data Exchange | JSON | Structured data communication |
| Visualization | Recharts | Charts and analytics |
| Version Control | Git and GitHub | Source code management |

## Evaluation Metrics

TRACEON can be evaluated using the following metrics:

| Metric | Description |
|---|---|
| Log Processing | Number of log entries processed |
| Pattern Detection | Number of unique error patterns identified |
| Deduplication | Number of repetitive entries consolidated |
| Token Reduction | Estimated reduction in AI input tokens |
| Root-Cause Identification | Agreement with known test scenario causes |
| Evidence Quality | Relevance of supporting log entries |
| Processing Time | Time required for preprocessing and analysis |

**Token Reduction Formula**

\[
\text{Reduction (\%)} =
\frac{T_o-T_p}{T_o}\times100
\]

Where:

- \(T_o\) = Estimated original token count
- \(T_p\) = Estimated processed token count

## Sample Investigation Scenario

**Scenario: Database Connection Pool Exhaustion**

Example input logs:

```text
2026-12-12 10:14:03 ERROR database Connection pool exhausted
2026-12-12 10:14:05 ERROR database Connection acquisition timeout
2026-12-12 10:14:08 WARN payment Retrying database operation
2026-12-12 10:14:10 ERROR payment Payment request timed out
2026-12-12 10:14:12 ERROR checkout 503 response
```

**Expected investigation outcome:**

- Primary hypothesis: Database connection pool exhaustion.
- Related symptoms: Payment timeouts and checkout failures.
- Supporting evidence: Repeated database connection errors.
- Suggested investigation: Inspect connection pool limits, connection usage, and database response times.

This is a synthetic example for testing, not a claim about a real production incident.

## Getting Started

### Prerequisites

- Python 3.10 or later
- Node.js and npm
- Google Gemini API key
- Git

### Clone the Repository

```bash
git clone https://github.com/uttham-g018/TRACEON.git

cd TRACEON
```

### Environment Configuration

Create a backend environment file and configure your Gemini API key:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Never commit API keys or `.env` files to GitHub.

### Running the Application

Install the frontend and backend dependencies using the respective dependency files in the project.

Start the FastAPI backend and React development server using the commands specified in their respective project configurations.

> Refer to the actual frontend and backend folders and dependency files for the exact startup commands.

## Future Enhancements

- Real-time log monitoring.
- Advanced anomaly detection.
- Support for additional log formats.
- Historical incident tracking and comparison.
- Integration with monitoring and alerting platforms.
- Enhanced incident reporting.

## Project Repository

**GitHub:** https://github.com/uttham-g018/TRACEON

## Project Objective

TRACEON aims to bridge the gap between raw system logs and actionable engineering insights by combining intelligent preprocessing with AI-assisted incident investigation.

<p align="center">
  <img src="https://img.shields.io/badge/BUILT%20FOR-ENGINEERING%20INTELLIGENCE-B7F34D?style=for-the-badge" />
</p>

<p align="center">
  <b>TRACEON — Understand Your Logs. Discover What Went Wrong.</b>
</p>
