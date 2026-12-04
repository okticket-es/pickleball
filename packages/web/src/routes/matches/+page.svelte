<!-- partidos de la temporada (pestaña): la actual con su progreso, las cerradas con su podio, y cada partido con su elo -->
<script lang="ts">
  import { FORMATS, parseSeason, type MatchDto } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import Delta from '$lib/components/Delta.svelte';
  import Fab from '$lib/components/Fab.svelte';
  import SeasonPicker from '$lib/components/SeasonPicker.svelte';
  import {
    daysLeft,
    dayMonth,
    formatLabel,
    nextSeasonStart,
    percent,
    seasonEnd,
    seasonLabel,
    when,
  } from '$lib/format';
  import * as m from '$lib/paraglide/messages';

  let { data } = $props();

  const PERCENT_DONE = 100;
  const season = $derived(data.seasons.find((s) => s.key === data.season)!);
  const progress = $derived.by(() => {
    const parsed = parseSeason(data.season);
    if (!parsed) return 0;
    const start = new Date(parsed.year, parsed.firstMonth - 1, 1).getTime();
    const end = nextSeasonStart(data.season).getTime();
    return Math.min(PERCENT_DONE, Math.max(0, ((Date.now() - start) / (end - start)) * PERCENT_DONE));
  });
  const podiums = $derived(FORMATS.map((f) => ({ format: f, rows: season.podium[f] })).filter((p) => p.rows.length));

  // ganaron y aun así perdieron elo: el resultado se quedó por debajo de lo esperado
  const upset = (match: MatchDto) => match.sides.find((s, i) => s.score > match.sides[1 - i]!.score && s.delta < 0);
</script>

<svelte:head><title>{m.nav_matches()} · {m.app_name()}</title></svelte:head>

<AppBar title={m.nav_matches()}>
  {#snippet actions()}<SeasonPicker seasons={data.seasons} value={data.season} />{/snippet}
</AppBar>

<main class="page">
  <div class="season card-navy">
    {#if season.current}
      <div class="season-head">
        <strong>{m.season_current({ season: seasonLabel(season.key) })}</strong>
        <span>{dayMonth(seasonEnd(season.key))}</span>
      </div>
      <span class="progress"><span style:width="{progress}%"></span></span>
      <span class="soft">
        {m.season_progress({
          days: daysLeft(season.key),
          count: season.matchCount,
          date: dayMonth(nextSeasonStart(season.key)),
        })}
      </span>
    {:else}
      <strong>{m.season_closed({ season: seasonLabel(season.key) })}</strong>
      {#each podiums as podium (podium.format)}
        <span class="soft">
          {formatLabel(podium.format)}:
          {podium.rows
            .map((r) => m.season_podium_place({ place: r.rank, name: r.player.shortName, rating: r.rating }))
            .join(' · ')}
        </span>
      {/each}
    {/if}
  </div>

  {#if data.matches.length === 0}
    <p class="empty">{m.matches_empty()}</p>
  {:else}
    <ul class="matches">
      {#each data.matches as match (match.id)}
        {@const surprise = upset(match)}
        <li class="card match">
          <div class="match-head">
            <span class="chip">{formatLabel(match.format)}</span>
            <span class="soft-ink">{when(match.playedAt)}</span>
          </div>
          {#each match.sides as side, i (i)}
            {@const won = side.score > match.sides[1 - i]!.score}
            <div class="side" class:won>
              <span class="names">{side.players.map((p) => p.shortName).join(' · ')}</span>
              <span class="num side-score">{side.score}</span>
              <Delta value={side.delta} />
            </div>
          {/each}
          {#if surprise}
            <span class="upset">{m.upset_note({ pct: percent(surprise.expected) })}</span>
          {/if}
          <div class="match-foot">
            <span>{m.recorded_by({ name: match.recordedBy.shortName })}</span>
            {#if match.canEdit}
              <a href="/matches/new?edit={match.id}&season={match.season}">{m.edit()}</a>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</main>

<Fab />

<style>
  .season {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .season strong {
    font-family: var(--font-title);
    font-size: 16px;
  }
  .season-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: 12px;
    color: var(--on-dark-soft);
  }
  .season-head strong {
    color: var(--paper);
  }
  .progress {
    height: 6px;
    border-radius: 6px;
    background: var(--navy-raised);
    overflow: hidden;
  }
  .progress span {
    display: block;
    height: 100%;
    background: var(--green);
  }
  .soft {
    font-size: 12px;
    color: var(--on-dark-soft);
  }
  .empty {
    margin: 16px 0;
    text-align: center;
    color: var(--ink-soft);
  }
  .matches {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .match {
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .match-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .chip {
    height: 20px;
    padding: 0 8px;
    border-radius: var(--radius-pill);
    background: var(--line);
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
  }
  .soft-ink {
    font-size: 12px;
    color: var(--ink-soft);
  }
  .side {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto 48px;
    gap: 10px;
    align-items: center;
    font-weight: 500;
  }
  .side :global(.delta) {
    text-align: right;
  }
  .side.won {
    font-weight: 800;
  }
  .names {
    font-size: 14px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .side-score {
    font-size: 16px;
    font-weight: inherit;
  }
  .upset {
    font-size: 11px;
    font-weight: 600;
    color: var(--red-ink);
  }
  .match-foot {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: var(--ink-soft);
  }
  .match-foot a {
    font-weight: 700;
    color: var(--green-ink);
  }
</style>
