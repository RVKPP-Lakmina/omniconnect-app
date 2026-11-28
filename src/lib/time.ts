const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Short relative label for lists: "Just now", "5m", "3h", "2d", then a calendar date. */
export function relativeTime(value: string | number | Date, now = Date.now()): string {
  const elapsed = Math.max(0, now - new Date(value).getTime());

  if (elapsed < MINUTE) return 'Just now';

  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}m`;

  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h`;

  if (elapsed < 7 * DAY) return `${Math.floor(elapsed / DAY)}d`;

  return new Date(value).toLocaleDateString();
}

/** "5h 12m" / "42m" for the reply-window countdown. */
export function formatRemaining(ms: number): string {
  const hours = Math.floor(ms / HOUR);
  const minutes = Math.floor((ms % HOUR) / MINUTE);

  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

export function formatTimestamp(value: string): string {
  return new Date(value).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
}
