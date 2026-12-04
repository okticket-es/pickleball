<!-- perfil de temporada: elo, balance y racha, la curva de elo, cara a cara y compañeros -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { FORMAT, type Format } from '@pickleball/contracts';
  import Avatar from '$lib/components/Avatar.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import { api } from '$lib/api';
  import { formatLabel, relativeDay, seasonLabel, signedDelta, winRate } from '$lib/format';
  import { getLocale } from '$lib/paraglide/runtime';
  import * as m from '$lib/paraglide/messages';

  let { data } = $props();

  const CHART = { width: 326, height: 76, pad: 6 };
  type Tab = 'h2h' | 'partners';
  let tab = $state<Tab>('h2h');

  const p = $derived(data.profile);
  const mine = $derived(p.player.id === data.me?.id);
  const formatName = $derived(formatLabel(p.format).toLocaleLowerCase(getLocale()));
  const streak = $derived(
    p.streak > 0 ? m.streak_wins({ n: p.streak }) : p.streak < 0 ? m.streak_losses({ n: -p.streak }) : '—',
  );

  const chart = $derived.by(() => {
    const [lo, hi] = [Math.min(...p.series), Math.max(...p.series)];
    const span = hi - lo || 1;
    const x = (i: number) => (p.series.length > 1 ? (i * CHART.width) / (p.series.length - 1) : CHART.width / 2);
    const y = (v: number) => CHART.height - CHART.pad - ((v - lo) * (CHART.height - 2 * CHART.pad)) / span;
    const points = p.series.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    return {
      line: points.join(' '),
      area: `0,${CHART.height} ${points.join(' ')} ${CHART.width},${CHART.height}`,
      base: y(p.series[0]!).toFixed(1),
      last: { x: x(p.series.length - 1).toFixed(1), y: y(p.rating).toFixed(1) },
      change: p.rating - p.series[0]!,
    };
  });

  function setFormat(format: Format) {
    const url = new URL(page.url);
    url.searchParams.set('format', format);
    goto(url, { replaceState: true, keepFocus: true, noScroll: true });
  }

  async function logout() {
    await api.logout();
    location.assign('/login');
  }
</script>

<svelte:head><title>{p.player.name} · {m.app_name()}</title></svelte:head>

<header>
  <div class="bar">
    <a href="/" aria-label={m.back()} class="back"><Icon name="back" /></a>
    <span class="season">{seasonLabel(p.season)}</span>
  </div>
  <div class="who">
    <Avatar player={p.player} size={64} ring="var(--green)" />
    <div>
      <h1>{p.player.name}</h1>
      <span class="sub">
        {p.rank ? m.profile_rank({ rank: p.rank, count: p.playerCount, format: formatName }) : m.profile_unranked({ format: formatName })}
      </span>
    </div>
  </div>
</header>

<div class="body">
  <Segmented
    label={m.format_label()}
    value={p.format}
    onchange={setFormat}
    options={[
      { value: FORMAT.doubles, label: m.format_doubles() },
      { value: FORMAT.singles, label: m.format_singles() },
    ]}
  />

  <div class="tiles">
    <div class="card tile">
      <span class="label">{m.tile_elo()}</span>
      <span class="num value">{p.rating}</span>
      <span class="tile-sub">{formatLabel(p.format)}</span>
    </div>
    <div class="card tile">
      <span class="label">{m.tile_record()}</span>
      <span class="num value">{p.wins}–{p.losses}</span>
      <span class="tile-sub">{m.tile_win_rate({ pct: winRate(p.wins, p.losses) })}</span>
    </div>
    <div class="card tile">
      <span class="label">{m.tile_streak()}</span>
      <span class="num value">{streak}</span>
      <span class="tile-sub up">{m.best_streak({ n: p.bestWinStreak })}</span>
    </div>
  </div>

  <div class="card chart">
    <div class="chart-head">
      <span class="label">{m.elo_chart()}</span>
      <span class:up={chart.change > 0} class:down={chart.change < 0} class="change">{signedDelta(chart.change)}</span>
    </div>
    <svg
      viewBox="0 0 {CHART.width} {CHART.height}"
      width="100%"
      height={CHART.height}
      role="img"
      aria-label={m.elo_chart_aria({ from: p.series[0]!, to: p.rating, count: p.series.length - 1 })}
    >
      <line x1="0" y1={chart.base} x2={CHART.width} y2={chart.base} class="base" />
      <polygon points={chart.area} class="area" />
      <polyline points={chart.line} class="line" />
      <circle cx={chart.last.x} cy={chart.last.y} r="4.5" class="dot" />
    </svg>
  </div>

  <Segmented
    label={m.nav_profile()}
    value={tab}
    onchange={(v: Tab) => (tab = v)}
    options={[
      { value: 'h2h', label: m.tab_h2h() },
      { value: 'partners', label: m.tab_partners() },
    ]}
  />

  <ul class="stats">
    {#if tab === 'h2h'}
      {#each p.headToHead as stat (stat.player.id)}
        <li class="card stat">
          <Avatar player={stat.player} size={34} />
          <span class="stat-body">
            <span class="stat-head"><span>{stat.player.shortName}</span><span class="num">{stat.wins}–{stat.losses}</span></span>
            <span class="bar-track"><span style:width={winRate(stat.wins, stat.losses).replace(/[^\d]/g, '') + '%'}></span></span>
            <span class="stat-note" class:won={stat.last.won}>
              {m.h2h_last({ score: `${stat.last.own}–${stat.last.opponent}`, when: relativeDay(stat.last.playedAt) })}
            </span>
          </span>
        </li>
      {:else}
        <li class="empty">{m.h2h_empty()}</li>
      {/each}
    {:else if p.format === FORMAT.singles}
      <li class="empty">{m.partners_singles()}</li>
    {:else}
      {#each p.partners as stat (stat.player.id)}
        <li class="card stat">
          <Avatar player={stat.player} size={34} />
          <span class="stat-body">
            <span class="stat-head"><span>{stat.player.shortName}</span><span class="num">{stat.wins}–{stat.losses}</span></span>
            <span class="bar-track"><span style:width={winRate(stat.wins, stat.losses).replace(/[^\d]/g, '') + '%'}></span></span>
            <span class="stat-note">{m.partners_delta({ delta: signedDelta(stat.delta) })}</span>
          </span>
        </li>
      {:else}
        <li class="empty">{m.partners_empty()}</li>
      {/each}
    {/if}
  </ul>

  {#if mine}
    <button type="button" class="logout" onclick={logout}>{m.logout()}</button>
  {/if}
</div>

<style>
  header {
    padding: var(--safe-top) var(--gutter) 16px;
    background: var(--navy);
    color: var(--paper);
  }
  .bar {
    height: 56px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .back {
    display: grid;
    place-items: center;
    width: var(--touch);
    height: var(--touch);
    margin-left: -10px;
  }
  .season {
    font-size: 12px;
    font-weight: 600;
    color: var(--on-dark-soft);
  }
  .who {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  h1 {
    font-size: 24px;
  }
  .sub {
    font-size: 13px;
    color: var(--on-dark-soft);
  }
  .body {
    padding: 12px var(--gutter) 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .tile {
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .label {
    font-size: 11px;
  }
  .value {
    font-size: 22px;
  }
  .tile-sub {
    font-size: 11px;
    font-weight: 600;
    color: var(--ink-soft);
  }
  .up {
    color: var(--green-ink);
  }
  .down {
    color: var(--red-ink);
  }
  .chart {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .chart-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .change {
    font-size: 12px;
    font-weight: 700;
  }
  .base {
    stroke: var(--line-strong);
    stroke-dasharray: 3 4;
  }
  .area {
    fill: var(--green-soft);
  }
  .line {
    fill: none;
    stroke: var(--green-line);
    stroke-width: 2.5;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .dot {
    fill: var(--navy);
  }
  .stats {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .stat {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 12px;
  }
  .stat-body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .stat-head {
    display: flex;
    justify-content: space-between;
    font-size: 14px;
    font-weight: 700;
  }
  .bar-track {
    height: 6px;
    border-radius: 6px;
    background: var(--red-wash);
    overflow: hidden;
  }
  .bar-track span {
    display: block;
    height: 100%;
    background: var(--green-line);
  }
  .stat-note {
    font-size: 11px;
    color: var(--ink-soft);
  }
  .empty {
    padding: 16px;
    text-align: center;
    color: var(--ink-soft);
  }
  .logout {
    align-self: center;
    height: var(--touch);
    padding: 0 20px;
    border: 0;
    background: transparent;
    color: var(--red-ink);
    font-weight: 700;
  }
</style>
