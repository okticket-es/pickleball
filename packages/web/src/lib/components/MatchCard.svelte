<!-- un partido: cada jugador con su avatar, su nombre (enlace a su perfil en esa temporada y modalidad) y su cambio de
     elo; el marcador; quién lo registró; y, al pedirlo, el cálculo. lo usan partidos y el perfil, que pasa `focus` para
     que su jugador enseñe además cómo le movió el partido en la clasificación. bajo el título de su día (`grouped`, partidos
     en escritorio) solo dice la hora -->
<script lang="ts">
  import type { MatchDto, MatchSideDto } from '@pickleball/contracts';
  import Avatar from './Avatar.svelte';
  import Delta from './Delta.svelte';
  import EloBreakdown, { type BreakdownSide } from './EloBreakdown.svelte';
  import { clock, dayLabel, ordinal, when } from '$lib/format';
  import * as m from '$lib/paraglide/messages';

  let {
    match,
    highlighted = false,
    focus,
    grouped = false,
  }: { match: MatchDto; highlighted?: boolean; focus?: number; grouped?: boolean } = $props();

  let explained = $state(false);

  const profileHref = (id: number) => `/players/${id}?season=${match.season}&format=${match.format}`;
  const toBreakdown = (side: MatchSideDto): BreakdownSide => ({ ...side, names: side.players.map((p) => p.shortName) });
  const breakdown = $derived<[BreakdownSide, BreakdownSide]>([toBreakdown(match.sides[0]), toBreakdown(match.sides[1])]);
  // el puesto del jugador del perfil antes y después del partido
  const rank = $derived.by(() => {
    const side = match.sides.find((s) => s.players.some((p) => p.id === focus));
    const index = side?.players.findIndex((p) => p.id === focus) ?? -1;
    return side && index >= 0 ? { before: side.rankBefore[index] ?? null, after: side.rankAfter[index]! } : null;
  });
</script>

<article class="card match" id="match-{match.id}" class:highlighted>
  <div class="top">
    <span class="when">
      {#if grouped}<span class="mobile-only">{`${dayLabel(match.playedAt)}, `}</span>{clock(match.playedAt)}{:else}{when(match.playedAt)}{/if}
    </span>
    {#if rank}
      <span class="rank-move" class:up={rank.before !== null && rank.after < rank.before} class:down={rank.before !== null && rank.after > rank.before}>
        {rank.before === null
          ? m.rank_enter({ rank: ordinal(rank.after) })
          : rank.before === rank.after
            ? ordinal(rank.after)
            : `${ordinal(rank.before)} → ${ordinal(rank.after)}`}
      </span>
    {/if}
  </div>
  {#each match.sides as side, i (i)}
    {@const won = side.score > match.sides[i === 0 ? 1 : 0].score}
    <div class="side" class:won>
      <ul class="players">
        {#each side.players as player, j (player.id)}
          <li>
            <a href={profileHref(player.id)} class="player">
              <Avatar {player} size={24} />
              <span class="name">{player.shortName}</span>
            </a>
            <Delta value={side.deltas[j]!} />
          </li>
        {/each}
      </ul>
      <span class="num score">{side.score}</span>
    </div>
  {/each}
  <div class="foot">
    <span>{m.recorded_by({ name: match.recordedBy.shortName })}</span>
    <span class="actions">
      <button type="button" aria-expanded={explained} onclick={() => (explained = !explained)}>
        {explained ? m.hide_calculation() : m.show_calculation()}
      </button>
      {#if match.canEdit}
        <a href="/matches/new?edit={match.id}&season={match.season}">{m.edit()}</a>
      {/if}
    </span>
  </div>
  {#if explained}
    <div class="explain">
      <EloBreakdown sides={breakdown} multiplier={match.multiplier} />
      <a href="/elo">{m.elo_how()}</a>
    </div>
  {/if}
</article>

<style>
  .match {
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  /* el salto desde la curva de elo (#match-12) para por debajo de la cabecera fija y marca la tarjeta */
  .match {
    scroll-margin-top: calc(var(--appbar-h) + var(--safe-top) + 12px);
  }
  .match.highlighted,
  .match:target {
    box-shadow: inset 0 0 0 2px var(--green-line), var(--shadow-card);
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .when {
    font-size: 12px;
    color: var(--ink-soft);
  }
  .side {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 10px;
    align-items: center;
    font-weight: 500;
  }
  .side.won {
    font-weight: 800;
  }
  .players {
    list-style: none;
    margin: 0;
    padding: 0;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
  }
  .players li {
    display: flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
  }
  .player {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    font-size: 14px;
    font-weight: inherit;
  }
  .rank-move {
    padding: 1px 7px;
    border-radius: var(--radius-pill);
    background: var(--mist);
    color: var(--ink-soft);
    font-size: 12px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .rank-move.up {
    color: var(--green-ink);
  }
  .rank-move.down {
    color: var(--red-ink);
  }
  .player:hover .name {
    text-decoration: underline;
  }
  .score {
    font-size: 16px;
    font-weight: inherit;
  }
  .foot {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: var(--ink-soft);
  }
  .actions {
    display: flex;
    gap: 14px;
  }
  .foot a,
  .foot button,
  .explain a {
    border: 0;
    padding: 0;
    background: none;
    font-size: 11px;
    font-weight: 700;
    color: var(--green-ink);
  }
  .explain {
    padding: 10px 12px;
    border-radius: var(--radius-s);
    background: var(--mist);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
</style>
