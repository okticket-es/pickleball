<!-- cómo se calcula el elo (cuelga de la clasificación). los números salen de la misma regla que usa la api
     (@pickleball/contracts, elo.ts), así la explicación no puede desviarse del cálculo. en escritorio, el texto a la
     izquierda y las tablas al lado -->
<script lang="ts">
  import {
    ABSENCE_GRACE_DAYS,
    ABSENCE_PENALTY,
    ELO_BASE,
    ELO_K,
    PARTNER_WEIGHT,
    TARGET_POINTS,
    WIN_BY,
    expectedScore,
    extraTimeFactor,
    marginMultiplier,
    matchElo,
  } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import Delta from '$lib/components/Delta.svelte';
  import PageHead from '$lib/components/PageHead.svelte';
  import { decimal, percent } from '$lib/format';
  import * as m from '$lib/paraglide/messages';

  // el ejemplo con el que juan fijó la regla (t#803): un fuerte y un flojo contra dos rivales del nivel de su media
  const EXAMPLE = { strong: 1300, weak: 900, rival: 1100 };
  const GAP = 200;
  const SCORES: [number, number][] = [
    [7, 5],
    [7, 3],
    [7, 0],
  ];

  // puntos del ganador por encima de TARGET_POINTS en la tabla de la prórroga (8–6, 9–7, 10–8, 12–10, 14–12)
  const EXTRA_POINTS = [1, 2, 3, 5, 7];

  const margins = Array.from({ length: TARGET_POINTS - WIN_BY + 1 }, (_, i) => WIN_BY + i).map((margin) => ({
    margin,
    factor: marginMultiplier(margin, 0),
  }));
  const extra = EXTRA_POINTS.map((points) => TARGET_POINTS + points).map((winner) => ({
    score: `${winner}–${winner - WIN_BY}`,
    factor: extraTimeFactor(winner),
  }));
  const rows = SCORES.map(([own, rival]) => {
    const { sides } = matchElo([EXAMPLE.strong, EXAMPLE.weak], [EXAMPLE.rival, EXAMPLE.rival], own, rival);
    return { score: `${own}–${rival}`, strong: sides[0].deltas[0]!, weak: sides[0].deltas[1]!, rival: sides[1].deltas[0]! };
  });
</script>

<svelte:head><title>{m.elo_title()} · {m.app_name()}</title></svelte:head>

<AppBar title={m.elo_title()} back="/" />

<main class="page">
  <PageHead title={m.elo_title()} back="/" />

  <div class="split">
  <section class="card text">
    <p>{m.elo_intro({ base: ELO_BASE })}</p>
    <p>{m.elo_expected({ partner: percent(PARTNER_WEIGHT), gap: GAP, pct: percent(expectedScore(ELO_BASE + GAP, ELO_BASE)) })}</p>
    <p>{m.elo_change({ k: ELO_K })}</p>
    <p>{m.elo_margin()}</p>
    <p>{m.elo_extra_time({ target: TARGET_POINTS, tie: TARGET_POINTS - 1, winBy: WIN_BY })}</p>
    <p>{m.elo_absence({ grace: ABSENCE_GRACE_DAYS, points: ABSENCE_PENALTY })}</p>
    <p>{m.elo_not_zero_sum()}</p>
    <p>{m.elo_recalc()}</p>
  </section>

  <div class="stack">
  <section class="card table-card">
    <h2>{m.elo_margin_title()}</h2>
    <table>
      <thead>
        <tr>
          <th scope="col">{m.elo_margin_col()}</th>
          <th scope="col">{m.elo_factor_col()}</th>
        </tr>
      </thead>
      <tbody>
        {#each margins as row (row.margin)}
          <tr>
            <td class="num">{row.margin}</td>
            <td class="num">×{decimal(row.factor)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>

  <section class="card table-card">
    <h2>{m.elo_extra_title({ target: TARGET_POINTS })}</h2>
    <table>
      <thead>
        <tr>
          <th scope="col">{m.elo_example_score()}</th>
          <th scope="col">{m.elo_factor_col()}</th>
        </tr>
      </thead>
      <tbody>
        {#each extra as row (row.score)}
          <tr>
            <td class="num">{row.score}</td>
            <td class="num">×{decimal(row.factor)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>

  <section class="card table-card">
    <h2>{m.elo_example_title({ strong: EXAMPLE.strong, weak: EXAMPLE.weak, rival: EXAMPLE.rival })}</h2>
    <table>
      <thead>
        <tr>
          <th scope="col">{m.elo_example_score()}</th>
          <th scope="col">{m.elo_example_strong()}</th>
          <th scope="col">{m.elo_example_weak()}</th>
          <th scope="col">{m.elo_example_rival()}</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as row (row.score)}
          <tr>
            <td class="num">{row.score}</td>
            <td><Delta value={row.strong} /></td>
            <td><Delta value={row.weak} /></td>
            <td><Delta value={row.rival} /></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
  </div>
  </div>
</main>

<style>
  .text {
    padding: 4px 16px;
  }
  .text p {
    margin: 12px 0;
    line-height: 1.5;
  }
  .table-card {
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
