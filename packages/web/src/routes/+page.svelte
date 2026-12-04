<!-- clasificación de la temporada: podio, el resto por elo con su cambio de la semana y el botón de registrar -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { FORMAT, type Format, type StandingRow } from '@pickleball/contracts';
  import Avatar from '$lib/components/Avatar.svelte';
  import Delta from '$lib/components/Delta.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import { dayMonth, seasonEnd, seasonLabel, winRate } from '$lib/format';
  import * as m from '$lib/paraglide/messages';

  let { data } = $props();

  const PODIUM_ORDER = [1, 0, 2];
  const PODIUM_LOOK = [
    { size: 64, block: 82, first: true },
    { size: 52, block: 58, first: false },
    { size: 52, block: 42, first: false },
  ];

  const standings = $derived(data.standings);
  const current = $derived(data.seasons.find((s) => s.key === standings.season)?.current ?? false);
  const podium = $derived(
    PODIUM_ORDER.map((i) => ({ row: standings.rows[i], look: PODIUM_LOOK[i]! })).filter(
      (p): p is { row: StandingRow; look: (typeof PODIUM_LOOK)[number] } => p.row !== undefined,
    ),
  );
  const rest = $derived(standings.rows.slice(PODIUM_LOOK.length));

  function navigate(changes: Record<string, string>) {
    const url = new URL(page.url);
    Object.entries(changes).forEach(([k, v]) => url.searchParams.set(k, v));
    goto(url, { replaceState: true, keepFocus: true, noScroll: true });
  }
</script>

<svelte:head><title>{m.standings_title()} · {m.app_name()}</title></svelte:head>

<header>
  <div class="bar">
    <div class="brand">
      <img src="/logo-on-dark.svg" alt="Okticket" />
      <span class="divider"></span>
      <span class="name">{m.app_name()}</span>
    </div>
    <label class="season">
      <span class="visually-hidden">{m.season_picker()}</span>
      <select value={standings.season} onchange={(e) => navigate({ season: e.currentTarget.value })}>
        {#each data.seasons as season (season.key)}
          <option value={season.key}>{seasonLabel(season.key)}</option>
        {/each}
      </select>
      <Icon name="chevron" size={14} stroke={2.4} />
    </label>
  </div>
  <Segmented
    dark
    label={m.format_label()}
    value={standings.format}
    onchange={(format: Format) => navigate({ format })}
    options={[
      { value: FORMAT.doubles, label: m.format_doubles() },
      { value: FORMAT.singles, label: m.format_singles() },
    ]}
  />
  {#if podium.length}
    <ol class="podium">
      {#each podium as { row, look } (row.player.id)}
        <li>
          <a href="/players/{row.player.id}?season={standings.season}&format={standings.format}">
            {#if look.first}<span class="crown"><Icon name="crown" size={22} /></span>{/if}
            <Avatar player={row.player} size={look.size} ring={look.first ? 'var(--green)' : 'var(--violet)'} />
            <span class="podium-name">{row.player.shortName}</span>
            <span class="num podium-elo">{row.rating}</span>
            <span class="block num" class:first={look.first} style:height="{look.block}px">{row.rank}</span>
          </a>
        </li>
      {/each}
    </ol>
  {/if}
</header>

<section>
  <div class="heading">
    <h1>{m.standings_title()}</h1>
    <span class="meta">
      {current
        ? m.standings_meta({ date: dayMonth(seasonEnd(standings.season)), count: standings.matchCount })
        : m.standings_meta_closed({ count: standings.matchCount })}
    </span>
  </div>

  {#if standings.rows.length === 0}
    <div class="empty card">
      <p>{m.standings_empty()}</p>
      <a href="/matches/new">{m.standings_empty_cta()}</a>
    </div>
  {:else}
    <ol class="rows">
      {#each rest as row (row.player.id)}
        <li>
          <a
            class="row card"
            class:me={row.player.id === data.me?.id}
            href="/players/{row.player.id}?season={standings.season}&format={standings.format}"
          >
            <span class="rank num">{row.rank}</span>
            <Avatar player={row.player} />
            <span class="who">
              <span class="row-name">{row.player.shortName}</span>
              <span class="record">{row.wins}–{row.losses} · {winRate(row.wins, row.losses)}</span>
            </span>
            <span class="score">
              <span class="num row-elo">{row.rating}</span>
              <span title={m.standings_recent_hint()}><Delta value={row.recentDelta} /></span>
            </span>
          </a>
        </li>
      {/each}
    </ol>
  {/if}
</section>

<a href="/matches/new" class="fab">
  <Icon name="plus" size={20} stroke={2.6} />
  {m.log_match()}
</a>

<style>
  header {
    padding: var(--safe-top) var(--gutter) 20px;
    background: var(--navy);
    color: var(--paper);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .bar {
    height: 60px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .brand img {
    height: 24px;
  }
  .divider {
    width: 1px;
    height: 20px;
    background: var(--violet);
  }
  .name {
    font-family: var(--font-title);
    font-weight: 700;
    font-size: 18px;
  }
  .season {
    position: relative;
    display: flex;
    align-items: center;
  }
  .season select {
    appearance: none;
    height: 36px;
    padding: 0 32px 0 14px;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--navy-raised);
    color: var(--paper);
    font-size: 13px;
    font-weight: 600;
  }
  .season :global(svg) {
    position: absolute;
    right: 12px;
    pointer-events: none;
  }
  .podium {
    list-style: none;
    margin: 22px 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    align-items: end;
  }
  .podium a {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }
  .crown {
    color: var(--green);
  }
  .podium-name {
    font-weight: 600;
    font-size: 13px;
    white-space: nowrap;
  }
  .podium-elo {
    font-size: 20px;
  }
  .block {
    width: 100%;
    display: grid;
    place-items: center;
    border-radius: 12px 12px 0 0;
    background: var(--navy-raised);
    font-size: 22px;
  }
  .block.first {
    background: var(--green);
    color: var(--ink);
  }
  section {
    padding: 14px 12px 0;
  }
  .heading {
    padding: 0 4px;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }
  .heading h1 {
    font-size: 20px;
  }
  .meta {
    font-size: 12px;
    color: var(--ink-soft);
    text-align: right;
  }
  .rows {
    list-style: none;
    margin: 10px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 12px;
  }
  .row.me {
    background: var(--green-wash);
  }
  .rank {
    width: 18px;
    text-align: right;
    font-size: 14px;
    font-weight: 700;
    color: var(--ink-soft);
  }
  .who {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .row-name {
    font-weight: 700;
  }
  .record {
    font-size: 12px;
    color: var(--ink-soft);
    font-variant-numeric: tabular-nums;
  }
  .score {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
  }
  .row-elo {
    font-size: 17px;
  }
  .empty {
    margin-top: 10px;
    padding: 24px 16px;
    text-align: center;
  }
  .empty p {
    margin: 0 0 8px;
    color: var(--ink-soft);
  }
  .empty a {
    font-weight: 700;
    color: var(--green-ink);
  }
  .fab {
    position: fixed;
    right: max(var(--gutter), calc((100vw - var(--page-max)) / 2 + var(--gutter)));
    bottom: calc(var(--tabbar-h) + var(--safe-bottom) + 16px);
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 52px;
    padding: 0 20px;
    border-radius: var(--radius-pill);
    background: var(--green);
    color: var(--ink);
    font-weight: 700;
    box-shadow: var(--shadow-float);
  }
</style>
