<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Scale } from "@sjvair/sdk/meta/types";
  import { gaugeFraction, zoneAngles } from "./scale";

  interface Props {
    scale: Scale;
    value: number;
    stale: boolean;
    label: string;
    children?: Snippet;
  }

  const { scale, value, stale, label, children }: Props = $props();

  const CENTER = 200;
  const RADIUS = 150;
  const STALE_GREY = "#9ca3af";
  const NO_COLOR_GREY = "#d1d5db";

  const point = (degrees: number): string => {
    const rad = (degrees * Math.PI) / 180;
    const x = CENTER + RADIUS * Math.cos(rad);
    const y = CENTER + RADIUS * Math.sin(rad);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  };

  const zones = $derived(
    zoneAngles(scale.levels.length).map(({ start, end }, i) => ({
      d: `M ${point(start)} A ${RADIUS} ${RADIUS} 0 ${end - start > 180 ? 1 : 0} 1 ${point(end)}`,
      color: stale ? STALE_GREY : (scale.levels[i].color ?? NO_COLOR_GREY),
    })),
  );

  // Needle rotates from 225 (dial start) across the 270 degree sweep.
  const needleRotation = $derived(225 + gaugeFraction(scale, value) * 270);
</script>

<div class="relative inline-block w-full">
  <svg
    width="100%"
    viewBox="0 0 400 400"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label={label}
  >
    {#each zones as zone}
      <path d={zone.d} fill="none" stroke={zone.color} stroke-width="32" stroke-linecap="butt" />
    {/each}

    <g transform={`rotate(${needleRotation}, ${CENTER}, ${CENTER})`}>
      <polygon points="200,80 196,200 204,200" fill={stale ? STALE_GREY : "#111"} />
    </g>
    <circle cx={CENTER} cy={CENTER} r="10" fill={stale ? STALE_GREY : "#222"} />

    <!-- Blue display element, drawn last so it sits on top -->
    <path
      d="M 82.7 317.3 Q 200 420 317.3 317.3 L 294.7 294.7 Q 200 240 105.3 294.7 Z"
      fill="rgb(28,68,130)"
    />
  </svg>

  {#if children}
    <!-- Centred over the display element (y is 322/400 of the SVG height, a little below the panel centre so wide values clear its curved top) -->
    <div
      class="pointer-events-none absolute top-[80.5%] left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
    >
      {@render children()}
    </div>
  {/if}
</div>
