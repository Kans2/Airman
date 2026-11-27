// ============================================================
// Form Validation & Runtime Response Validation Utilities
// ============================================================

import type {
  PlanInput,
  ProgressSummary,
  StudyPlan,
  StudySession,
  ValidationErrors,
} from '../types';
import { daysBetween, getIstDateKey } from './dateUtils';

/** Injectable demo date – 7 December 2026 as per assignment */
export const DEMO_DATE = '2026-12-07';

/** Validate plan generation form inputs */
export function validatePlanInput(
  input: Partial<PlanInput>,
  demoDate: string = DEMO_DATE
): ValidationErrors {
  const errors: ValidationErrors = {};

  // Exam date validation
  if (!input.examDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.examDate)) {
    errors.examDate = 'Exam date is required. Select a date after 7 Dec 2026.';
  } else {
    const parsed = new Date(input.examDate + 'T00:00:00+05:30');
    if (Number.isNaN(parsed.getTime()) || daysBetween(demoDate, input.examDate) <= 0) {
      errors.examDate =
        'Exam date must be after today (7 Dec 2026). Please choose 8 Dec 2026 or later.';
    }
  }

  // Daily minutes validation
  if (input.dailyMinutes === undefined || input.dailyMinutes === null || Number.isNaN(input.dailyMinutes)) {
    errors.dailyMinutes = 'Daily study time is required. Choose between 30 and 240 minutes.';
  } else if (input.dailyMinutes < 30 || input.dailyMinutes > 240) {
    errors.dailyMinutes = 'Daily study time must be between 30 and 240 minutes.';
  } else if (input.dailyMinutes % 15 !== 0) {
    errors.dailyMinutes = 'Daily study time must be in 15-minute increments (e.g., 30, 45, 60…).';
  }

  // Subjects validation
  if (!input.subjects || input.subjects.length === 0) {
    errors.subjects =
      'At least one subject is required. Select from Mathematics, Science, English, or History.';
  }

  return errors;
}

/** Check if form inputs are fully valid */
export function isInputValid(input: Partial<PlanInput>, demoDate: string = DEMO_DATE): boolean {
  return Object.keys(validatePlanInput(input, demoDate)).length === 0;
}

/** Normalize PlanInput for reliable equality comparisons */
export function normalizePlanInput(input: PlanInput): PlanInput {
  return {
    examDate: input.examDate,
    dailyMinutes: input.dailyMinutes,
    subjects: [...input.subjects].sort(),
    adjustWhenBehind: Boolean(input.adjustWhenBehind),
  };
}

/** Validate a returned study plan for structural and feasibility correctness */
export function validatePlan(plan: StudyPlan, input: PlanInput): string | null {
  if (!plan || typeof plan !== 'object') {
    return 'Invalid plan response: expected a plan object.';
  }

  if (!plan.id || typeof plan.id !== 'string') {
    return 'Invalid plan: missing or invalid plan ID.';
  }

  if (!Array.isArray(plan.sessions)) {
    return 'Invalid plan: sessions must be an array.';
  }

  if (plan.sessions.length > 12) {
    return `Invalid plan: returned ${plan.sessions.length} sessions, exceeding the 12-session limit.`;
  }

  const sessionIds = new Set<string>();
  const studyDays = new Set<string>();

  for (const session of plan.sessions) {
    if (!session || typeof session !== 'object') {
      return 'Invalid plan: malformed session entry.';
    }
    if (!session.id || typeof session.id !== 'string') {
      return 'Invalid plan: session missing a valid ID.';
    }
    if (sessionIds.has(session.id)) {
      return `Invalid plan: duplicate session ID "${session.id}".`;
    }
    sessionIds.add(session.id);

    if (!session.startTime || !session.endTime || !session.date) {
      return `Invalid plan: session "${session.id}" has missing date or timestamps.`;
    }

    const start = new Date(session.startTime);
    const end = new Date(session.endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return `Invalid plan: session "${session.id}" has invalid timestamps.`;
    }

    if (end <= start) {
      return `Invalid plan: session "${session.id}" ends before or at start time.`;
    }

    if (typeof session.durationMinutes !== 'number' || session.durationMinutes <= 0) {
      return `Invalid plan: session "${session.id}" has invalid duration.`;
    }

    const expectedMinutes = Math.round((end.getTime() - start.getTime()) / 60000);
    if (expectedMinutes !== session.durationMinutes) {
      return `Invalid plan: session "${session.id}" duration (${session.durationMinutes}m) does not match timestamps (${expectedMinutes}m).`;
    }

    if (getIstDateKey(session.startTime) !== session.date) {
      return `Invalid plan: session "${session.id}" date does not match its Asia/Kolkata start timestamp.`;
    }

    studyDays.add(session.date);
  }

  if (studyDays.size > 7) {
    return `Invalid plan: spans ${studyDays.size} study days, exceeding the 7-day limit.`;
  }

  // Check for overlapping sessions
  const sortedSessions = [...plan.sessions].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );
  for (let i = 0; i < sortedSessions.length - 1; i++) {
    const current = sortedSessions[i];
    const next = sortedSessions[i + 1];
    if (new Date(current.endTime).getTime() > new Date(next.startTime).getTime()) {
      return `Invalid plan: sessions "${current.id}" and "${next.id}" overlap.`;
    }
  }

  // Check daily capacity
  const dailyMinutesMap = new Map<string, number>();
  for (const session of plan.sessions) {
    const current = dailyMinutesMap.get(session.date) || 0;
    dailyMinutesMap.set(session.date, current + session.durationMinutes);
  }
  for (const [date, total] of dailyMinutesMap) {
    if (total > input.dailyMinutes) {
      return `Invalid plan: daily total for ${date} is ${total} minutes, exceeding capacity of ${input.dailyMinutes} minutes.`;
    }
  }

  return null;
}

/** Runtime validation for session completion mutation responses */
export function validateSessionResponse(session: StudySession): string | null {
  if (!session || typeof session !== 'object') {
    return 'Invalid completion response: missing session object.';
  }
  if (!session.id || typeof session.completed !== 'boolean' || typeof session.version !== 'number') {
    return 'Invalid completion response: malformed session fields.';
  }
  return null;
}

/** Calculate progress summary from canonical session state */
export function calculateProgress(sessions: StudySession[]): ProgressSummary {
  const totalSessions = sessions.length;
  const completedSessions = sessions.filter((s) => s.completed).length;
  const plannedMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const completedMinutes = sessions
    .filter((s) => s.completed)
    .reduce((sum, s) => sum + s.durationMinutes, 0);
  const remainingMinutes = plannedMinutes - completedMinutes;

  return {
    totalSessions,
    completedSessions,
    plannedMinutes,
    completedMinutes,
    remainingMinutes,
  };
}
