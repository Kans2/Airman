# BIKI Study Planner

A React + TypeScript + Tailwind CSS study planner workspace built for the BIKI Frontend Engineering Assessment.

## Quick Start

```bash
cd Client
npm install
npm run dev          # Start local dev server
npm run lint         # Run Oxlint
npx tsc -b --noEmit  # Run TypeScript typecheck
npx vitest run       # Run unit & UI integration tests
npm run build        # Production build (tsc -b && vite build)
```

## Project Structure

```
Client/src/
├── api/
│   ├── adapter.ts               # Typed API adapter interface
│   └── mockApi.ts               # Deterministic mock API with scenario injection
├── components/
│   ├── EmptyState/              # First-visit welcome & onboarding steps
│   ├── ErrorBanner/             # Error feedback with Retry-After & bounded retry
│   ├── PlanActionsDialog/       # Accessible modal for plan details & reset
│   ├── PlanConfigForm/          # Configuration form, validation & live summary
│   ├── PlanView/                # Study plan grouped by Asia/Kolkata days
│   ├── ProgressSummary/         # Canonical progress stats & progress bar
│   ├── ScenarioSelector/        # Dev-only scenario simulator (non-learner UI)
│   ├── SessionCard/             # Session card with reversible completion toggle
│   └── StudyPlanner/            # Main single-workspace layout
├── context/
│   ├── scenarioContextDef.ts    # React Context definition
│   ├── ScenarioContext.tsx      # Scenario provider component
│   └── useScenario.ts           # Scenario hook
├── hooks/
│   └── useStudyPlanner.ts       # React Query, cancellation, retry & persistence hooks
├── styles/
│   └── global.css               # BIKI design tokens, typography & responsive grid
├── tests/
│   ├── setup.ts                 # Vitest DOM setup
│   ├── validation.test.ts       # Input, progress & plan validation tests
│   ├── mockApi.test.ts          # Mock API contract, idempotency & toggle tests
│   └── StudyPlanner.test.tsx    # UI integration & E2E flow tests
├── types/
│   └── index.ts                 # Core domain types & scenario definitions
├── utils/
│   ├── dateUtils.ts             # Asia/Kolkata calendar date & duration formatters
│   └── validation.ts            # Form & runtime plan response validation
├── App.tsx                      # Root QueryClient + ScenarioProvider wrapper
└── main.tsx                     # Application entry point
```

## Demo Date & Timezone

- Injectable demo date: **7 December 2026** (`DEMO_DATE = '2026-12-07'`).
- Session dates and times are scheduled from **8 December 2026** onward and rendered in **`Asia/Kolkata` (`IST`)**.

## Dev-Only Scenario Simulator

The dark bar labelled **DEV ONLY — Reviewer Scenario Simulator** lets reviewers trigger every state in `STATE_MATRIX.md` (slow response, empty plan, malformed 200, over-capacity plan, offline/503/408/429, lost response, operation conflict, and completion failure). It is visually isolated and marked as reviewer tooling, not learner functionality.
