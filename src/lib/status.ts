export type WidgetStatus = "loading" | "ready" | "error" | "no-data";

export const NO_DATA_MESSAGE = "No recent readings from this monitor.";

/**
 * Status and message after fetching a loaded monitor's reading. A row makes the
 * widget ready. No row keeps a reading already shown (it goes stale on its own);
 * otherwise, including after a failed first load, there are no recent readings.
 */
export function statusAfterUpdate(
  current: WidgetStatus,
  hasRow: boolean,
): { status: WidgetStatus; message: string | null } {
  if (hasRow || current === "ready") return { status: "ready", message: null };
  return { status: "no-data", message: NO_DATA_MESSAGE };
}
