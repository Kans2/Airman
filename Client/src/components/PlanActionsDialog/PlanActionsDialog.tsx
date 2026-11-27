// ============================================================
// PlanActionsDialog – Accessible modal/drawer for secondary actions
// ============================================================

import { useEffect, useId, useRef } from 'react';
import type { StudyPlan } from '../../types';
import { formatDate, formatDateTime, formatMinutes } from '../../utils/dateUtils';
import { calculateProgress } from '../../utils/validation';

interface PlanActionsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  plan: StudyPlan;
  onResetWorkspace: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}

export function PlanActionsDialog({
  isOpen,
  onClose,
  plan,
  onResetWorkspace,
  triggerRef,
}: PlanActionsDialogProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  // Move focus into the dialog on open, and return focus to trigger on close
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      closeButtonRef.current?.focus();

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [isOpen, onClose, triggerRef]);

  if (!isOpen) return null;

  const progress = calculateProgress(plan.sessions);
  const minutesBySubject = new Map<string, number>();
  for (const s of plan.sessions) {
    minutesBySubject.set(s.subject, (minutesBySubject.get(s.subject) || 0) + s.durationMinutes);
  }

  return (
    <div
      className="dialog-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="dialog__header">
          <h2 id={titleId} className="dialog__title">
            Plan Details &amp; Actions
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="dialog__close-btn"
            onClick={onClose}
            aria-label="Close plan details dialog"
          >
            ✕
          </button>
        </div>

        <div className="dialog__body">
          <dl className="dialog__meta">
            <div>
              <dt>Exam Date</dt>
              <dd>{formatDate(plan.input.examDate)}</dd>
            </div>
            <div>
              <dt>Daily Capacity</dt>
              <dd>{formatMinutes(plan.input.dailyMinutes)} / day</dd>
            </div>
            <div>
              <dt>Schedule Mode</dt>
              <dd>{plan.input.adjustWhenBehind ? 'Adaptive catch-up' : 'Fixed schedule'}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{formatDateTime(plan.createdAt)}</dd>
            </div>
            <div>
              <dt>Progress</dt>
              <dd>
                {progress.completedSessions} / {progress.totalSessions} sessions (
                {formatMinutes(progress.completedMinutes)} of{' '}
                {formatMinutes(progress.plannedMinutes)})
              </dd>
            </div>
          </dl>

          <h3 className="dialog__subtitle">Subject Breakdown</h3>
          <ul className="dialog__breakdown">
            {[...minutesBySubject.entries()].map(([subject, mins]) => (
              <li key={subject}>
                <span>{subject}</span>
                <strong>{formatMinutes(mins)}</strong>
              </li>
            ))}
          </ul>
        </div>

        <div className="dialog__footer">
          <button
            type="button"
            className="dialog__reset-btn"
            onClick={() => {
              onResetWorkspace();
              onClose();
            }}
          >
            Clear Plan &amp; Reset
          </button>
          <button type="button" className="dialog__done-btn" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
