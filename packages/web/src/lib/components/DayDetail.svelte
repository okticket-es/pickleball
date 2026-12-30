<!-- un día de la evolución de la clasificación en una línea: cuál, cuántos partidos hubo y cuánto elo movieron -->
<script lang="ts">
  import type { RankStep } from '@pickleball/contracts';
  import { dayLabel } from '$lib/format';
  import * as m from '$lib/paraglide/messages';

  let { step }: { step: RankStep } = $props();
</script>

<strong>{dayLabel(step.playedAt)}</strong>
<span class="soft">· {m.rank_day_matches({ count: step.matches })} ·</span>
<strong>{m.elo_moved({ value: step.eloMoved })}</strong>

<style>
  strong {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .soft {
    color: var(--ink-soft);
  }
</style>
