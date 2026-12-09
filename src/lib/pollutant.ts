import type { SJVAirMonitorsMeta } from "@sjvair/sdk/monitors/types";

export type MetaLike = Pick<
  SJVAirMonitorsMeta,
  "default_pollutant" | "available_pollutants" | "entries" | "monitors"
>;

export type PollutantChoice = { ok: true; pollutant: string } | { ok: false; message: string };

/**
 * Picks the pollutant to show. `reported` is the keys of the monitor's `latest`.
 * A requested pollutant is honoured or explained; otherwise the default, then
 * the first showable one the monitor reports.
 */
export function resolvePollutant(
  meta: MetaLike,
  monitorType: string,
  reported: ReadonlyArray<string>,
  requested: string | null,
): PollutantChoice {
  const showable = (p: string): boolean => Object.hasOwn(meta.entries, p) && meta.entries[p].scale != null;
  const isReported = (p: string): boolean => reported.includes(p);

  if (requested) {
    const entry = Object.hasOwn(meta.entries, requested) ? meta.entries[requested] : undefined;
    if (!entry) return { ok: false, message: `Unknown pollutant: ${requested}.` };
    if (!entry.scale) return { ok: false, message: `The widget can't show ${entry.label}.` };
    if (!isReported(requested)) return { ok: false, message: `This monitor doesn't report ${entry.label}.` };
    return { ok: true, pollutant: requested };
  }

  const candidates = [
    meta.default_pollutant,
    ...meta.available_pollutants,
    ...Object.keys(meta.monitors[monitorType]?.entries ?? {}),
  ];
  const found = candidates.find((p) => showable(p) && isReported(p));
  if (found) return { ok: true, pollutant: found };
  return { ok: false, message: "This monitor doesn't report a pollutant the widget can show." };
}

/** The processor to request for this monitor type and pollutant, if it has one. */
export function processorFor(meta: MetaLike, monitorType: string, pollutant: string): string | undefined {
  return meta.monitors[monitorType]?.entries[pollutant]?.default_calibration || undefined;
}
