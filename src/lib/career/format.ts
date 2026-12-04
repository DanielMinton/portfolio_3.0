// Date and text helpers. Pure string work: no Date objects, so no time zone drift.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

const ISO_MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** "2026-07" to "Jul 2026". Anything that is not an ISO month (for example "TODO") is returned as-is. */
export function formatMonth(value: string): string {
  const match = ISO_MONTH.exec(value);
  if (!match) return value;
  const [, year, month] = match;
  return `${MONTHS[Number(month) - 1]} ${year}`;
}

/** "Jul 2026 to present", "Jun 2025 to Jun 2026", "Oct 2011 to TODO". */
export function formatRange(start: string, end: string | undefined, current: boolean): string {
  const tail = current || end === undefined ? "present" : formatMonth(end);
  return `${formatMonth(start)} to ${tail}`;
}

export function roleRange(role: { start: string; end?: string | undefined; current: boolean }): string {
  return formatRange(role.start, role.end, role.current);
}
