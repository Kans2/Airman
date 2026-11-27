// ============================================================
// StudyPlanner – Main workspace combining all areas
// ============================================================

import { useCallback, useMemo, useRef, useState } from 'react';
import { resetMockState } from '../../api/mockApi';
import {
  MAX_COMPLETION_RETRIES,
  useGeneratePlan,
  usePlanInput,
  useSessionCompletion,
  useStudyPlan,
} from '../../hooks/useStudyPlanner';
import { normalizePlanInput } from '../../utils/validation';
import { EmptyState } from '../EmptyState';
import { ErrorBanner } from '../ErrorBanner';
import { PlanActionsDialog } from '../PlanActionsDialog';
import { PlanConfigForm } from '../PlanConfigForm';
import { PlanView } from '../PlanView';
import { ProgressSummary } from '../ProgressSummary';
import { ScenarioSelector } from '../ScenarioSelector';

export function StudyPlanner() {
  const {
    toggleCompletion,
    isPending: isCompletionPending,
    pendingSessionId,
    failedSessionId,
    unsyncedSessions,
    error: completionError,
    dismissError: dismissCompletionError,
    cooldownSeconds: completionCooldown,
    retryCountBySession,
    resetCompletionState,
  } = useSessionCompletion();

  const {
    generatePlan,
    retryGenerate,
    notifyInputChange,
    isGenerating,
    error: generateError,
    staleNotice,
    dismissStaleNotice,
    reset: resetGenerateError,
    retryCountdown,
    retryAttempts,
    maxRetries,
    retryExhausted,
  } = useGeneratePlan(resetCompletionState);

  const {
    input,
    setExamDate,
    setDailyMinutes,
    setSubjects,
    setAdjustWhenBehind,
    resetInput,
  } = usePlanInput(notifyInputChange);

  const { plan, setPlan } = useStudyPlan();

  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsTriggerRef = useRef<HTMLButtonElement | null>(null);

  const handleGenerate = useCallback(() => {
    generatePlan(input);
  }, [generatePlan, input]);

  const handleRetryGenerate = useCallback(() => {
    retryGenerate(input);
  }, [retryGenerate, input]);

  const handleResetWorkspace = useCallback(() => {
    resetMockState();
    resetCompletionState();
    resetGenerateError();
    resetInput();
    setPlan(null);
  }, [resetCompletionState, resetGenerateError, resetInput, setPlan]);

  // Detect unsynced form edits relative to the last confirmed plan (survives reload)
  const hasUnsyncedFormChanges = useMemo(() => {
    if (!plan) return false;
    return (
      JSON.stringify(normalizePlanInput(input)) !==
      JSON.stringify(normalizePlanInput(plan.input))
    );
  }, [input, plan]);

  const unsyncedIds = unsyncedSessions.map((u) => u.sessionId);

  return (
    <div className="study-planner">
      {/* Header */}
      <header className="study-planner__header">
        <div className="study-planner__logo">
          <span className="study-planner__logo-icon" aria-hidden="true">
            📖
          </span>
          <h1 className="study-planner__logo-text">BIKI Study Planner</h1>
        </div>
        <p className="study-planner__subtitle">
          Plan your exam preparation with smart, structured sessions
        </p>
      </header>

      {/* Scenario selector (dev-only) */}
      <ScenarioSelector />

      {/* Stale-request cancellation notice */}
      {staleNotice && (
        <div className="stale-notice" role="status" aria-live="polite">
          <span>{staleNotice}</span>
          <button
            type="button"
            className="stale-notice__dismiss"
            onClick={dismissStaleNotice}
            aria-label="Dismiss notice"
          >
            ✕
          </button>
        </div>
      )}

      {/* Error banners */}
      <ErrorBanner
        error={generateError}
        onRetry={handleRetryGenerate}
        onDismiss={resetGenerateError}
        retryCountdown={retryCountdown}
        retryAttempts={retryAttempts}
        maxRetries={maxRetries}
        retryExhausted={retryExhausted}
      />
      {completionError && (
        <ErrorBanner
          error={completionError}
          onDismiss={dismissCompletionError}
          retryCountdown={completionCooldown}
        />
      )}

      {/* Main workspace layout */}
      <div className="study-planner__workspace">
        {/* Configuration area */}
        <aside className="study-planner__config">
          <PlanConfigForm
            input={input}
            onExamDateChange={setExamDate}
            onDailyMinutesChange={setDailyMinutes}
            onSubjectsChange={setSubjects}
            onAdjustToggle={setAdjustWhenBehind}
            onGenerate={handleGenerate}
            isGenerating={isGenerating}
            retryCountdown={retryCountdown}
            hasUnsyncedChanges={hasUnsyncedFormChanges}
          />
        </aside>

        {/* Plan area */}
        <main className="study-planner__main">
          {isGenerating && (
            <div className="study-planner__loading" role="status" aria-live="polite">
              <div className="study-planner__loading-spinner" aria-hidden="true" />
              <p className="study-planner__loading-text">Generating your study plan…</p>
              <p className="study-planner__loading-hint">
                Editing inputs while loading will safely cancel this request.
              </p>
            </div>
          )}

          {!isGenerating && plan ? (
            <>
              <ProgressSummary sessions={plan.sessions} />

              <PlanView
                plan={plan}
                onToggleComplete={(session, completed) =>
                  toggleCompletion({ session, completed })
                }
                pendingSessionId={isCompletionPending ? pendingSessionId : undefined}
                failedSessionId={failedSessionId}
                unsyncedSessionIds={unsyncedIds}
                retryCountBySession={retryCountBySession}
                maxCompletionRetries={MAX_COMPLETION_RETRIES}
                hasUnsyncedChanges={hasUnsyncedFormChanges}
                onOpenDetails={() => setDetailsOpen(true)}
                detailsTriggerRef={detailsTriggerRef}
              />

              <PlanActionsDialog
                isOpen={detailsOpen}
                onClose={() => setDetailsOpen(false)}
                plan={plan}
                onResetWorkspace={handleResetWorkspace}
                triggerRef={detailsTriggerRef}
              />
            </>
          ) : !isGenerating ? (
            <EmptyState />
          ) : null}
        </main>
      </div>
    </div>
  );
}
