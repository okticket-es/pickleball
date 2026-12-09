<!-- por qué un partido mueve el elo: lo que se esperaba del favorito, lo que contó el resultado y la cuenta. la usan
     la vista previa del formulario y el detalle de cada partido; el color del texto lo pone su contenedor -->
<script lang="ts">
  import { ELO_K, resultScore } from '@pickleball/contracts';
  import Delta from './Delta.svelte';
  import { decimal, percent } from '$lib/format';
  import * as m from '$lib/paraglide/messages';

  let {
    names,
    scores,
    expected1,
    delta1,
    dark = false,
  }: { names: [string, string]; scores: [number, number]; expected1: number; delta1: number; dark?: boolean } = $props();

  const favourite = $derived(expected1 >= 0.5 ? 0 : 1);
  const rival = $derived(favourite === 0 ? 1 : 0);
  const expected = $derived(favourite === 0 ? expected1 : 1 - expected1);
  const result = $derived(resultScore(scores[favourite], scores[rival]));
  const deltas = $derived([delta1, -delta1]);
</script>

<div class="breakdown">
  <span class="soft">
    {m.elo_preview({
      names: names[favourite],
      expected: percent(expected),
      score: `${scores[favourite]}–${scores[rival]}`,
      result: percent(result),
    })}
  </span>
  <span class="soft formula">
    {m.elo_formula({ k: ELO_K, result: decimal(result), expected: decimal(expected), name: names[favourite] })}
  </span>
  {#each names as name, i (i)}
    <span class="side"><Delta value={deltas[i]!} {dark} /> {name}</span>
  {/each}
</div>

<style>
  .breakdown {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .soft {
    font-size: 12px;
    font-weight: 600;
    color: var(--breakdown-soft, var(--ink-soft));
  }
  .formula {
    font-variant-numeric: tabular-nums;
  }
  .side {
    font-size: 14px;
    font-weight: 700;
  }
  .side :global(.delta) {
    font-size: 14px;
  }
</style>
