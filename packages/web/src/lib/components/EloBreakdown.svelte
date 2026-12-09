<!-- por qué un partido mueve el elo de cada jugador: el factor del margen y, por jugador, su elo de antes, lo que
     esperaba y su cambio. la usan la vista previa del formulario y el detalle de cada partido; el color del texto lo
     pone su contenedor (--breakdown-soft) -->
<script lang="ts">
  import { ELO_K } from '@pickleball/contracts';
  import Delta from './Delta.svelte';
  import { decimal, percent } from '$lib/format';
  import * as m from '$lib/paraglide/messages';

  export interface BreakdownSide {
    names: string[];
    score: number;
    before: number[];
    expected: number[];
    deltas: number[];
  }

  let { sides, multiplier, dark = false }: { sides: [BreakdownSide, BreakdownSide]; multiplier: number; dark?: boolean } =
    $props();

  const winner = $derived(sides[0].score > sides[1].score ? 0 : 1);
  const score = $derived(`${sides[winner].score}–${sides[winner === 0 ? 1 : 0].score}`);
</script>

<div class="breakdown">
  <span class="soft">{m.elo_margin_factor({ score, factor: decimal(multiplier) })}</span>
  {#each sides as side, s (s)}
    {#each side.names as name, i (i)}
      <span class="player">
        <Delta value={side.deltas[i]!} {dark} />
        <span>{m.elo_player_line({ name, rating: side.before[i]!, pct: percent(side.expected[i]!) })}</span>
      </span>
    {/each}
  {/each}
  <span class="soft">{m.elo_formula({ k: ELO_K, factor: decimal(multiplier) })}</span>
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
  .player {
    display: grid;
    grid-template-columns: 52px minmax(0, 1fr);
    align-items: baseline;
    font-size: 13px;
    font-weight: 600;
  }
  .player :global(.delta) {
    font-size: 14px;
  }
</style>
