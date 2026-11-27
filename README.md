# BIKI Study Planner

Frontend engineering assessment workspace built with **React, TypeScript, Vite, Tailwind CSS, and TanStack React Query** under `Client/`.

## Setup & Verification Commands

```bash
cd Client
npm install
npm run dev          # Start local dev server
npm run lint         # Run Oxlint (0 errors, 0 warnings)
npx tsc -b --noEmit  # Run TypeScript check
npx vitest run       # Run focused unit & UI integration tests
npm run build        # Typecheck + production bundle
```

## Documentation

- [Client/README.md](Client/README.md) — Architecture, directory layout, demo date, and dev-only scenario selector guide
- [STATE_MATRIX.md](STATE_MATRIX.md) — Mandatory state matrix mapping every condition to UI behaviour, recovery, and test coverage
- [REPORT.md](REPORT.md) — Design rationale, three annotated reference-to-implementation comparisons, key decisions, effort, and known gaps
- [AI_USAGE.md](AI_USAGE.md) — AI tools disclosure, prompts, verified/corrected outputs, and licences
