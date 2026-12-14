# PR Risk Radar

**Live: https://pr-risk-radar-akshaj.vercel.app**

![pr-risk-radar running at https://pr-risk-radar-akshaj.vercel.app](docs/screenshot.png)

Score a GitHub pull request **before** you review it. Paste a diff or a public PR link and get a 0–100 risk score, the reasons behind it, and a reviewer checklist you can share as a link.

- **Explainable:** every point comes from a named signal (size, spread, sensitive paths, test gaps, debug leftovers, removed tests, possible secrets, lockfile churn).
- **Private:** the diff is analyzed in a Web Worker in your browser. Nothing is uploaded. The only network call is the optional public PR fetch.
- **No sign-up, no API keys.** GitHub's anonymous API is used for public PRs.
- **Shareable:** the diff is encoded in the URL fragment (`#d=…`). Fragments are never sent to a server.

## Features

- PR link fetch (`https://github.com/owner/repo/pull/123`) or paste / open a `.diff` file
- Radar-style score dial with four levels: low, moderate, elevated, high
- "Why this score" list with points and details
- Reviewer checklist generated from the signals that fired
- File table with language, status and additions / deletions
- Load a realistic sample PR to explore the report

## Architecture

```mermaid
flowchart LR
  UI[React UI<br/>InputPanel · ReportView · ScoreDial] --> AN[analyzer.ts]
  AN -->|postMessage| W[(analyze.worker)]
  W --> SC[score.ts<br/>pure rules]
  SC --> DF[diff.ts<br/>unified diff parser]
  UI --> GH[github.ts<br/>public PR fetch]
  UI --> SH[share.ts<br/>#d= fragment codec]
  GH -.->|api.github.com| GHAPI[(GitHub REST, anonymous)]
```

The scoring rules and diff parser are pure TypeScript with unit tests. The UI never touches the parser directly, and the worker falls back to an inline call where Web Workers are unavailable.

## Scoring

| Signal | Points | Rule |
| --- | --- | --- |
| Large change | up to 30 | log scale over changed lines (lockfiles excluded) |
| Wide spread | up to 15 | 2 points per file beyond 5 |
| Sensitive areas | up to 25 | auth, session, payment, billing, migrations, env, Dockerfile, CI workflows |
| No / thin tests | 15 / 8 | 40+ new code lines with no test lines, or under 10% test lines |
| Debug leftovers | up to 10 | `console.log`, `debugger`, `.only(`, `FIXME` in added lines |
| Tests removed or skipped | up to 15 | deleted test files, `.skip(` / `xit(` / `t.Skip` added |
| Possible hardcoded secret | up to 30 | `api_key = '…'`-style assignments, AWS key IDs, private key headers |
| Dependency lock changed | 5 | any lockfile in the diff |

Levels: **low** under 25, **moderate** under 50, **elevated** under 75, **high** from 75.

## Run locally

```bash
npm install
npm run dev        # open the printed URL
npm test           # Vitest + Testing Library
npm run build      # typecheck + production build
```

## Tech stack

React 19 · TypeScript (strict) · Vite · Web Workers · Vitest + jsdom · Testing Library · oxlint · GitHub Actions

## Limits

- Heuristics, not a verdict. A low score does not mean the PR is safe.
- Anonymous GitHub API calls are limited to 60 per hour per IP. Paste the diff when you hit the limit.
- Share links are capped at about 12,000 characters of diff.

Built by [Akshaj V Nair](https://akshajvnair.vercel.app)

[![GitHub: akx-vishnu](https://img.shields.io/badge/GitHub-akx--vishnu-181717?logo=github)](https://github.com/akx-vishnu)
