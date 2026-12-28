<!-- partidos de la temporada (pestaña), de dobles o de individual: la temporada con su progreso o su podio, y cada
     partido (MatchCard) con sus jugadores enlazados y lo que movió el elo. en escritorio van en rejilla, bajo el título
     de su día (juan, 28/12) -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { FORMAT, FORMATS, parseSeason, type Format, type MatchDto } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import MatchCard from '$lib/components/MatchCard.svelte';
  import PageHead from '$lib/components/PageHead.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import Toast from '$lib/components/Toast.svelte';
  import Fab from '$lib/components/Fab.svelte';
  import SeasonPicker from '$lib/components/SeasonPicker.svelte';
  import {
    daysLeft,
    dayLabel,
    dayMonth,
    formatLabel,
    nextSeasonStart,
    seasonEnd,
    seasonLabel,
    signedDelta,
    startOfDay,
  } from '$lib/format';
  import { getLocale } from '$lib/paraglide/runtime';
  import { setSearchParams } from '$lib/url-params';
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
  // los partidos llegan del último al primero: cada día natural, seguido
  const days = $derived.by(() => {
    const groups: { day: number; matches: MatchDto[] }[] = [];
    data.matches.forEach((match) => {
      const day = startOfDay(match.playedAt);
      const last = groups.at(-1);
      if (last?.day === day) last.matches.push(match);
      else groups.push({ day, matches: [match] });
    });
    return groups;
  });
  const podiums = $derived(FORMATS.map((f) => ({ format: f, rows: season.podium[f] })).filter((p) => p.rows.length));

  // recién guardado (?saved=12, desde el formulario o el marcador): aviso con lo que movió y la tarjeta resaltada.
  // el parámetro se quita de la url sin recargar, para que volver o recargar no lo repita
  const savedId = Number(page.url.searchParams.get('saved')) || null;
  let toastOpen = $state(savedId !== null);
  const saved = $derived(data.matches.find((match) => match.id === savedId));
  // la revancha: el formulario con los mismos equipos, para apuntar su resultado
  const rematchHref = (match: MatchDto) =>
    `/matches/new?${new URLSearchParams({
      format: match.format,
      side1: match.sides[0].players.map((p) => p.id).join(','),
      side2: match.sides[1].players.map((p) => p.id).join(','),
    })}`;
  const firstName = (name: string) => name.split(' ')[0] ?? name;

  onMount(() => {
    if (savedId === null) return;
    document.getElementById(`match-${savedId}`)?.scrollIntoView({ block: 'center' });
    const url = new URL(page.url);
    url.searchParams.delete('saved');
    replaceState(url, page.state);
  });

</script>

<svelte:head><title>{m.nav_matches()} · {m.app_name()}</title></svelte:head>

<AppBar title={m.nav_matches()}>
  {#snippet actions()}<SeasonPicker seasons={data.seasons} value={data.season} />{/snippet}
</AppBar>

<main class="page">
  <PageHead title={m.nav_matches()}>
    {#snippet actions()}
      <Segmented
        label={m.format_label()}
        value={data.format}
        onchange={(format: Format) => setSearchParams({ format })}
        options={[
          { value: FORMAT.doubles, label: m.format_doubles() },
          { value: FORMAT.singles, label: m.format_singles() },
        ]}
      />
    {/snippet}
  </PageHead>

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
          count: data.matches.length,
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
    <p class="empty">{m.matches_empty({ format: formatLabel(data.format).toLocaleLowerCase(getLocale()) })}</p>
  {:else}
    <div class="days">
      {#each days as { day, matches } (day)}
        <section class="day">
          <h2 class="day-title desktop-only">
            {dayLabel(day)} <span class="day-count">· {m.rank_day_matches({ count: matches.length })}</span>
          </h2>
          <ul class="matches">
            {#each matches as match (match.id)}
              <li><MatchCard {match} highlighted={match.id === savedId} grouped /></li>
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  {/if}
</main>

<Fab />

{#if toastOpen && saved}
  <Toast ondone={() => (toastOpen = false)}>
    <strong>{m.match_saved()}</strong>
    {#each saved.sides as side, s (s)}
      <span>{side.players.map((p, j) => `${signedDelta(side.deltas[j]!)} ${firstName(p.name)}`).join(' · ')}</span>
    {/each}
    {#snippet action()}<a href={rematchHref(saved)}>{m.rematch()} ›</a>{/snippet}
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
  .days {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .matches {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  /* en el móvil, un día tras otro con el mismo hueco: los días no se ven */
  .day {
    display: contents;
  }
  @media (min-width: 1024px) {
    .days {
      gap: 24px;
    }
    .day {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .day-title {
      font-size: 16px;
    }
    .day-title::first-letter {
      text-transform: uppercase;
    }
    .day-count {
      font-family: var(--font-body);
      font-size: 13px;
      font-weight: 600;
      color: var(--ink-soft);
    }
    .matches {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 12px;
      align-items: start;
    }
  }
</style>
