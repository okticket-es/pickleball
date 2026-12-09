<!-- cómo se calcula el elo (cuelga de la clasificación). los números salen de las mismas funciones que usa la api
     (@pickleball/contracts), así la explicación no puede desviarse del cálculo -->
<script lang="ts">
  import { ELO_BASE, ELO_K, eloDelta, expectedScore, resultScore } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import Delta from '$lib/components/Delta.svelte';
  import { percent } from '$lib/format';
  import * as m from '$lib/paraglide/messages';

  // el ejemplo con el que juan eligió la regla (t#803): dos parejas de 1164 y 1090 de media
  const EXAMPLE = { favourites: 1164, underdogs: 1090 };
  const GAP = 200;
  const SCORES: [number, number][] = [
    [7, 0],
    [7, 3],
    [7, 5],
    [9, 7],
    [5, 7],
    [0, 7],
  ];
  const [FULL, NARROW, LOSS] = [resultScore(7, 0), resultScore(7, 5), resultScore(5, 7)];

  const rows = SCORES.map(([own, rival]) => ({
    score: `${own}–${rival}`,
    delta: eloDelta(EXAMPLE.favourites, EXAMPLE.underdogs, own, rival),
  }));
</script>

<svelte:head><title>{m.elo_title()} · {m.app_name()}</title></svelte:head>

<AppBar title={m.elo_title()} back="/" />

<main class="page">
  <section class="card text">
    <p>{m.elo_intro({ base: ELO_BASE })}</p>
    <p>{m.elo_expected({ gap: GAP, pct: percent(expectedScore(ELO_BASE + GAP, ELO_BASE)) })}</p>
    <p>{m.elo_result({ full: percent(FULL), narrow: percent(NARROW), loss: percent(LOSS) })}</p>
    <p>{m.elo_change({ k: ELO_K })}</p>
    <p>{m.elo_recalc()}</p>
  </section>

  <section class="card example">
    <h2>
      {m.elo_example_title({
        favourites: EXAMPLE.favourites,
        underdogs: EXAMPLE.underdogs,
        pct: percent(expectedScore(EXAMPLE.favourites, EXAMPLE.underdogs)),
      })}
    </h2>
    <table>
      <thead>
        <tr>
          <th scope="col">{m.elo_example_score()}</th>
          <th scope="col">{m.elo_example_change()}</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as row (row.score)}
          <tr>
            <td class="num">{row.score}</td>
            <td><Delta value={row.delta} /></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
</main>

<style>
  .text {
    padding: 4px 16px;
  }
  .text p {
    margin: 12px 0;
    line-height: 1.5;
  }
  .example {
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  h2 {
    font-size: 15px;
    line-height: 1.35;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
  }
  th {
    text-align: left;
    font-size: 12px;
    font-weight: 700;
    color: var(--ink-soft);
    padding-bottom: 6px;
  }
  td {
    padding: 8px 0;
    border-top: 1px solid var(--line);
  }
  td :global(.delta) {
    font-size: 14px;
  }
</style>
