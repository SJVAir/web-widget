export type WidgetStatus = "loading" | "ready" | "error" | "no-data";

export const NO_DATA_MESSAGE = "No recent readings from this monitor.";

/**
 * Status and message after an update of a loaded monitor that found no reading.
 * A reading already shown stays (it goes stale on its own); otherwise, including
 * after a failed first load, there are no recent readings.
 */
export function statusAfterEmptyUpdate(
  current: WidgetStatus,
): { status: WidgetStatus; message: string | null } {
  if (current === "ready") return { status: "ready", message: null };
  return { status: "no-data", message: NO_DATA_MESSAGE };
}
