// ============================================================
// Date and Time Utilities – Asia/Kolkata timezone
// ============================================================

const IST_TIMEZONE = 'Asia/Kolkata';

/** Add calendar days to a YYYY-MM-DD string safely without UTC drift */
export function addCalendarDays(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return utc.toISOString().split('T')[0];
}

/** Calendar day difference (dateStr2 - dateStr1) independent of local timezone */
export function daysBetween(dateStr1: string, dateStr2: string): number {
  const [y1, m1, d1] = dateStr1.split('-').map(Number);
  const [y2, m2, d2] = dateStr2.split('-').map(Number);
  const ms1 = Date.UTC(y1, m1 - 1, d1);
  const ms2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((ms2 - ms1) / (1000 * 60 * 60 * 24));
}

/** Format a YYYY-MM-DD date as "Tue, 8 Dec 2026" in Asia/Kolkata */
export function formatDate(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00+05:30');
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: IST_TIMEZONE,
  });
}

/** Format an ISO datetime as "9:00 AM IST" in Asia/Kolkata */
export function formatTime(isoString: string): string {
  const date = new Date(isoString);
  return (
    date.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: IST_TIMEZONE,
    }) + ' IST'
  );
}

/** Format an ISO datetime as "Tue, 8 Dec · 9:00 AM IST" */
export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  const datePart = date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: IST_TIMEZONE,
  });
  return `${datePart} · ${formatTime(isoString)}`;
}

/** Format minutes as "Xh Ym" or "Ym" */
export function formatMinutes(minutes: number): string {
  if (minutes <= 0) return '0m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** Get the YYYY-MM-DD calendar date of an ISO timestamp in Asia/Kolkata */
export function getIstDateKey(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString('en-CA', { timeZone: IST_TIMEZONE });
}
