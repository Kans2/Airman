// ============================================================
// ErrorBanner – Displays error messages with bounded retry
// ============================================================

import { ApiError } from '../../api/adapter';

interface ErrorBannerProps {
  error: Error | null;
  onRetry?: () => void;
  onDismiss?: () => void;
  retryCountdown?: number;
  retryAttempts?: number;
  maxRetries?: number;
  retryExhausted?: boolean;
}

export function ErrorBanner({
  error,
  onRetry,
  onDismiss,
  retryCountdown = 0,
  retryAttempts = 0,
  maxRetries = 3,
  retryExhausted = false,
}: ErrorBannerProps) {
  if (!error) return null;

  const is429 = error instanceof ApiError && error.status === 429;
  const isNetwork = error instanceof ApiError && error.status === 0;
  const is503 = error instanceof ApiError && error.status === 503;

  let icon = '⚠️';
  let variant = 'error-banner--warning';
  if (isNetwork) {
    icon = '📡';
    variant = 'error-banner--network';
  } else if (is503) {
    icon = '🔧';
    variant = 'error-banner--server';
  } else if (is429) {
    icon = '⏳';
    variant = 'error-banner--rate-limit';
  }

  return (
    <div className={`error-banner ${variant}`} role="alert">
      <div className="error-banner__content">
        <span className="error-banner__icon" aria-hidden="true">
          {icon}
        </span>
        <div className="error-banner__text">
          <p className="error-banner__message">{error.message}</p>
          {is429 && retryCountdown > 0 && (
            <p className="error-banner__retry-info">
              Respecting Retry-After header: you can retry in {retryCountdown} second
              {retryCountdown !== 1 ? 's' : ''}.
            </p>
          )}
          {retryExhausted && (
            <p className="error-banner__retry-info">
              Stopped retrying after {maxRetries} failed attempts. Adjust your inputs or dismiss to try again.
            </p>
          )}
          {!retryExhausted && retryAttempts > 0 && onRetry && !is429 && (
            <p className="error-banner__retry-info">
              Attempt {retryAttempts} of {maxRetries} failed. Your previous plan and inputs were preserved.
            </p>
          )}
        </div>
      </div>
      <div className="error-banner__actions">
        {onRetry && (
          <button
            type="button"
            className="error-banner__retry-btn"
            onClick={onRetry}
            disabled={retryCountdown > 0 || retryExhausted}
          >
            {retryCountdown > 0
              ? `Wait ${retryCountdown}s`
              : retryExhausted
                ? 'Retry limit reached'
                : 'Retry'}
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            className="error-banner__dismiss-btn"
            onClick={onDismiss}
            aria-label="Dismiss error"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
