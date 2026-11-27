// ============================================================
// SessionCard – Individual study session with completion toggle
// ============================================================

import type { StudySession } from '../../types';
import { formatMinutes, formatTime } from '../../utils/dateUtils';

interface SessionCardProps {
  session: StudySession;
  onToggleComplete: (session: StudySession, completed: boolean) => void;
  isPending: boolean;
  isFailed: boolean;
  isUnsynced: boolean;
  retryExhausted?: boolean;
}

/** Map subject to a colour class */
function getSubjectColor(subject: string): string {
  const map: Record<string, string> = {
    Mathematics: 'session-card--math',
    Science: 'session-card--science',
    English: 'session-card--english',
    History: 'session-card--history',
  };
  return map[subject] || '';
}

export function SessionCard({
  session,
  onToggleComplete,
  isPending,
  isFailed,
  isUnsynced,
  retryExhausted = false,
}: SessionCardProps) {
  const subjectClass = getSubjectColor(session.subject);

  return (
    <li
      className={`session-card ${subjectClass} ${session.completed ? 'session-card--completed' : ''} ${
        isFailed ? 'session-card--failed' : ''
      } ${isUnsynced ? 'session-card--unsynced' : ''}`}
    >
      <div className="session-card__header">
        <span className="session-card__subject">{session.subject}</span>
        <span className="session-card__duration">{formatMinutes(session.durationMinutes)}</span>
      </div>

      <div className="session-card__time">
        {formatTime(session.startTime)} – {formatTime(session.endTime)}
      </div>

      {session.note && <p className="session-card__note">{session.note}</p>}

      <div className="session-card__footer">
        <label className="session-card__completion-label">
          <input
            type="checkbox"
            checked={session.completed}
            onChange={() => onToggleComplete(session, !session.completed)}
            disabled={isPending || retryExhausted}
            className="session-card__checkbox"
            aria-label={`Mark ${session.subject} session on ${session.date} as ${
              session.completed ? 'incomplete' : 'complete'
            }`}
          />
          <span
            className={`session-card__completion-indicator ${
              session.completed ? 'session-card__completion-indicator--done' : ''
            }`}
          >
            {isPending ? (
              <span className="session-card__spinner" aria-label="Saving…" />
            ) : session.completed ? (
              '✓ Completed'
            ) : (
              'Mark complete'
            )}
          </span>
        </label>

        {isFailed && (
          <span className="session-card__error" role="alert">
            {retryExhausted ? 'Retry limit reached' : 'Save failed — tap to retry'}
          </span>
        )}
        {isUnsynced && !isFailed && (
          <span className="session-card__unsynced-badge" title="Last edit failed to sync">
            Unsynced
          </span>
        )}
      </div>
    </li>
  );
}
