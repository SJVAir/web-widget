<script lang="ts">
  import sjvairLogo from "../assets/sjvair.svg";
  import DialGauge from "./DialGauge.svelte";
  import Guidelines from "./Guidelines.svelte";
  import type { Widget } from "./widget.svelte";
  import { formatValue, levelFor } from "./scale";
  import { formatAsOf } from "./schedule";

  const { widget }: { widget: Widget } = $props();

  const view = $derived.by(() => {
    const { monitor, entry, scale, reading } = widget;
    if (!monitor || !entry || !scale || !reading) return null;
    const mean = reading.mean;
    const value = formatValue(scale, mean);
    const level = levelFor(scale, mean);
    const asOf = formatAsOf(Date.parse(reading.timestamp));
    const units = scale.units ?? "";
    const label =
      `${[entry.label, value, units].filter(Boolean).join(" ")}, ${level.label}, as of ${asOf}` +
      (widget.stale ? " (no recent data)" : "");
    return { monitor, entry, scale, mean, value, level, asOf, units, label };
  });
</script>

{#if view}
  <div
    class="relative flex h-widget w-widget flex-col items-center overflow-hidden rounded-widget border border-white/30 bg-white/9 text-center shadow-[0_4px_30px_rgba(0,0,0,0.1)] backdrop-blur-[9.9px] *:shrink-0"
  >
    <h1
      class="line-clamp-2 px-2 pt-2 text-base leading-tight font-bold text-white"
      style="text-shadow: 1px 2px 4px #333"
    >
      {view.monitor.name}
    </h1>
    <div class="w-[calc(var(--width-widget)/1.15)]">
      <DialGauge scale={view.scale} value={view.mean} stale={widget.stale} label={view.label}>
        <div class={["flex flex-col items-center leading-[1.2]", widget.stale ? "text-gray-400" : "text-white"]}>
          <p class="text-2xl whitespace-nowrap">
            {view.value}{#if view.units}<span class="ml-0.5 text-[0.7rem]">{view.units}</span>{/if}
          </p>
          <p class="text-[0.8rem] whitespace-nowrap">{view.entry.label}</p>
        </div>
      </DialGauge>
    </div>
    <p class={["text-[0.7rem] leading-none", widget.stale ? "text-gray-400" : ""]}>as of {view.asOf}</p>
    <div class="mt-2 mb-2">
      <Guidelines entry={view.entry} level={view.level} asOf={view.asOf} stale={widget.stale} />
    </div>
    <p class="mb-2 text-[0.7rem]">
      Powered by
      <a href={`https://www.sjvair.com/monitor/${view.monitor.id}`} target="_blank">
        <img src={sjvairLogo} alt="SJVAir.com" class="inline h-[0.7rem] align-middle" />
      </a>
    </p>
  </div>
{/if}
