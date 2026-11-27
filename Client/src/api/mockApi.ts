// ============================================================
// Mock API Adapter – Deterministic fixtures & injectable failures
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import type {
  GeneratePlanRequest,
  GeneratePlanResponse,
  GetPlanResponse,
  PlanInput,
  ScenarioName,
  SetSessionCompletionRequest,
  SetSessionCompletionResponse,
  StudyPlan,
  StudySession,
  Subject,
} from '../types';
import { addCalendarDays, daysBetween } from '../utils/dateUtils';
import { DEMO_DATE, normalizePlanInput } from '../utils/validation';

// ---- Scenario state ----
let currentScenario: ScenarioName = 'success';
let completionScenario: ScenarioName = 'success';

export function setScenario(scenario: ScenarioName) {
  currentScenario = scenario;
}
export function getScenario(): ScenarioName {
  return currentScenario;
}
export function setCompletionScenario(scenario: ScenarioName) {
  completionScenario = scenario;
}
export function getCompletionScenario(): ScenarioName {
  return completionScenario;
}

// ---- Operation deduplication ----
const operationCache = new Map<string, { payload: string; result: unknown }>();
const lostOperationsSeen = new Set<string>();

function checkOperationIdempotency(operationId: string, payload: string): unknown | null {
  const cached = operationCache.get(operationId);
  if (!cached) return null;
  if (cached.payload !== payload) {
    throw new ConflictError('Operation ID reused with different payload.');
  }
  return cached.result;
}

function cacheOperation(operationId: string, payload: string, result: unknown) {
  operationCache.set(operationId, { payload, result });
}

// ---- Error classes ----
export class ApiError extends Error {
  status: number;
  retryAfter?: number;

  constructor(message: string, status: number, retryAfter?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export class ConflictError extends ApiError {
  constructor(message: string) {
    super(message, 409);
    this.name = 'ConflictError';
  }
}

export class AbortError extends Error {
  constructor(message = 'Request aborted') {
    super(message);
    this.name = 'AbortError';
  }
}

// ---- Mock plan storage ----
const STORAGE_PLAN_KEY = 'biki_study_plan';
let storedPlan: StudyPlan | null = null;

export function getStoredPlan(): StudyPlan | null {
  if (!storedPlan) {
    const saved = localStorage.getItem(STORAGE_PLAN_KEY);
    if (saved) {
      try {
        storedPlan = JSON.parse(saved);
      } catch {
        // ignore corrupt data
      }
    }
  }
  return storedPlan;
}

function savePlan(plan: StudyPlan) {
  storedPlan = plan;
  localStorage.setItem(STORAGE_PLAN_KEY, JSON.stringify(plan));
}

// ---- Deterministic session generation ----
function buildDaySessions(
  planId: string,
  dateStr: string,
  subjects: Subject[],
  targetMinutes: number,
  maxAllowedSessions: number,
  subjectOffset: number,
  note?: string
): StudySession[] {
  const sessions: StudySession[] = [];
  // Maximum slots that can still give >=15m each
  const maxSlotsByTime = Math.max(1, Math.floor(targetMinutes / 15));
  const count = Math.min(subjects.length, maxAllowedSessions, maxSlotsByTime);

  // Distribute targetMinutes across `count` sessions in 15-min increments
  const baseBlocks = Math.floor(targetMinutes / 15 / count);
  let remainderBlocks = Math.floor(targetMinutes / 15) % count;

  let offsetMinutes = 0; // minutes from 09:00 IST

  for (let i = 0; i < count; i++) {
    const extraBlock = remainderBlocks > 0 ? 1 : 0;
    if (remainderBlocks > 0) remainderBlocks--;

    const duration = (baseBlocks + extraBlock) * 15;
    if (duration <= 0) continue;

    const startHour = 9 + Math.floor(offsetMinutes / 60);
    const startMinute = offsetMinutes % 60;
    const startIso = `${dateStr}T${String(startHour).padStart(2, '0')}:${String(startMinute).padStart(2, '0')}:00+05:30`;
    const startDate = new Date(startIso);
    const endDate = new Date(startDate.getTime() + duration * 60 * 1000);

    sessions.push({
      id: `sess-${dateStr}-${i + 1}-${uuidv4().slice(0, 6)}`,
      planId,
      subject: subjects[(subjectOffset + i) % subjects.length],
      date: dateStr,
      startTime: startDate.toISOString(),
      endTime: endDate.toISOString(),
      durationMinutes: duration,
      completed: false,
      version: 1,
      note,
    });

    offsetMinutes += duration;
  }

  return sessions;
}

/**
 * Generate up to 7 study days and 12 synthetic sessions starting the day after DEMO_DATE.
 *
 * Behaviour of `adjustWhenBehind`:
 * - false (Fixed schedule): allocates full dailyMinutes consistently across study days.
 * - true  (Adaptive catch-up): reserves a 15-min daily buffer on early days
 *         (or 15m catch-up flex when dailyMinutes >= 45; or 15m flex on single-day 30m)
 *         and back-loads full daily capacity + catch-up review focus onto later days,
 *         strictly keeping sequential non-overlapping timestamps and daily totals <= dailyMinutes.
 */
function generateSessions(input: PlanInput): {
  planId: string;
  sessions: StudySession[];
  scheduleSummary: string;
} {
  const planId = uuidv4();
  const sessions: StudySession[] = [];
  const rawDays = daysBetween(DEMO_DATE, input.examDate);
  const totalDays = Math.min(7, Math.max(0, rawDays));

  if (totalDays <= 0) {
    return { planId, sessions: [], scheduleSummary: 'No available study days before exam date.' };
  }

  const maxSessions = 12;
  const maxPerDay = Math.max(1, Math.ceil(maxSessions / totalDays));

  for (let day = 0; day < totalDays && sessions.length < maxSessions; day++) {
    const dateStr = addCalendarDays(DEMO_DATE, day + 1); // Start 8 Dec 2026
    const remainingSlots = maxSessions - sessions.length;
    const daySlotCap = Math.min(maxPerDay, remainingSlots);

    let dayTargetMinutes = input.dailyMinutes;
    let note: string | undefined;

    if (input.adjustWhenBehind) {
      const isEarlyDay = totalDays === 1 ? true : day < Math.ceil(totalDays / 2);
      if (isEarlyDay) {
        dayTargetMinutes = Math.max(15, input.dailyMinutes - 15);
        note = '15m catch-up buffer reserved';
      } else {
        dayTargetMinutes = input.dailyMinutes;
        note = 'Catch-up review enabled (+15m vs early days)';
      }
    }

    const daySessions = buildDaySessions(
      planId,
      dateStr,
      input.subjects,
      dayTargetMinutes,
      daySlotCap,
      day,
      note
    );

    sessions.push(...daySessions);
  }

  const scheduleSummary = input.adjustWhenBehind
    ? 'Adaptive catch-up mode: 15m daily buffer reserved early; later sessions expand to full capacity.'
    : 'Fixed schedule mode: uniform daily allocation across study days.';

  return { planId, sessions, scheduleSummary };
}

// ---- Abort-aware delay helper ----
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new AbortError());
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new AbortError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

// ---- API Methods ----

export async function generatePlan(
  request: GeneratePlanRequest
): Promise<GeneratePlanResponse> {
  const payloadStr = JSON.stringify(normalizePlanInput(request.input));

  // Idempotent replay / conflict detection
  const cached = checkOperationIdempotency(request.operationId, payloadStr);
  if (cached) {
    await delay(150, request.signal);
    return cached as GeneratePlanResponse;
  }

  const scenario = currentScenario;

  switch (scenario) {
    case 'slow-response':
      await delay(2500, request.signal);
      break;
    case 'network-error':
      await delay(400, request.signal);
      throw new ApiError(
        'Offline / network error: Unable to reach the planner service. Check your connection and retry.',
        0
      );
    case 'timeout':
      await delay(2500, request.signal);
      throw new ApiError(
        'Request timed out (408). The planner service took too long to respond. Please retry.',
        408
      );
    case 'server-503':
      await delay(500, request.signal);
      throw new ApiError(
        'Service temporarily unavailable (503). Please try again in a moment.',
        503
      );
    case 'rate-limited-429':
      await delay(250, request.signal);
      throw new ApiError(
        'Rate limit reached (429). Too many requests — please wait for the Retry-After cooldown.',
        429,
        5
      );
    case 'conflict':
      await delay(350, request.signal);
      throw new ConflictError(
        'Operation conflict (409): Request payload conflicted with an existing operation ID. Click Retry to issue a fresh operation.'
      );
    case 'lost-response': {
      await delay(500, request.signal);
      const { planId, sessions, scheduleSummary } = generateSessions(request.input);
      const reconciledPlan: StudyPlan = {
        id: planId,
        operationId: request.operationId,
        input: normalizePlanInput(request.input),
        sessions,
        createdAt: new Date().toISOString(),
        totalPlannedMinutes: sessions.reduce((sum, s) => sum + s.durationMinutes, 0),
        scheduleSummary,
      };
      const result = { plan: reconciledPlan };
      savePlan(reconciledPlan);
      cacheOperation(request.operationId, payloadStr, result);
      if (!lostOperationsSeen.has(request.operationId)) {
        lostOperationsSeen.add(request.operationId);
        throw new ApiError(
          'Connection dropped before the response arrived. Click Retry to safely reconcile your plan without creating duplicates.',
          0
        );
      }
      return result;
    }
    case 'empty-plan': {
      await delay(500, request.signal);
      const emptyPlan: StudyPlan = {
        id: uuidv4(),
        operationId: request.operationId,
        input: normalizePlanInput(request.input),
        sessions: [],
        createdAt: new Date().toISOString(),
        totalPlannedMinutes: 0,
        scheduleSummary: 'No study sessions were returned for this window.',
      };
      const result = { plan: emptyPlan };
      savePlan(emptyPlan);
      cacheOperation(request.operationId, payloadStr, result);
      return result;
    }
    case 'malformed-response':
      await delay(400, request.signal);
      return {
        plan: {
          id: '',
          operationId: request.operationId,
          input: request.input,
          sessions: [
            {
              id: 'dup-1',
              planId: '',
              subject: 'Mathematics',
              date: '2026-12-08',
              startTime: 'invalid-timestamp',
              endTime: 'also-invalid',
              durationMinutes: -30,
              completed: false,
              version: 1,
            },
            {
              id: 'dup-1',
              planId: '',
              subject: 'Science',
              date: '2026-12-08',
              startTime: '2026-12-08T09:00:00+05:30',
              endTime: '2026-12-08T10:00:00+05:30',
              durationMinutes: 60,
              completed: false,
              version: 1,
            },
          ],
          createdAt: new Date().toISOString(),
          totalPlannedMinutes: 60,
        },
      };
    case 'over-capacity': {
      await delay(400, request.signal);
      const overPlan: StudyPlan = {
        id: uuidv4(),
        operationId: request.operationId,
        input: request.input,
        sessions: [
          {
            id: uuidv4(),
            planId: 'over-plan',
            subject: request.input.subjects[0] || 'Mathematics',
            date: '2026-12-08',
            startTime: '2026-12-08T09:00:00+05:30',
            endTime: '2026-12-08T14:00:00+05:30',
            durationMinutes: 300,
            completed: false,
            version: 1,
          },
        ],
        createdAt: new Date().toISOString(),
        totalPlannedMinutes: 300,
      };
      return { plan: overPlan };
    }
    default:
      await delay(450, request.signal);
      break;
  }

  const { planId, sessions, scheduleSummary } = generateSessions(request.input);
  const plan: StudyPlan = {
    id: planId,
    operationId: request.operationId,
    input: normalizePlanInput(request.input),
    sessions,
    createdAt: new Date().toISOString(),
    totalPlannedMinutes: sessions.reduce((sum, s) => sum + s.durationMinutes, 0),
    scheduleSummary,
  };

  const result = { plan };
  savePlan(plan);
  cacheOperation(request.operationId, payloadStr, result);
  return result;
}

export async function getPlan(planId: string): Promise<GetPlanResponse> {
  await delay(200);
  const plan = getStoredPlan();
  if (!plan || plan.id !== planId) {
    throw new ApiError('Plan not found.', 404);
  }
  return { plan };
}

export async function setSessionCompletion(
  request: SetSessionCompletionRequest
): Promise<SetSessionCompletionResponse> {
  const payloadStr = JSON.stringify({
    sessionId: request.sessionId,
    completed: request.completed,
    expectedVersion: request.expectedVersion,
  });

  const cached = checkOperationIdempotency(request.operationId, payloadStr);
  if (cached) return cached as SetSessionCompletionResponse;

  const scenario = completionScenario;

  if (scenario === 'completion-fail') {
    await delay(300);
    throw new ApiError('Failed to save session completion. Prior confirmed state has been restored.', 500);
  }

  if (scenario === 'network-error') {
    await delay(300);
    throw new ApiError('Network error while saving completion. Prior confirmed state restored.', 0);
  }

  if (scenario === 'rate-limited-429') {
    await delay(250);
    throw new ApiError('Too many completion updates (429). Please wait before retrying.', 429, 5);
  }

  await delay(250);

  const plan = getStoredPlan();
  if (!plan) {
    throw new ApiError('No plan found.', 404);
  }

  const session = plan.sessions.find((s) => s.id === request.sessionId);
  if (!session) {
    throw new ApiError('Session not found.', 404);
  }

  if (session.version !== request.expectedVersion) {
    throw new ApiError('Version conflict. Session was modified elsewhere.', 409);
  }

  session.completed = request.completed;
  session.version += 1;
  savePlan(plan);

  const result = { session: { ...session } };
  cacheOperation(request.operationId, payloadStr, result);
  return result;
}

/** Clear all mock state (for testing / reset) */
export function resetMockState() {
  storedPlan = null;
  operationCache.clear();
  lostOperationsSeen.clear();
  localStorage.removeItem(STORAGE_PLAN_KEY);
}
