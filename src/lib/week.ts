/** The institution's time zone. Weeks and dates follow it, wherever the server or player is. */
export const TIME_ZONE = "America/New_York";

const DAY = 24 * 60 * 60 * 1000;

function localParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)!.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
}

/** Midnight on the most recent Monday, local time. */
export function startOfWeek(now: Date): Date {
  const local = localParts(now);
  const daysSinceMonday = (new Date(local).getUTCDay() + 6) % 7;
  const mondayLocal = Math.floor(local / DAY) * DAY - daysSinceMonday * DAY;
  // Midnight's own offset, which differs from now's if the clocks changed during the week.
  const guess = new Date(mondayLocal + 5 * 60 * 60 * 1000);
  return new Date(mondayLocal - (localParts(guess) - guess.getTime()));
}

export const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, month: "long", day: "numeric", year: "numeric" }).format(date);
