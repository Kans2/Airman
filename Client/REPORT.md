# REPORT.md

## BIKI Study Planner – Key Decisions, Design Evidence & Assessment Report

---

### 1. Visual Reference & Hierarchy Choices

- **Reference inspected**: BIKI public website & teacher section ([https://mybiki.in](https://mybiki.in)), reference palette and typography documented 26 November 2026 in the assessment brief.
- **Tokens applied**: Warm cream primary canvas (`#FFFAF1`), off-white secondary inputs/stats (`#FBF7EE`), rounded white cards (`#FFFFFF`), ink text (`#171A1E`), muted grey (`#5F6874`), hairline borders (`#DFE2DC`), primary blue actions (`#075ABA`), success green (`#127B63`), amber highlight (`#FFBE29`), teal accent (`#19C6AE`), and coral accent (`#FF7661` for borders + `#B82B19` for WCAG AA small text).
- **Typography**: `Inter` loaded via Google Fonts with `Arial, system-ui, -apple-system, sans-serif` fallback.
- **Hierarchy for the learner's primary action**:
  1. On desktop (`1440px`), the sticky left configuration panel keeps the **Generate Study Plan** CTA (`44px` height, full-width `#075ABA` fill, high contrast white label) continuously visible next to the plan canvas.
  2. Before generation, an inline readiness bar summarizes the learner's selections directly above the CTA so validity and expected output stay obvious.
  3. Once a plan exists, secondary actions (**Plan Details** modal and **Clear Plan & Reset**) are demoted to an outline button and modal footer, preserving visual dominance for **Generate / Regenerate Study Plan** and **session completion checkboxes**.
  4. The dev-only **Reviewer Scenario Simulator** uses a dark surface (`#1A1D23`) and `DEV ONLY` badge so it is unmistakably distinct from BIKI's warm cream learner UI.

---

### 2. Three Annotated Reference-to-Implementation Comparisons

| Comparison | BIKI Public Reference (26 Nov 2026) | Study Planner Implementation | Deliberate Adaptation & Contrast Check |
|---|---|---|---|
| **1. Surface & Card Language** | Warm cream canvas (`#FFFAF1`), soft off-white containers (`#FBF7EE`), crisp `#FFFFFF` rounded cards with `1px solid #DFE2DC` dividers. | Applied `#FFFAF1` to `body`, `#FBF7EE` to form inputs and metric tiles, and `#FFFFFF` rounded cards (`10px`–`20px` radius) to header, config form, progress summary, and session cards. | Added subtle top accent stripes (`3px`) per subject using semantic palette colors rather than filling entire cards with loud colors, preserving calm scanability across 12 sessions. |
| **2. Action & Semantic Color Treatment** | Primary blue `#075ABA` for CTAs; `#127B63` green for positive progress; `#FF7661` coral and `#FFBE29` yellow as selective brand accents. | Kept `#075ABA` strictly for primary CTA (`Generate Study Plan`), active chips, and `Retry`; `#127B63` for progress bar and completed session cards; `#FFBE29` / `#FFF6E0` for unsynced badges. | **Contrast fix**: Raw `#FF7661` coral measures ~2.62:1 on `#FFFFFF` and <2.4:1 on `#FFF0ED`, failing WCAG AA 4.5:1 for `12px` error copy. Adapted coral usage to borders/decorative accents only, pairing small validation/failure text with `#B82B19` (~6.0:1 on white, ~5.4:1 on `#FFF0ED`). |
| **3. Teacher/Student Workspace Structure** | Marketing hero + structured multi-column feature cards with clear Inter heading hierarchy and generous `24px`–`32px` whitespace. | Adapted into a single two-region product workspace (`380px` sticky config rail + fluid plan area on `1440px`), collapsing to stacked single column at `<= 1024px` (`768px` tablet uses 2-col session cards; `<= 480px` / `390px` mobile uses 1-col cards). | Replaced marketing hero height with a compact header and moved secondary metadata + workspace reset into an accessible modal (`PlanActionsDialog`) with Escape handling and focus restoration. |

---

### 3. Architecture & Technical Decisions

1. **Typed Mock Adapter (`src/api/adapter.ts`, `src/api/mockApi.ts`)**: Implements `generatePlan`, `getPlan`, and `setSessionCompletion` with deterministic `Asia/Kolkata` scheduling relative to `2026-12-07`, operation ID idempotency (`ConflictError` on mismatched payload, replay on retry after lost response), and scenario injection.
2. **In-Flight Cancellation & Concurrency (`src/hooks/useStudyPlanner.ts`)**: Changing any form input while generation is in flight synchronously aborts the active `AbortController` and advances a sequence token so late responses can never overwrite the learner's updated intent.
3. **Bounded Retries & Rate-Limit Respect**: `Retry` on plan generation reuses the `operationId` for unchanged intents, respects `429 Retry-After` countdowns across both `Retry` and `Generate` buttons, and stops after `3` consecutive failed retries (`MAX_GENERATE_RETRIES = 3`).
4. **Canonical Progress & Runtime Plan Validation (`src/utils/validation.ts`)**: All progress metrics (`totalSessions`, `completedSessions`, `plannedMinutes`, `completedMinutes`, `remainingMinutes`) derive from the single `plan.sessions` array. Incoming plans are rejected if IDs duplicate, timestamps mismatch duration or `Asia/Kolkata` calendar day, sessions overlap, or daily minutes exceed `input.dailyMinutes`.
5. **Optimistic Completion with Immediate Rollback**: Marking completion updates optimistically and rolls back immediately if the API call fails, marking the item unsynced while keeping confirmed totals truthful.

---

### 4. Effort Breakdown

| Area | Approximate Effort |
|---|---|
| Architecture, TypeScript models & mock API adapter | 3 hours |
| Form validation, IST date utilities & plan validation | 2 hours |
| Hooks (React Query, cancellation, idempotency, bounded retry) | 3 hours |
| Components, accessible modal & BIKI responsive CSS | 4 hours |
| Unit & UI integration tests (`Vitest` + Testing Library) | 2.5 hours |
| Documentation, state matrix & verification | 1.5 hours |
| **Total** | **~16 hours** |

---

### 5. Known Gaps & Next Improvements

- **Known Gaps**:
  1. **Responsive screenshots & demo video**: Code and CSS breakpoints (`1440px`, `768px`, `390px`) are verified, while live visual screenshots and the `< 3 min / < 100 MB` demo video need to be captured locally in a live browser (`npm run dev` / `npm run preview`).
  2. **MSW network handler wrapping**: `msw` is installed, and the app currently calls the typed `apiAdapter` directly; wrapping `apiAdapter` inside MSW HTTP handlers is a clean next step if network-tab inspection is desired.
  3. **Manual focus-trap loop inside modal**: `PlanActionsDialog` moves focus in on open, closes on `Escape` / backdrop click, and returns focus to the trigger button; full Tab-cycling trap inside the modal would further strengthen keyboard navigation.
- **Next Improvements**:
  1. Add Playwright browser E2E suite capturing `1440px`, `768px`, and `390px` visual regression snapshots automatically.
  2. Host or serve `Inter` locally via `@fontsource/inter` so offline environments render Inter without relying on CDN or system installation.
