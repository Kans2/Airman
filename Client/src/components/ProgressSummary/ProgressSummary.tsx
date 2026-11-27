// ============================================================
// ProgressSummary – Compact progress display
// ============================================================

import type { StudySession } from '../../types';
import { calculateProgress } from '../../utils/validation';
import { formatMinutes } from '../../utils/dateUtils';

interface ProgressSummaryProps {
  sessions: StudySession[];
}

export function ProgressSummary({ sessions }: ProgressSummaryProps) {
  const progress = calculateProgress(sessions);
  const percentage =
    progress.plannedMinutes > 0
      ? Math.round((progress.completedMinutes / progress.plannedMinutes) * 100)
      : 0;

  if (progress.totalSessions === 0) {
    return (
      <div className="progress-summary progress-summary--empty" role="status">
        <p className="progress-summary__empty-text">No sessions in this plan.</p>
      </div>
    );
  }

  return (
    <div className="progress-summary" role="status" aria-label="Study progress summary">
      <h3 className="progress-summary__title">Progress</h3>

      {/* Progress bar */}
      <div className="progress-summary__bar-container">
        <div
          className="progress-summary__bar"
          style={{ width: `${percentage}%` }}
          role="progressbar"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${percentage}% completed`}
        />
      </div>
      <span className="progress-summary__percentage">{percentage}% complete</span>

      {/* Stats grid */}
      <div className="progress-summary__stats">
        <div className="progress-summary__stat">
          <span className="progress-summary__stat-value">{progress.completedSessions}</span>
          <span className="progress-summary__stat-label">
            of {progress.totalSessions} sessions
          </span>
        </div>
        <div className="progress-summary__stat">
          <span className="progress-summary__stat-value">{formatMinutes(progress.completedMinutes)}</span>
          <span className="progress-summary__stat-label">completed</span>
        </div>
        <div className="progress-summary__stat">
          <span className="progress-summary__stat-value">{formatMinutes(progress.plannedMinutes)}</span>
          <span className="progress-summary__stat-label">planned</span>
        </div>
        <div className="progress-summary__stat">
          <span className="progress-summary__stat-value">{formatMinutes(progress.remainingMinutes)}</span>
          <span className="progress-summary__stat-label">remaining</span>
        </div>
      </div>
    </div>
  );
}
