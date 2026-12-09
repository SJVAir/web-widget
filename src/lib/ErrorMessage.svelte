<script lang="ts">
  import type { MonitorDetails } from "@sjvair/sdk/monitors/types";
  import sjvairLogo from "../assets/sjvair.svg";

  interface Props {
    message: string;
    monitor?: MonitorDetails | null;
  }

  const { message, monitor = null }: Props = $props();
</script>

<div
  class="flex h-widget w-widget flex-col items-center justify-center gap-3 overflow-hidden rounded-widget border border-black/12 bg-white/88 px-3 text-center text-gray-900 shadow-[0_4px_30px_rgba(0,0,0,0.1)] backdrop-blur-[9.9px]"
>
  {#if monitor}
    <h1 class="text-base font-bold">
      {monitor.name}
    </h1>
  {:else}
    <h1 class="text-[1.2rem] leading-none font-bold">Error:</h1>
  {/if}
  <p class="max-w-full text-sm break-words">{message}</p>
  {#if monitor}
    <p class="text-[0.7rem]">
      Powered by
      <a href={`https://www.sjvair.com/monitor/${monitor.id}`} target="_blank">
        <img src={sjvairLogo} alt="SJVAir.com" class="inline h-[0.7rem] align-middle" />
      </a>
    </p>
  {/if}
</div>
