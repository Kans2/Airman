// ============================================================
// BIKI Study Planner – Core Type Definitions
// ============================================================

/** Subjects offered in the planner */
export type Subject = 'Mathematics' | 'Science' | 'English' | 'History';

export const ALL_SUBJECTS: Subject[] = ['Mathematics', 'Science', 'English', 'History'];

/** Form inputs for plan generation */
export interface PlanInput {
  examDate: string; // ISO date string YYYY-MM-DD
  dailyMinutes: number; // 30–240 in 15-min steps
  subjects: Subject[];
  adjustWhenBehind: boolean;
}

/** A single study session */
export interface StudySession {
  id: string;
  planId: string;
  subject: Subject;
  date: string; // ISO date string YYYY-MM-DD (Asia/Kolkata calendar date)
  startTime: string; // ISO datetime string
  endTime: string; // ISO datetime string
  durationMinutes: number;
  completed: boolean;
  version: number; // optimistic concurrency control
  note?: string;
}

/** A generated study plan */
export interface StudyPlan {
  id: string;
  operationId: string;
  input: PlanInput;
  sessions: StudySession[];
  createdAt: string; // ISO datetime
  totalPlannedMinutes: number;
  scheduleSummary?: string;
}

/** Progress summary derived from canonical sessions */
export interface ProgressSummary {
  totalSessions: number;
  completedSessions: number;
  plannedMinutes: number;
  completedMinutes: number;
  remainingMinutes: number;
}

/** API adapter request/response types */
export interface GeneratePlanRequest {
  input: PlanInput;
  operationId: string;
  signal?: AbortSignal;
}

export interface GeneratePlanResponse {
  plan: StudyPlan;
}

export interface GetPlanResponse {
  plan: StudyPlan;
}

export interface SetSessionCompletionRequest {
  sessionId: string;
  completed: boolean;
  expectedVersion: number;
  operationId: string;
}

export interface SetSessionCompletionResponse {
  session: StudySession;
}

/** Validation errors keyed by field name */
export type ValidationErrors = Partial<Record<'examDate' | 'dailyMinutes' | 'subjects', string>>;

/** Scenario names for the dev scenario selector */
export type ScenarioName =
  | 'success'
  | 'slow-response'
  | 'empty-plan'
  | 'malformed-response'
  | 'over-capacity'
  | 'network-error'
  | 'timeout'
  | 'server-503'
  | 'rate-limited-429'
  | 'lost-response'
  | 'completion-fail'
  | 'conflict';

export interface Scenario {
  name: ScenarioName;
  label: string;
  description: string;
}

export const SCENARIOS: Scenario[] = [
  { name: 'success', label: 'Success', description: 'Plan generates successfully with valid data' },
  { name: 'slow-response', label: 'Slow Response (2.5s)', description: 'Plan generates after a 2.5-second delay' },
  { name: 'empty-plan', label: 'Empty Plan (0 sessions)', description: '200 response succeeds but contains zero sessions' },
  { name: 'malformed-response', label: 'Malformed 200 Response', description: '200 response with invalid timestamps and duplicate IDs' },
  { name: 'over-capacity', label: 'Over-Capacity Plan', description: '200 response whose daily total exceeds user capacity' },
  { name: 'network-error', label: 'Offline / Network Error', description: 'Simulates offline connection failure' },
  { name: 'timeout', label: 'Timeout (408)', description: 'Request times out after delay' },
  { name: 'server-503', label: 'Server 503', description: 'Service unavailable error' },
  { name: 'rate-limited-429', label: 'Rate Limited (429)', description: 'Too many requests with Retry-After countdown' },
  { name: 'lost-response', label: 'Lost Response (Idempotent Retry)', description: 'Server saves plan then drops response; Retry reconciles via operationId' },
  { name: 'conflict', label: 'Operation Conflict (409)', description: 'Operation ID conflict error on duplicate/changed payload' },
];
