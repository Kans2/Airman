# AIRMAN AI

**AIRMAN Aeronautics Private Limited**
Incubated at IIT Madras Incubation Cell

GSTIN 33ABBCA5460D1Z6 | CIN U85499TN2024PTC174171

**BIKI · RECRUITMENT**

---

# Frontend Engineering Assessment

BIKI Study Planner workspace

Build **one BIKI Study Planner workspace** using **React, TypeScript and Tailwind CSS**. Design it in BIKI's website style and deliver working code. The assessment measures frontend implementation, visual fidelity and reliable handling of valid, invalid, successful and failed outcomes.

| Assessment window | Demo video | Maximum video size |
| --- | --- | --- |
| 48 elapsed hours | Under 3 minutes | 100 MB |

You have **48 elapsed hours** from the start time in your invitation. Use synthetic data; no AIRMAN production access or paid service is required.

---

## 01 Feature to build

- A learner selects an exam date, daily available minutes and subjects, generates a study plan, marks sessions complete or incomplete and recovers when an API call fails.
- Keep the feature in one workspace with a configuration area, plan area and compact progress summary.
- A responsive drawer/modal can handle secondary actions.

### Controls and behaviour

- Required controls: exam date; available time from 30 to 240 minutes/day in 15-minute increments; at least one subject from Mathematics, Science, English and History; a true/false switch labelled "Adjust future sessions when I fall behind"; Generate plan; Retry; and a completed/incomplete control on each session.
- The switch changes a visible mock response or scheduling outcome. It must not be decorative.

### Scope and mock services

- Use up to seven study days and twelve synthetic sessions. No backend, real AI model, authentication system or external calendar integration is required.
- Use an asynchronous mock API through MSW or an equivalent typed adapter. Include a development-only scenario selector so the reviewer can reproduce every specified state.

---

## 02 BIKI website reference

Use BIKI's public website and its teacher section as the visual reference. Continue its design language within a practical product workspace.

The reference inspected on 26 November 2026 uses **Inter** with an Arial/system fallback, warm cream surfaces, near-black text, blue actions, rounded white cards and restrained coloured accents. Reference tokens include:

| Token | Reference value | Use |
| --- | --- | --- |
| Cream | #FFFAF1 | Main warm surface |
| Off-white | #FBF7EE | Secondary surface |
| Ink | #171A1E | Primary text |
| Muted | #5F6874 | Supporting text |
| Border | #DFE2DC | Dividers and card edges |
| Blue | #075ABA | Primary action/accent |
| Yellow | #FFBE29 | Selective emphasis |
| Coral | #FF7661 | Selective emphasis; validate contrast |
| Teal | #19C6AE | Selective emphasis; validate contrast |
| Green | #127B63 | Success text/icon accent |

- Use colour semantically and check text/background contrast. A brand accent is not automatically suitable for small text.
- Use a consistent spacing scale, font hierarchy, icon sizing, border radius and aligned control heights.
- Record the reference URL/date and explain any deliberate adaptation. Do not replace the reference with a generic dashboard theme.
- Use your own synthetic content and assets you have permission to reuse.

---

## 03 Positive and negative rules

### Input validation

- Use an injectable demo date of **7 December 2026**; display `Asia/Kolkata` for session times. An exam date must be after the demo date.
- Empty subjects, a past/today exam date or an invalid daily duration make the form invalid. Validation must explain the field and the correction; it must not clear other input.

### Completion updates

- Generate is enabled only when all required inputs are valid and a request is not already running. Marking a session complete is reversible: `completed=true` increases completed minutes/count once; `completed=false` removes that contribution once.
- Failed updates restore the prior confirmed state or clearly show an unsynced state. Do not count a failed save as completed.

### Returned plan validation

- Validate the returned plan: stable IDs, valid timestamps/durations, no duplicate session IDs, no overlapping sessions and no daily total above the user's capacity.
- A malformed 200 response or an infeasible plan must produce an explicit error, preserving the previous confirmed plan.
- No real optimisation algorithm is required; deterministic fixtures are sufficient.

### Progress calculations

- Show planned minutes, completed minutes, remaining minutes and completed sessions. Calculate from the same canonical session state, not separate manually updated counters.
- Zero sessions, zero completed sessions and unavailable data must remain distinguishable.

---

## 04 Mandatory state matrix

Here "true/false" means the actual validity, selection, toggle or completion condition. A request succeeding is separate from its data being valid.

| State or condition | Required UI and behaviour |
| --- | --- |
| First visit / no plan | Helpful empty state and clear next action |
| Valid inputs = true | Generate becomes available; summary reflects selected inputs |
| Valid inputs = false | Inline field errors; Generate unavailable; clear correction guidance |
| Replanning toggle true / false | Visible explanation and an observable change in simulated behaviour |
| Generating / slow response | Loading state, prevent duplicate submit and preserve inputs |
| Generation succeeds with valid data | Display the plan, selected context and updated summary |
| Successful response contains no sessions | Explain the empty outcome; do not render a false success or fabricated plan |
| Session completed true / false | Reversible, consistent session and summary state |
| Completion save fails | Roll back or mark unsynced; keep prior confirmed totals truthful |
| Timeout, offline or 503 | Useful error, preserve current plan/input and offer bounded retry |
| 429 with Retry-After | Show retry timing, respect it and avoid rapid requests |
| Malformed or over-capacity plan | Reject it with clear recovery; retain last confirmed plan |
| Inputs change while a request is in flight | Late response cannot overwrite the new intent; cancel or ignore it |
| Duplicate click or retry after a lost response | One request intent and one plan; reuse operation ID or reconcile |
| Reload after editing | Restore input and last confirmed plan; label any unsynced changes |

- Use scenario fixtures for all rows. Stop retries after a documented bound. The scenario selector must not be mistaken for learner functionality.

---

## 05 Mock contract and implementation

### Mock API contract

- Implement `generatePlan(input, operationId)`, `getPlan(planId)` and `setSessionCompletion(sessionId, completed, expectedVersion, operationId)` behind an API adapter.
- Return promises with deterministic delays and injectable failures. Use typed input/response models and runtime response validation.
- Same operation ID and payload replay the same result; changed payload under that ID returns a conflict.
- You may use local storage to preserve mock-server state separately from unsynced form state.

### Component and state structure

- Separate reusable UI components, API handlers and state/validation logic. Use React Query or an equivalent approach for server state.
- Handle cleanup when the view unmounts and keep derived counts consistent. Do not insert unsanitised generated HTML.

### Required verification

- Provide a production build, typecheck, lint and focused tests. Tests must cover invalid form input, true/false completion totals, failed completion rollback, late generation response, invalid response payload and recovery from a generation failure.
- One end-to-end positive path and one failure/retry path are sufficient.

---

## 06 Visual and responsive requirements

### Responsive layouts

- Show desktop at **1440px**, tablet at **768px** and mobile at **390px**. Match BIKI's font, surface colours, action treatment and card language.
- Define reusable tokens and a consistent spacing scale. Keep label baselines, icon/text spacing, control heights and card edges aligned.
- Explain hierarchy choices for the learner's primary action.

### Accessibility

- Use semantic form elements, associated labels, visible keyboard focus, keyboard-operable completion/toggle controls and readable validation text.
- Dialogs need names, focus management and focus return. Do not rely on colour alone or shrink a desktop layout into unreadable mobile text.

### Design evidence

- Provide three annotated reference-to-implementation comparisons. A formal Figma file is optional for FE; the delivered code and working states are mandatory.

---

## 07 Evaluation

| Area | Points |
| --- | --- |
| React/TypeScript structure and reusable components | 20 |
| State handling, validation and correct summaries | 25 |
| API failures, concurrency of requests and recovery | 20 |
| BIKI theme fidelity, spacing and responsive polish | 20 |
| Accessibility and focused verification | 10 |
| Decisions, AI verification and live explanation | 5 |
| **Total** | **100** |

- Every state in the matrix needs demonstrable evidence. A successful screenshot alone is insufficient.
- Give core behaviour priority over optional features. The exercise is intentionally one feature so it remains manageable within 48 hours.

---

## 08 AI use and ownership

### AI disclosure

- AI coding, research and design tools are allowed and encouraged. You must understand and verify the result.
- Provide a short `AI_USAGE.md` describing tools, assisted areas, two representative prompts and one output you independently checked or corrected.
- Disclose starter code, components, fonts and asset licences. Do not upload AIRMAN private code, credentials or customer/student data to external services.

### Live explanation

- The live review will ask you to explain a state transition, reproduce one failure and make one small change.
- Code volume, animation and number of prompts are not scoring criteria.

---

## 09 Submission

### Source code and reports

- Provide the runnable source repository, final commit SHA, setup commands, responsive screenshots and the role-specific design material.
- Use a lockfile and a small `README.md`. Include a concise `STATE_MATRIX.md` with state/condition, expected UI, recovery action, test or screenshot evidence and actual result; and `REPORT.md` with key decisions, effort, known gaps and next improvements. `AI_USAGE.md` is required.
- A private repository is acceptable; the invitation will identify the reviewer account.

### Video and submission

- Submit **one demo video under 3 minutes and no larger than 100 MB**. Suggested allocation: 30 seconds for design, 60 seconds for the positive path, 60 seconds for negative/failure recovery and the remainder for responsive behaviour.
- Submit through the existing assessment submission form specified in the invitation. Do not post the assessment or video publicly unless you choose to share only your synthetic exercise.
- Hosting is optional; local execution must work.

---

**AIRMAN Aeronautics Private Limited**
IIT Madras Research Park, D Block, 3rd Floor, Taramani, Chennai 600113
www.theairman.org | hr@theairman.org
