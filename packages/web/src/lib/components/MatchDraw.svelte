<!-- sorteo de partidos (contracts/draw.ts): se marcan los presentes y se sortea la ronda más igualada posible, con azar
     (descansa antes quien más partidos lleva hoy).
     cada partido enseña en qué lado de la pista juega cada equipo (el favorito en el pequeño) y su probabilidad de ganar
     con el elo de ahora (la misma que el marcador a 0–0); tocarlo lo empieza. presentes y ronda se guardan: tras jugar un partido se vuelve a por el siguiente -->
<script lang="ts">
  import {
    drawMatches,
    PLAYERS_PER_SIDE,
    sideChance,
    SMALL_SIDE,
    type DrawnMatch,
    type Format,
    type RosterPlayerDto,
  } from '@pickleball/contracts';
  import Avatar from './Avatar.svelte';
  import RosterChips from './RosterChips.svelte';
  import { drawStore } from '$lib/draw-store';
  import { joinNames, listNames, percent } from '$lib/format';
  import { ratingsOf, type Ratings } from '$lib/ratings';
  import * as m from '$lib/paraglide/messages';

  let {
    players,
    format,
    ratings,
    me,
    onstart,
  }: { players: RosterPlayerDto[]; format: Format; ratings: Ratings; me: number; onstart: (match: DrawnMatch) => void } = $props();

  // quien sortea está presente por defecto; lo guardado manda
  // svelte-ignore state_referenced_locally
  const stored = drawStore.load() ?? { pool: [me], round: null };
  let pool = $state(stored.pool);
  let round = $state(stored.round);

  const byId = $derived(new Map(players.map((p) => [p.id, p])));
  const present = $derived(new Set(pool));
  const enough = $derived(pool.length >= 2 * PLAYERS_PER_SIDE[format]);
  const shown = $derived(round?.format === format ? round : null);
  const names = (ids: number[]) => ids.flatMap((id) => byId.get(id)?.shortName ?? []);
  const chanceOf = (match: DrawnMatch) => {
    const [one, two] = ratingsOf(ratings, format, match);
    return sideChance(one!, two!);
  };

  function toggle(id: number) {
    pool = present.has(id) ? pool.filter((p) => p !== id) : [...pool, id];
    drawStore.save({ pool, round });
  }

  function draw() {
    const [rated] = ratingsOf(ratings, format, [pool]);
    const played = (id: number) => byId.get(id)?.playedToday ?? 0;
    round = { format, ...drawMatches(pool.map((id, i) => ({ id, rating: rated![i]!, played: played(id) })), format) };
    drawStore.save({ pool, round });
  }
</script>

<div class="draw">
  <span class="label">{m.draw_pool({ count: pool.length })}</span>
  <RosterChips {players} selected={present} onpick={toggle} />
  <button type="button" class="secondary" disabled={!enough} onclick={draw}>{shown ? m.draw_again() : m.setup_draw()}</button>

  {#if shown}
    {#each shown.matches as match (match.flat().join())}
      {@const chance = chanceOf(match)}
      <button
        type="button"
        class="match"
        aria-label={m.draw_start_match({ one: joinNames(names(match[0])), two: joinNames(names(match[1])) })}
        onclick={() => onstart(match)}
      >
        {#each match as side, s (s)}
          <span class="side">
            <span class="avatars">
              {#each side as id (id)}
                {@const player = byId.get(id)}
                {#if player}<Avatar {player} size={24} />{/if}
              {/each}
            </span>
            <span class="who">
              <span class="names">{joinNames(names(side))}</span>
              <span class="court-side">{s === SMALL_SIDE ? m.draw_side_small() : m.draw_side_big()}</span>
            </span>
            <span class="chance">{percent(s === 0 ? chance : 1 - chance)}</span>
          </span>
        {/each}
        <span class="go">{m.scorer_start()} ›</span>
      </button>
    {/each}
    {#if shown.bench.length}
      <p class="bench">{m.draw_bench({ names: listNames(names(shown.bench)) })}</p>
    {/if}
  {/if}
</div>

<style>
  .draw {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .label {
    font-size: 12px;
    font-weight: 700;
    color: var(--ink-soft);
  }
  .secondary {
    height: 44px;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--paper);
    color: var(--ink);
    box-shadow: var(--shadow-card);
    font-weight: 700;
  }
  .secondary:disabled {
    opacity: 0.5;
  }
  .match {
    border: 0;
    border-radius: var(--radius-m);
    padding: 10px 12px;
    background: var(--paper);
    box-shadow: var(--shadow-card);
    color: var(--ink);
    display: flex;
    flex-direction: column;
    gap: 6px;
    text-align: left;
  }
  .match:active {
    box-shadow: inset 0 0 0 2px var(--green-line);
  }
  .side {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    font-weight: 600;
  }
  .avatars {
    display: flex;
    flex: none;
  }
  .avatars > :global(* + *) {
    margin-left: -6px;
  }
  .who {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .court-side {
    font-size: 12px;
    font-weight: 600;
    color: var(--ink-soft);
  }
  .names {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chance {
    font-variant-numeric: tabular-nums;
    color: var(--ink-soft);
  }
  .go {
    align-self: flex-end;
    font-size: 13px;
    font-weight: 700;
    color: var(--green-ink);
  }
  .bench {
    margin: 0;
    font-size: 13px;
    color: var(--ink-soft);
  }
</style>
