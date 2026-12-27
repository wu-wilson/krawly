import { plural } from '../engine/statusText';

const MINUTE_MS = 60_000;

const isSameDay = (a: Date, b: Date): boolean => a.toDateString() === b.toDateString();

export const crawlAge = (startedAt: number): string => {
  const now = new Date();
  const start = new Date(startedAt);
  const minutes = Math.floor((now.getTime() - startedAt) / MINUTE_MS);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${plural(minutes, 'minute')} ago`;
  if (isSameDay(start, now)) return `${plural(Math.floor(minutes / 60), 'hour')} ago`;

  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (isSameDay(start, yesterday)) return 'Yesterday';

  const thisYear = start.getFullYear() === now.getFullYear();
  return start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: thisYear ? undefined : 'numeric' });
};
