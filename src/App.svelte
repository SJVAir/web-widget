<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { Widget } from "./lib/widget.svelte";
  import Gauge from "./lib/Gauge.svelte";
  import ErrorMessage from "./lib/ErrorMessage.svelte";

  const widget = new Widget();

  onMount(() => {
    void widget.start(window.location.href);
  });
  onDestroy(() => widget.stop());
</script>

<main>
  {#if widget.status === "loading"}
    <div class="flex h-widget w-widget items-center justify-center">
      <div
        class="size-[112px] animate-spin rounded-full border-12 border-[#f3f3f3] border-t-light-blue"
      ></div>
    </div>
  {:else if widget.status === "ready"}
    <Gauge {widget} />
  {:else if widget.status === "no-data"}
    <ErrorMessage message={widget.message ?? ""} monitor={widget.monitor} />
  {:else}
    <ErrorMessage message={widget.message ?? ""} />
  {/if}
</main>
