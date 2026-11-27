# AI_USAGE.md

## AI Tools & Disclosure

### Tools Used

- **Antigravity AI coding assistant**: Used for initial workspace scaffolding, TypeScript type modelling, CSS token styling, test writing, and code audit/fixes.

### Areas Assisted

1. **Workspace & Component Scaffolding**: React component structure, TypeScript interfaces, and CSS layout tokens.
2. **Mock API & State Hooks**: Deterministic fixture adapter, React Query mutations/cache updates, and optimistic rollback logic.
3. **Verification & Tests**: Unit tests (`validation.test.ts`, `mockApi.test.ts`) and React Testing Library UI integration tests (`StudyPlanner.test.tsx`).
4. **Documentation**: `README.md`, `STATE_MATRIX.md`, `REPORT.md`, and `AI_USAGE.md`.

### Representative Prompts

**Prompt 1** (Initial implementation):
> "Read the assignment README and build the BIKI Study Planner workspace using React, TypeScript and Tailwind CSS with all the mandatory state matrix requirements, mock API with typed adapter, plan validation, and responsive layouts."

**Prompt 2** (Audit & fixes):
> "Check the built project against assignment.md and fix any bugs, missing state matrix behaviour, accessibility contrast issues, lint warnings, or missing integration tests."

### Outputs Independently Checked & Corrected

1. **UTC vs `Asia/Kolkata` Date Shift in Mock Scheduling (`Client/src/api/mockApi.ts`)**:
   - The initial code constructed `2026-12-07T00:00:00+05:30` and then called `.toISOString().split('T')[0]` after adding 1 day. Because `+05:30` midnight falls on the previous UTC day (`18:30Z`), the first study session was scheduled on `2026-12-07` (the demo date itself) instead of `2026-12-08`. Replaced with calendar-day arithmetic (`addCalendarDays` / `daysBetween` in `dateUtils.ts`) and added a test assertion verifying `sessions[0].date === '2026-12-08'`.
2. **`adjustWhenBehind` Overlap & No-Op Bug (`Client/src/api/mockApi.ts`)**:
   - The initial post-processing loop added `+15m` to later sessions, which either did nothing when daily minutes were already saturated (`60m`, `120m`) or shifted `endTime` into the next session's `startTime` causing overlaps. Replaced with sequential slot allocation (`buildDaySessions`) that reserves a 15m catch-up buffer on early days and preserves non-overlapping timestamps across both even and odd capacities.
3. **In-Flight Input Change Cancellation (`Client/src/hooks/useStudyPlanner.ts`)**:
   - `StudyPlanner.tsx` initially had an empty `useEffect` comment for in-flight cancellation, and an effect in `useGeneratePlan` cleared error state when `inFlightPayloadKey` returned to `null`. Replaced with `AbortController` + sequence gating inside an event-driven `notifyInputChange` handler, verified by `StudyPlanner.test.tsx`.
4. **WCAG AA Contrast on Coral Error Text (`Client/src/styles/global.css`)**:
   - Small `12px` error labels initially used raw `#FF7661` (~2.62:1 on white), violating contrast guidance in `assignment.md`. Restricted `#FF7661` to borders/accents and introduced `--biki-coral-text: #B82B19` (~6.0:1 on white).

### Starter Code, Dependencies & Licences

- **Starter**: Vite React + TypeScript template
- **Runtime Dependencies**: `react` (MIT), `react-dom` (MIT), `@tanstack/react-query` (MIT), `tailwindcss` / `@tailwindcss/vite` (MIT), `uuid` (MIT), `msw` (MIT)
- **Dev Dependencies**: `vite` (MIT), `typescript` (Apache-2.0), `oxlint` (MIT), `vitest` (MIT), `@testing-library/react` / `@testing-library/dom` / `@testing-library/jest-dom` / `@testing-library/user-event` (MIT), `jsdom` (MIT)
- **Fonts**: `Inter` (SIL Open Font License, loaded via Google Fonts with Arial / system fallbacks)
- **Assets**: Synthetic data and system Unicode icons only; no AIRMAN private code, credentials, or student data was uploaded or used.
