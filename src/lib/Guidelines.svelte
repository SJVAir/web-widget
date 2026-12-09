<script lang="ts">
  import { readableColor, transparentize } from "color2k";
  import type { SJVAirEntryMeta } from "@sjvair/sdk/monitors/types";
  import type { ScaleLevel } from "@sjvair/sdk/meta/types";
  import CloseIcon from "./CloseIcon.svelte";

  interface Props {
    entry: SJVAirEntryMeta;
    level: ScaleLevel;
    asOf: string;
    stale: boolean;
  }

  const { entry, level, asOf, stale }: Props = $props();

  let open = $state(false);

  const color = $derived(level.color ?? "#d1d5db");
  const style = $derived(
    `background-color: ${transparentize(color, 0.05)}; color: ${readableColor(color)}; border: 4px solid ${color};`,
  );
</script>

<div>
  <button
    type="button"
    class="cursor-pointer rounded bg-light-blue p-2 font-[inherit] text-[13.3333px] text-white hover:brightness-95"
    style="text-shadow: 1px 2px 4px black"
    onclick={() => (open = true)}
  >
    Activity Guidelines
  </button>
  <div
    class={[
      "absolute top-0 left-0 h-widget w-widget overflow-auto rounded-widget text-left shadow-[0_4px_30px_rgba(0,0,0,0.1)] backdrop-blur-[9.9px] transition-all duration-300",
      !open && "invisible top-[350px] opacity-0",
    ]}
    {style}
    inert={!open}
  >
    <button
      type="button"
      class="absolute top-1 right-1 cursor-pointer border-none bg-transparent p-0 text-inherit"
      aria-label="Close"
      onclick={() => (open = false)}
    >
      <CloseIcon />
    </button>
    <div class="mt-8 flex flex-col gap-4 px-3 pb-3 text-sm">
      {#if stale}
        <p class="font-bold">as of {asOf}</p>
      {/if}
      {#if entry.school_guidelines}
        {#each entry.school_guidelines.activities as activity (activity.key)}
          <div class="flex flex-col gap-1">
            <p>
              <b>{activity.label}</b>{#if activity.duration}<span>{` (${activity.duration})`}</span>{/if}
            </p>
            {#each activity.levels[level.key] ?? [] as paragraph}
              <p>{paragraph}</p>
            {/each}
          </div>
        {/each}
      {:else}
        <p>{level.description}</p>
        {#if level.guidance}
          <p>{level.guidance}</p>
        {/if}
      {/if}
    </div>
  </div>
</div>
