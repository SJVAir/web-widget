export const HOUR = 3_600_000;
export const RETRY_DELAY = 10 * 60_000;

/**
 * Start of the newest hourly row we expect to exist: the previous hour from
 * minute 45, the one before that until then. Pacific offsets are whole hours,
 * so flooring epoch ms is correct.
 */
export function expectedHourStart(now: number): number {
  const hour = Math.floor(now / HOUR) * HOUR;
  return now - hour >= 45 * 60_000 ? hour - HOUR : hour - 2 * HOUR;
}

export function pacificDateOf(t: number): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(t);
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** A refresh offset into the hour, in [47 min, 60 min). */
export function randomOffset(rand: () => number = Math.random): number {
  return 47 * 60_000 + Math.floor(rand() * 13 * 60_000);
}

/** The next `offset` past the hour that is after `now`. */
export function nextSlot(now: number, offset: number): number {
  const slot = Math.floor(now / HOUR) * HOUR + offset;
  return slot > now ? slot : slot + HOUR;
}

export type RowState = "fresh" | "late" | "offline" | "none";

export function rowState(rowStart: number | null, now: number): RowState {
  if (rowStart === null) return "none";
  const expected = expectedHourStart(now);
  if (rowStart >= expected) return "fresh";
  if (rowStart >= expected - HOUR) return "late";
  return "offline";
}

/** Pacific hour of a row, e.g. "2 PM". */
export function formatAsOf(rowStart: number): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    hour: "numeric",
  })
    .format(rowStart)
    .replace(/[  ]/g, " ");
}
