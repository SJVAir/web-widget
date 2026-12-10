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
import { statusAfterEmptyUpdate, type WidgetStatus } from "./status";

setOrigin(import.meta.env.PROD ? window.location.origin : import.meta.env.VITE_DEV_URL);

export type { WidgetStatus };

/** The HTTP status carried by an SDK request error, if any. */
function httpStatus(error: unknown): number | undefined {
  const cause = (error as { cause?: { status?: number; result?: { status?: number } } })?.cause;
  return cause?.result?.status ?? cause?.status;
}

export class Widget {
  status = $state<WidgetStatus>("loading");
  message = $state<string | null>(null);
  monitor = $state<MonitorDetails | null>(null);
  entry = $state<SJVAirEntryMeta | null>(null);
  scale = $state<Scale | null>(null);
  reading = $state<MonitorSummary | null>(null);
  stale = $state(false);

  #monitorId = "";
  #requested: string | null = null;
  #needsLoad = false;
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
    this.#monitorId = monitorId;
    this.#requested = requested;
    this.#needsLoad = true;
    this.#offset = randomOffset();
    await this.#load();
  }

  /** Loads meta and monitor, resolves the pollutant and fetches the first reading. */
  async #load(): Promise<void> {
    const monitorId = this.#monitorId;
    let meta: SJVAirMonitorsMeta;
    let monitor: MonitorDetails;
    try {
      [meta, monitor] = await Promise.all([getMonitorsMeta(), getMonitorDetails(monitorId)]);
    } catch (error) {
      console.error(error);
      if (this.#stopped) return;
      this.#fail(`Unable to load monitor with ID: ${monitorId}`);
      // An unknown monitor never recovers; anything else is tried again at the next slot.
      if (httpStatus(error) !== 404) this.#scheduleSlot();
      return;
    }
    if (this.#stopped) return;

    const reported = Object.entries(monitor.latest ?? {})
      .filter(([, value]) => value != null)
      .map(([key]) => key);
    const choice = resolvePollutant(meta, monitor.type, reported, this.#requested);
    if (!choice.ok) return this.#fail(choice.message);

    const entry = meta.entries[choice.pollutant];
    this.#pollutant = choice.pollutant;
    this.#processor = processorFor(meta, monitor.type, choice.pollutant);
    this.monitor = monitor;
    this.entry = entry;
    this.scale = entry.scale;
    this.#needsLoad = false;

    const now = Date.now();
    try {
      const row = await this.#fetchReading(now);
      if (this.#stopped) return;
      if (row) this.#apply(row, now);
      else this.#setStatus(statusAfterEmptyUpdate(this.status));
    } catch (error) {
      console.error(error);
      if (this.#stopped) return;
      this.#fail(`Unable to load monitor with ID: ${monitorId}`);
    }
    this.#scheduleSlot();
  }

  #apply(row: MonitorSummary, now: number): void {
    this.reading = row;
    const state = rowState(Date.parse(row.timestamp), now);
    this.stale = state === "late" ? false : state !== "fresh";
    this.status = "ready";
    this.message = null;
    if (state === "late") this.#scheduleRetry();
  }

  stop(): void {
    this.#stopped = true;
    clearTimeout(this.#slotTimer);
    clearTimeout(this.#retryTimer);
    this.#slotTimer = undefined;
    this.#retryTimer = undefined;
  }

  /** Fetches the latest hourly reading now and updates what's shown. */
  async refresh(): Promise<void> {
    if (this.#needsLoad) return this.#load();
    if (!this.monitor || this.status === "loading") return;
    const now = Date.now();
    try {
      const row = await this.#fetchReading(now);
      if (this.#stopped) return;
      if (!row) {
        const next = statusAfterEmptyUpdate(this.status);
        this.#setStatus(next);
        if (next.status !== "ready") return;
      } else if (this.status !== "ready") {
        this.#apply(row, now);
        return;
      } else {
        this.reading = row;
      }
      const state = rowState(this.#rowStart(), now);
      if (state === "late") {
        // Keep `stale` as it is until the retry resolves.
        this.#scheduleRetry();
      } else {
        clearTimeout(this.#retryTimer);
        this.#retryTimer = undefined;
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

  #setStatus(next: { status: WidgetStatus; message: string | null }): void {
    this.status = next.status;
    this.message = next.message;
  }

  #fail(message: string): void {
    this.status = "error";
    this.message = message;
  }

  #scheduleSlot(): void {
    clearTimeout(this.#slotTimer);
    const delay = nextSlot(Date.now(), this.#offset) - Date.now();
    this.#slotTimer = setTimeout(async () => {
      await this.refresh();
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
