import {
  getMonitorDetails,
  getMonitorsMeta,
  getMonitorSummariesHourly,
} from "@sjvair/sdk";
import { setOrigin } from "@sjvair/sdk/http";
import type {
  MonitorDetails,
  MonitorEntryType,
  MonitorSummary,
  SJVAirEntryMeta,
  SJVAirMonitorsMeta,
} from "@sjvair/sdk/monitors/types";
import type { Scale } from "@sjvair/sdk/meta/types";
import { processorFor, resolvePollutant } from "./pollutant";
import {
  expectedHourStart,
  HOUR,
  nextSlot,
  pacificDateOf,
  randomOffset,
  RETRY_DELAY,
  rowState,
} from "./schedule";
import { parseWidgetUrl } from "./url";

setOrigin(import.meta.env.PROD ? window.location.origin : import.meta.env.VITE_DEV_URL);

export type WidgetStatus = "loading" | "ready" | "error" | "no-data";

export class Widget {
  status = $state<WidgetStatus>("loading");
  message = $state<string | null>(null);
  monitor = $state<MonitorDetails | null>(null);
  entry = $state<SJVAirEntryMeta | null>(null);
  scale = $state<Scale | null>(null);
  reading = $state<MonitorSummary | null>(null);
  stale = $state(false);

  #pollutant = "";
  #processor: string | undefined;
  #offset = 0;
  #slotTimer: ReturnType<typeof setTimeout> | undefined;
  #retryTimer: ReturnType<typeof setTimeout> | undefined;
  #stopped = false;

  constructor() {
    if (import.meta.env.DEV) (window as unknown as { __widget?: Widget }).__widget = this;
  }

  async start(href: string): Promise<void> {
    this.stop();
    this.#stopped = false;
    this.status = "loading";
    this.message = null;

    const { monitorId, pollutant: requested } = parseWidgetUrl(href);
    if (!monitorId) return this.#fail("No monitor ID was provided.");

    let meta: SJVAirMonitorsMeta;
    let monitor: MonitorDetails;
    try {
      [meta, monitor] = await Promise.all([getMonitorsMeta(), getMonitorDetails(monitorId)]);
    } catch (error) {
      console.error(error);
      return this.#fail(`Unable to load monitor with ID: ${monitorId}`);
    }
    if (this.#stopped) return;

    const reported = Object.entries(monitor.latest ?? {})
      .filter(([, value]) => value != null)
      .map(([key]) => key);
    const choice = resolvePollutant(meta, monitor.type, reported, requested);
    if (!choice.ok) return this.#fail(choice.message);

    const entry = meta.entries[choice.pollutant];
    this.#pollutant = choice.pollutant;
    this.#processor = processorFor(meta, monitor.type, choice.pollutant);
    this.monitor = monitor;
    this.entry = entry;
    this.scale = entry.scale;

    const now = Date.now();
    let row: MonitorSummary | null;
    try {
      row = await this.#fetchReading(now);
    } catch (error) {
      console.error(error);
      return this.#fail(`Unable to load monitor with ID: ${monitorId}`);
    }
    if (this.#stopped) return;
    if (!row) {
      this.status = "no-data";
      this.message = "No recent readings from this monitor.";
      return;
    }

    this.reading = row;
    const state = rowState(Date.parse(row.timestamp), now);
    this.stale = state === "late" ? false : state !== "fresh";
    this.status = "ready";
    if (state === "late") this.#scheduleRetry();

    this.#offset = randomOffset();
    this.#scheduleSlot();
  }

  stop(): void {
    this.#stopped = true;
    clearTimeout(this.#slotTimer);
    clearTimeout(this.#retryTimer);
    this.#slotTimer = undefined;
    this.#retryTimer = undefined;
  }

  /** Runs one refresh now. */
  async tick(): Promise<void> {
    if (this.status !== "ready") return;
    const now = Date.now();
    try {
      const row = await this.#fetchReading(now);
      if (this.#stopped) return;
      if (row) this.reading = row;
      const state = rowState(this.#rowStart(), now);
      if (state === "late") {
        // Keep `stale` as it is until the retry resolves.
        this.#scheduleRetry();
      } else {
        this.stale = state !== "fresh";
      }
    } catch (error) {
      console.error(error);
      this.stale = rowState(this.#rowStart(), Date.now()) !== "fresh";
    }
  }

  #rowStart(): number | null {
    return this.reading ? Date.parse(this.reading.timestamp) : null;
  }

  #fail(message: string): void {
    this.status = "error";
    this.message = message;
  }

  #scheduleSlot(): void {
    clearTimeout(this.#slotTimer);
    const delay = nextSlot(Date.now(), this.#offset) - Date.now();
    this.#slotTimer = setTimeout(async () => {
      await this.tick();
      if (!this.#stopped) this.#scheduleSlot();
    }, delay);
  }

  #scheduleRetry(): void {
    clearTimeout(this.#retryTimer);
    this.#retryTimer = setTimeout(async () => {
      this.#retryTimer = undefined;
      const now = Date.now();
      try {
        const row = await this.#fetchReading(now);
        if (this.#stopped) return;
        if (row) this.reading = row;
      } catch (error) {
        console.error(error);
      }
      if (this.#stopped) return;
      this.stale = rowState(this.#rowStart(), now) !== "fresh";
    }, RETRY_DELAY);
  }

  /** The newest hourly row for the expected hour's Pacific day, falling back one day. */
  async #fetchReading(now: number): Promise<MonitorSummary | null> {
    const expected = expectedHourStart(now);
    for (const t of [expected, expected - 24 * HOUR]) {
      const rows = await getMonitorSummariesHourly({
        monitorId: this.monitor!.id,
        entryType: this.#pollutant as MonitorEntryType,
        ...pacificDateOf(t),
        processor: this.#processor,
      });
      if (rows.length > 0) return rows[rows.length - 1];
    }
    return null;
  }
}
