// "Opened today", "opened yesterday", "opened 3 days ago", then a date (PROJ-02.3).
// Days are counted by calendar day in the computer's own time zone.
export function lastOpenedLabel(lastOpenedAt: string, now: Date): string {
  const opened = new Date(lastOpenedAt);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(opened)) / 86_400_000);
  if (days <= 0) return 'opened today';
  if (days === 1) return 'opened yesterday';
  if (days < 30) return `opened ${days} days ago`;
  const sameYear = opened.getFullYear() === now.getFullYear();
  return `opened ${opened.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).toLowerCase()}`;
}
