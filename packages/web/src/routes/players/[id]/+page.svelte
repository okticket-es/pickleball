<!-- perfil de temporada: el propio es una pestaña; el de otro cuelga de la clasificación (volver). elo, balance y
     racha, la curva de elo, cara a cara y compañeros -->
<script lang="ts">
  import { FORMAT, type Format } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import Avatar from '$lib/components/Avatar.svelte';
  import EloChart from '$lib/components/EloChart.svelte';
  import MatchCard from '$lib/components/MatchCard.svelte';
  import SeasonPicker from '$lib/components/SeasonPicker.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import { api } from '$lib/api';
  import { formatLabel, relativeDay, signedDelta, winRate } from '$lib/format';
  import { setSearchParams } from '$lib/url-params';
  import { getLocale } from '$lib/paraglide/runtime';
  import * as m from '$lib/paraglide/messages';

  let { data } = $props();

  type Tab = 'h2h' | 'partners';
  let tab = $state<Tab>('h2h');

  const p = $derived(data.profile);
  const mine = $derived(p.player.id === data.me?.id);
  const formatName = $derived(formatLabel(p.format).toLocaleLowerCase(getLocale()));
  const streak = $derived(
    p.streak > 0 ? m.streak_wins({ n: p.streak }) : p.streak < 0 ? m.streak_losses({ n: -p.streak }) : '—',
  );

  const setFormat = (format: Format) => setSearchParams({ format });
  const playerHref = (id: number) => `/players/${id}?season=${p.season}&format=${p.format}`;

  async function logout() {
    await api.logout();
    location.assign('/login');
  }
</script>

<svelte:head><title>{p.player.name} · {m.app_name()}</title></svelte:head>

<AppBar title={mine ? m.nav_profile() : p.player.shortName} back={mine ? undefined : `/?season=${p.season}&format=${p.format}`}>
  {#snippet actions()}<SeasonPicker seasons={data.seasons} value={p.season} />{/snippet}
</AppBar>

<main class="page">
  <div class="identity card">
    <Avatar player={p.player} size={56} ring="var(--green)" />
    <div class="identity-text">
      <h2>{p.player.name}</h2>
      <span class="sub">
        {p.rank ? m.profile_rank({ rank: p.rank, count: p.playerCount, format: formatName }) : m.profile_unranked({ format: formatName })}
      </span>
    </div>
  </div>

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

  <EloChart series={p.series} matches={data.matches} playerId={p.player.id} />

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
        <li><a class="card stat" href={playerHref(stat.player.id)}>
          <Avatar player={stat.player} size={34} />
          <span class="stat-body">
            <span class="stat-head"><span>{stat.player.shortName}</span><span class="num">{stat.wins}–{stat.losses}</span></span>
            <span class="bar-track"><span style:width={winRate(stat.wins, stat.losses).replace(/[^\d]/g, '') + '%'}></span></span>
            <span class="stat-note" class:won={stat.last.won}>
              {m.h2h_last({ score: `${stat.last.own}–${stat.last.opponent}`, when: relativeDay(stat.last.playedAt) })}
            </span>
          </span>
        </a></li>
      {:else}
        <li class="empty">{m.h2h_empty()}</li>
      {/each}
    {:else if p.format === FORMAT.singles}
      <li class="empty">{m.partners_singles()}</li>
    {:else}
      {#each p.partners as stat (stat.player.id)}
        <li><a class="card stat" href={playerHref(stat.player.id)}>
          <Avatar player={stat.player} size={34} />
          <span class="stat-body">
            <span class="stat-head"><span>{stat.player.shortName}</span><span class="num">{stat.wins}–{stat.losses}</span></span>
            <span class="bar-track"><span style:width={winRate(stat.wins, stat.losses).replace(/[^\d]/g, '') + '%'}></span></span>
            <span class="stat-note">{m.partners_delta({ delta: signedDelta(stat.delta) })}</span>
          </span>
        </a></li>
      {:else}
        <li class="empty">{m.partners_empty()}</li>
      {/each}
    {/if}
  </ul>

  <section class="matches" aria-labelledby="player-matches">
    <h2 id="player-matches" class="section-title">{m.profile_matches_title()}</h2>
    {#each data.matches as match (match.id)}
      <MatchCard {match} focus={p.player.id} />
    {:else}
      <p class="empty">{m.profile_unranked({ format: formatName })}</p>
    {/each}
  </section>

  {#if mine}
    <button type="button" class="logout" onclick={logout}>{m.logout()}</button>
  {/if}
</main>

<style>
  .identity {
    padding: 12px;
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .identity-text {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  h2 {
    font-size: 20px;
  }
  .sub {
    font-size: 13px;
    color: var(--ink-soft);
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
  .matches {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .section-title {
    margin-top: 8px;
    font-size: 16px;
  }
  .matches .empty {
    margin: 0;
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
