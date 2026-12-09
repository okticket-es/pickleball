<!-- partidos de la temporada (pestaña): la actual con su progreso, las cerradas con su podio, y cada partido con su elo -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { FORMATS, parseSeason, type MatchDto } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import Delta from '$lib/components/Delta.svelte';
  import EloBreakdown from '$lib/components/EloBreakdown.svelte';
  import Toast from '$lib/components/Toast.svelte';
  import Fab from '$lib/components/Fab.svelte';
  import SeasonPicker from '$lib/components/SeasonPicker.svelte';
  import {
    daysLeft,
    dayMonth,
    firstNames,
    formatLabel,
    nextSeasonStart,
    percent,
    seasonEnd,
    seasonLabel,
    signedDelta,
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

  // recién guardado (?saved=12, desde el formulario o el marcador): aviso con lo que movió y la tarjeta resaltada.
  // el parámetro se quita de la url sin recargar, para que volver o recargar no lo repita
  const savedId = Number(page.url.searchParams.get('saved')) || null;
  let toastOpen = $state(savedId !== null);
  let explained = $state<number | null>(null);
  const saved = $derived(data.matches.find((match) => match.id === savedId));
  const sideNames = (match: MatchDto): [string, string] => [
    firstNames(match.sides[0].players.map((p) => p.name)),
    firstNames(match.sides[1].players.map((p) => p.name)),
  ];

  onMount(() => {
    if (savedId === null) return;
    document.getElementById(`match-${savedId}`)?.scrollIntoView({ block: 'center' });
    const url = new URL(page.url);
    url.searchParams.delete('saved');
    replaceState(url, page.state);
  });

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
        <li class="card match" id="match-{match.id}" class:just-saved={match.id === savedId}>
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
            <span class="foot-actions">
              <button
                type="button"
                aria-expanded={explained === match.id}
                onclick={() => (explained = explained === match.id ? null : match.id)}
              >
                {explained === match.id ? m.hide_calculation() : m.show_calculation()}
              </button>
              {#if match.canEdit}
                <a href="/matches/new?edit={match.id}&season={match.season}">{m.edit()}</a>
              {/if}
            </span>
          </div>
          {#if explained === match.id}
            <div class="explain">
              <EloBreakdown
                names={sideNames(match)}
                scores={[match.sides[0].score, match.sides[1].score]}
                expected1={match.sides[0].expected}
                delta1={match.sides[0].delta}
              />
              <a href="/elo">{m.elo_how()}</a>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</main>

<Fab />

{#if toastOpen && saved}
  <Toast ondone={() => (toastOpen = false)}>
    <strong>{m.match_saved()}</strong>
    <span>{sideNames(saved).map((name, i) => `${signedDelta(saved.sides[i]!.delta)} ${name}`).join(' · ')}</span>
  </Toast>
{/if}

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
  .match.just-saved {
    box-shadow: inset 0 0 0 2px var(--green-line), var(--shadow-card);
  }
  .foot-actions {
    display: flex;
    gap: 14px;
  }
  .match-foot a,
  .match-foot button,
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
