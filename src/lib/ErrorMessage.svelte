<script lang="ts">
  import type { MonitorDetails } from "@sjvair/sdk/monitors/types";
  import sjvairLogo from "../assets/sjvair.svg";

  interface Props {
    message: string;
    monitor?: MonitorDetails | null;
  }

  const { message, monitor = null }: Props = $props();
</script>

<div class="flex h-widget w-widget flex-col items-center justify-center gap-3 text-center">
  {#if monitor}
    <h1 class="text-base font-bold text-white" style="text-shadow: 1px 2px 4px #333">
      {monitor.name}
    </h1>
  {:else}
    <h1 class="text-[1.2rem] leading-none font-bold">Error:</h1>
  {/if}
  <p class="text-sm">{message}</p>
  {#if monitor}
    <p class="text-[0.7rem]">
      Powered by
      <a href={`https://www.sjvair.com/monitor/${monitor.id}`} target="_blank">
        <img src={sjvairLogo} alt="SJVAir.com" class="inline h-[0.7rem] align-middle" />
      </a>
    </p>
  {/if}
</div>
