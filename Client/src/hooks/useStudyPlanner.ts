// ============================================================
// React Query hooks for Study Planner
// ============================================================

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { AbortError, apiAdapter, ApiError, ConflictError } from '../api/adapter';
import type { PlanInput, StudyPlan, StudySession } from '../types';
import {
  normalizePlanInput,
  validatePlan,
  validateSessionResponse,
} from '../utils/validation';

// ---- Local storage keys ----
export const PLAN_INPUT_KEY = 'biki_plan_input';
export const PLAN_STORAGE_KEY = 'biki_study_plan';
export const UNSYNCED_KEY = 'biki_unsynced_sessions';

export const MAX_GENERATE_RETRIES = 3;
export const MAX_COMPLETION_RETRIES = 3;

const DEFAULT_INPUT: PlanInput = {
  examDate: '',
  dailyMinutes: 60,
  subjects: [],
  adjustWhenBehind: false,
};

// ---- Persistence helpers ----
function loadSavedInput(): PlanInput {
  try {
    const saved = localStorage.getItem(PLAN_INPUT_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<PlanInput>;
      return {
        examDate: typeof parsed.examDate === 'string' ? parsed.examDate : '',
        dailyMinutes: typeof parsed.dailyMinutes === 'number' ? parsed.dailyMinutes : 60,
        subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
        adjustWhenBehind: Boolean(parsed.adjustWhenBehind),
      };
    }
  } catch {
    // ignore corrupt stored input
  }
  return DEFAULT_INPUT;
}

function saveInput(input: PlanInput) {
  localStorage.setItem(PLAN_INPUT_KEY, JSON.stringify(input));
}

export interface UnsyncedSession {
  sessionId: string;
  completed: boolean;
}

function loadUnsyncedSessions(): UnsyncedSession[] {
  try {
    const saved = localStorage.getItem(UNSYNCED_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function saveUnsyncedSessions(sessions: UnsyncedSession[]) {
  localStorage.setItem(UNSYNCED_KEY, JSON.stringify(sessions));
}

// ---- Plan input hook ----
export function usePlanInput(onAfterInputChange?: (nextInput: PlanInput) => void) {
  const [input, setInput] = useState<PlanInput>(loadSavedInput);
  const inputRef = useRef<PlanInput>(input);

  const updateInput = useCallback(
    (updates: Partial<PlanInput>) => {
      const next: PlanInput = { ...inputRef.current, ...updates };
      inputRef.current = next;
      saveInput(next);
      setInput(next);
      onAfterInputChange?.(next);
    },
    [onAfterInputChange]
  );

  const resetInput = useCallback(() => {
    localStorage.removeItem(PLAN_INPUT_KEY);
    inputRef.current = DEFAULT_INPUT;
    setInput(DEFAULT_INPUT);
  }, []);

  return {
    input,
    setExamDate: useCallback((v: string) => updateInput({ examDate: v }), [updateInput]),
    setDailyMinutes: useCallback((v: number) => updateInput({ dailyMinutes: v }), [updateInput]),
    setSubjects: useCallback(
      (v: PlanInput['subjects']) => updateInput({ subjects: v }),
      [updateInput]
    ),
    setAdjustWhenBehind: useCallback(
      (v: boolean) => updateInput({ adjustWhenBehind: v }),
      [updateInput]
    ),
    resetInput,
  };
}

// ---- Generate plan hook (cancellation, idempotency, bounded retry, 429) ----
export function useGeneratePlan(onPlanAccepted?: () => void) {
  const queryClient = useQueryClient();

  const requestSeqRef = useRef(0);
  const cancelledBeforeSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightPayloadKeyRef = useRef<string | null>(null);
  const intentRef = useRef<{ payloadKey: string; operationId: string } | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const retryCountdownRef = useRef<number>(0);

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [staleNotice, setStaleNotice] = useState<string | null>(null);
  const [retryCountdown, setRetryCountdown] = useState<number>(0);
  const [retryAttempts, setRetryAttempts] = useState<number>(0);

  // Cleanup timers and in-flight requests on unmount
  useEffect(() => {
    return () => {
      cancelledBeforeSeqRef.current = requestSeqRef.current;
      abortControllerRef.current?.abort();
      if (retryTimerRef.current !== null) {
        clearInterval(retryTimerRef.current);
      }
    };
  }, []);

  const notifyInputChange = useCallback((nextInput: PlanInput) => {
    const nextPayloadKey = JSON.stringify(normalizePlanInput(nextInput));

    if (inFlightPayloadKeyRef.current !== null && inFlightPayloadKeyRef.current !== nextPayloadKey) {
      cancelledBeforeSeqRef.current = requestSeqRef.current;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      inFlightPayloadKeyRef.current = null;
      intentRef.current = null;
      setIsGenerating(false);
      setError(null);
      setRetryAttempts(0);
      setStaleNotice(
        'Inputs changed while generating — the previous request was cancelled so a late response cannot overwrite your new selections.'
      );
      return;
    }

    if (inFlightPayloadKeyRef.current === null) {
      setRetryAttempts(0);
      if (retryCountdownRef.current === 0) {
        setError((prev) => (prev instanceof ApiError && prev.status === 429 ? prev : null));
      }
    }
  }, []);

  const startRetryAfterCountdown = useCallback((seconds: number) => {
    if (retryTimerRef.current !== null) {
      clearInterval(retryTimerRef.current);
    }
    retryCountdownRef.current = seconds;
    setRetryCountdown(seconds);
    retryTimerRef.current = window.setInterval(() => {
      setRetryCountdown((prev) => {
        const next = prev <= 1 ? 0 : prev - 1;
        retryCountdownRef.current = next;
        if (next === 0 && retryTimerRef.current !== null) {
          clearInterval(retryTimerRef.current);
          retryTimerRef.current = null;
        }
        return next;
      });
    }, 1000);
  }, []);

  const retryExhausted = retryAttempts >= MAX_GENERATE_RETRIES;

  const triggerGenerate = useCallback(
    async (inputToUse: PlanInput, options?: { isRetry?: boolean }) => {
      const isRetry = Boolean(options?.isRetry);

      if (isRetry && retryAttempts >= MAX_GENERATE_RETRIES) {
        return;
      }

      if (retryCountdownRef.current > 0) {
        return;
      }

      const payloadKey = JSON.stringify(normalizePlanInput(inputToUse));

      // Reuse operationId for retries of the exact same intent; otherwise issue new ID
      let operationId: string;
      if (intentRef.current && intentRef.current.payloadKey === payloadKey) {
        operationId = intentRef.current.operationId;
      } else {
        operationId = uuidv4();
        intentRef.current = { payloadKey, operationId };
      }

      // Abort any prior uncancelled request
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const seq = ++requestSeqRef.current;
      inFlightPayloadKeyRef.current = payloadKey;
      setIsGenerating(true);
      setError(null);
      setStaleNotice(null);

      try {
        const response = await apiAdapter.generatePlan({
          input: inputToUse,
          operationId,
          signal: controller.signal,
        });

        // Ignore late response if superseded or cancelled
        if (seq <= cancelledBeforeSeqRef.current || controller.signal.aborted) {
          return;
        }

        const validationError = validatePlan(response.plan, inputToUse);
        if (validationError) {
          throw new Error(validationError);
        }

        queryClient.setQueryData<StudyPlan>(['studyPlan'], response.plan);
        localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(response.plan));
        saveUnsyncedSessions([]);
        intentRef.current = null;
        setRetryAttempts(0);
        retryCountdownRef.current = 0;
        setRetryCountdown(0);
        onPlanAccepted?.();
      } catch (err) {
        if (
          err instanceof AbortError ||
          seq <= cancelledBeforeSeqRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        const errObj = err instanceof Error ? err : new Error('Failed to generate study plan.');

        // If operation ID conflicted, clear cached intent so next Retry gets a fresh operation ID
        if (errObj instanceof ConflictError) {
          intentRef.current = null;
        }

        if (errObj instanceof ApiError && errObj.status === 429 && errObj.retryAfter) {
          startRetryAfterCountdown(errObj.retryAfter);
        }

        if (isRetry) {
          setRetryAttempts((prev) => prev + 1);
        } else {
          setRetryAttempts(1);
        }

        setError(errObj);
      } finally {
        if (seq > cancelledBeforeSeqRef.current && abortControllerRef.current === controller) {
          setIsGenerating(false);
          inFlightPayloadKeyRef.current = null;
          abortControllerRef.current = null;
        }
      }
    },
    [onPlanAccepted, queryClient, retryAttempts, startRetryAfterCountdown]
  );

  const reset = useCallback(() => {
    setError(null);
    setStaleNotice(null);
    setRetryAttempts(0);
    intentRef.current = null;
  }, []);

  return {
    generatePlan: (inputToUse: PlanInput) => triggerGenerate(inputToUse, { isRetry: false }),
    retryGenerate: (inputToUse: PlanInput) => triggerGenerate(inputToUse, { isRetry: true }),
    notifyInputChange,
    isGenerating,
    error,
    staleNotice,
    dismissStaleNotice: () => setStaleNotice(null),
    reset,
    retryCountdown,
    retryAttempts,
    maxRetries: MAX_GENERATE_RETRIES,
    retryExhausted,
  };
}

// ---- Study plan hook ----
export function useStudyPlan() {
  const queryClient = useQueryClient();

  const query = useQuery<StudyPlan | null>({
    queryKey: ['studyPlan'],
    queryFn: () => {
      const saved = localStorage.getItem(PLAN_STORAGE_KEY);
      if (saved) {
        try {
          const parsed = JSON.parse(saved) as StudyPlan;
          if (parsed && parsed.input && validatePlan(parsed, parsed.input) === null) {
            return parsed;
          }
          return null;
        } catch {
          return null;
        }
      }
      return null;
    },
    staleTime: Infinity,
  });

  const setPlan = useCallback(
    (plan: StudyPlan | null) => {
      queryClient.setQueryData(['studyPlan'], plan);
      if (plan) {
        localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan));
      } else {
        localStorage.removeItem(PLAN_STORAGE_KEY);
      }
    },
    [queryClient]
  );

  return {
    plan: query.data ?? null,
    setPlan,
    isLoading: query.isLoading,
  };
}

// ---- Session completion hook ----
export function useSessionCompletion() {
  const queryClient = useQueryClient();
  const [unsyncedSessions, setUnsyncedSessionsState] =
    useState<UnsyncedSession[]>(loadUnsyncedSessions);
  const [failedSessionId, setFailedSessionId] = useState<string | null>(null);
  const [completionError, setCompletionError] = useState<Error | null>(null);
  const [retryCountBySession, setRetryCountBySession] = useState<Record<string, number>>({});
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);
  const cooldownTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current !== null) {
        clearInterval(cooldownTimerRef.current);
      }
    };
  }, []);

  const startCooldown = useCallback((seconds: number) => {
    if (cooldownTimerRef.current !== null) {
      clearInterval(cooldownTimerRef.current);
    }
    setCooldownSeconds(seconds);
    cooldownTimerRef.current = window.setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          if (cooldownTimerRef.current !== null) {
            clearInterval(cooldownTimerRef.current);
            cooldownTimerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  const mutation = useMutation({
    mutationFn: async ({
      session,
      completed,
    }: {
      session: StudySession;
      completed: boolean;
    }) => {
      const attempts = retryCountBySession[session.id] || 0;
      if (attempts >= MAX_COMPLETION_RETRIES) {
        throw new Error(
          `Maximum completion retry limit (${MAX_COMPLETION_RETRIES} attempts) reached for ${session.subject}.`
        );
      }
      const operationId = uuidv4();
      const response = await apiAdapter.setSessionCompletion({
        sessionId: session.id,
        completed,
        expectedVersion: session.version,
        operationId,
      });
      const validationError = validateSessionResponse(response.session);
      if (validationError) {
        throw new Error(validationError);
      }
      return response;
    },
    onMutate: async ({ session, completed }) => {
      setCompletionError(null);
      const previousPlan = queryClient.getQueryData<StudyPlan>(['studyPlan']);
      if (previousPlan) {
        const updatedSessions = previousPlan.sessions.map((s) =>
          s.id === session.id ? { ...s, completed } : s
        );
        queryClient.setQueryData<StudyPlan>(['studyPlan'], {
          ...previousPlan,
          sessions: updatedSessions,
        });
      }
      return { previousPlan };
    },
    onSuccess: (data) => {
      const plan = queryClient.getQueryData<StudyPlan>(['studyPlan']);
      if (plan) {
        const updatedSessions = plan.sessions.map((s) =>
          s.id === data.session.id ? { ...data.session } : s
        );
        const updatedPlan = { ...plan, sessions: updatedSessions };
        queryClient.setQueryData<StudyPlan>(['studyPlan'], updatedPlan);
        localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(updatedPlan));
      }
      setFailedSessionId((prev) => (prev === data.session.id ? null : prev));
      setCompletionError(null);
      setRetryCountBySession((prev) => {
        const next = { ...prev };
        delete next[data.session.id];
        return next;
      });
      setUnsyncedSessionsState((prev) => {
        const next = prev.filter((u) => u.sessionId !== data.session.id);
        saveUnsyncedSessions(next);
        return next;
      });
    },
    onError: (err, variables, context) => {
      // Roll back optimistic update immediately so prior confirmed totals remain truthful
      if (context?.previousPlan) {
        queryClient.setQueryData<StudyPlan>(['studyPlan'], context.previousPlan);
      }
      const errObj = err instanceof Error ? err : new Error('Failed to save session completion.');
      if (errObj instanceof ApiError && errObj.status === 429 && errObj.retryAfter) {
        startCooldown(errObj.retryAfter);
      }
      setFailedSessionId(variables.session.id);
      setCompletionError(errObj);
      setRetryCountBySession((prev) => ({
        ...prev,
        [variables.session.id]: (prev[variables.session.id] || 0) + 1,
      }));
      setUnsyncedSessionsState((prev) => {
        const next = [
          ...prev.filter((u) => u.sessionId !== variables.session.id),
          { sessionId: variables.session.id, completed: variables.completed },
        ];
        saveUnsyncedSessions(next);
        return next;
      });
    },
    retry: false,
  });

  const resetCompletionState = useCallback(() => {
    setFailedSessionId(null);
    setCompletionError(null);
    setRetryCountBySession({});
    setUnsyncedSessionsState([]);
    saveUnsyncedSessions([]);
  }, []);

  return {
    toggleCompletion: mutation.mutate,
    isPending: mutation.isPending,
    pendingSessionId: mutation.isPending ? mutation.variables?.session.id : undefined,
    failedSessionId,
    unsyncedSessions,
    error: completionError,
    dismissError: () => setCompletionError(null),
    cooldownSeconds,
    retryCountBySession,
    resetCompletionState,
  };
}
