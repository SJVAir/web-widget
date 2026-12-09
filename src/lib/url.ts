export type WidgetUrl = { monitorId: string | null; pollutant: string | null };

/** `?monitor=` wins; otherwise the last non-empty segment of the hash (`#/<id>`). */
export function parseWidgetUrl(href: string): WidgetUrl {
  const url = new URL(href);
  const fromHash = url.hash.slice(1).split("/").filter(Boolean).pop();
  return {
    monitorId: url.searchParams.get("monitor") || fromHash || null,
    pollutant: url.searchParams.get("pollutant") || null,
  };
}
