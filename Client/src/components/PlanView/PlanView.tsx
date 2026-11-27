// ============================================================
// PlanView – Displays generated study plan sessions grouped by day
// ============================================================

import type { StudyPlan, StudySession } from '../../types';
import { formatDate, formatMinutes } from '../../utils/dateUtils';
import { SessionCard } from '../SessionCard';

interface PlanViewProps {
  plan: StudyPlan;
  onToggleComplete: (session: StudySession, completed: boolean) => void;
  pendingSessionId?: string;
  failedSessionId: string | null;
  unsyncedSessionIds: string[];
  retryCountBySession?: Record<string, number>;
  maxCompletionRetries?: number;
  hasUnsyncedChanges?: boolean;
  onOpenDetails?: () => void;
  detailsTriggerRef?: React.RefObject<HTMLButtonElement | null>;
}

export function PlanView({
  plan,
  onToggleComplete,
  pendingSessionId,
  failedSessionId,
  unsyncedSessionIds,
  retryCountBySession = {},
  maxCompletionRetries = 3,
  hasUnsyncedChanges = false,
  onOpenDetails,
  detailsTriggerRef,
}: PlanViewProps) {
  // Group sessions by date
  const sessionsByDate = new Map<string, StudySession[]>();
  for (const session of plan.sessions) {
    const existing = sessionsByDate.get(session.date) || [];
    existing.push(session);
    sessionsByDate.set(session.date, existing);
  }

  const sortedDates = [...sessionsByDate.keys()].sort();

  if (plan.sessions.length === 0) {
    return (
      <div className="plan-view plan-view--empty" role="status">
        <div className="plan-view__empty-icon" aria-hidden="true">
          📋
        </div>
        <h3 className="plan-view__empty-title">No Sessions Generated</h3>
        <p className="plan-view__empty-desc">
          The server returned a valid response, but zero study sessions were scheduled for{' '}
          <strong>{plan.input.subjects.join(', ')}</strong> before{' '}
          <strong>{formatDate(plan.input.examDate)}</strong>.
        </p>
        <p className="plan-view__empty-hint">
          Adjust your exam date, subjects, or daily study minutes and generate again.
        </p>
      </div>
    );
  }

  return (
    <div className="plan-view">
      <div className="plan-view__header">
        <div>
          <h3 className="plan-view__title">Your Study Plan</h3>
          <p className="plan-view__context">
            Exam: <strong>{formatDate(plan.input.examDate)}</strong> ·{' '}
            {formatMinutes(plan.input.dailyMinutes)}/day cap ·{' '}
            {plan.sessions.length} sessions · {plan.input.subjects.join(', ')} ·{' '}
            {plan.input.adjustWhenBehind ? 'Adaptive catch-up' : 'Fixed schedule'} (Asia/Kolkata)
          </p>
          {plan.scheduleSummary && (
            <p className="plan-view__schedule-note">{plan.scheduleSummary}</p>
          )}
        </div>
        <div className="plan-view__header-actions">
          {hasUnsyncedChanges && (
            <span className="plan-view__unsynced-pill" role="status">
              Unsynced form edits
            </span>
          )}
          {onOpenDetails && (
            <button
              ref={detailsTriggerRef}
              type="button"
              className="plan-view__details-btn"
              onClick={onOpenDetails}
            >
              Plan Details
            </button>
          )}
        </div>
      </div>

      <div className="plan-view__days">
        {sortedDates.map((date) => (
          <div key={date} className="plan-view__day">
            <h4 className="plan-view__day-label">{formatDate(date)}</h4>
            <ul className="plan-view__sessions">
              {sessionsByDate.get(date)!.map((session) => (
                <SessionCard
                  key={session.id}
                  session={session}
                  onToggleComplete={onToggleComplete}
                  isPending={pendingSessionId === session.id}
                  isFailed={failedSessionId === session.id}
                  isUnsynced={unsyncedSessionIds.includes(session.id)}
                  retryExhausted={
                    (retryCountBySession[session.id] || 0) >= maxCompletionRetries
                  }
                />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
