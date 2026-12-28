<!-- perfil de temporada: el propio es una pestaña; el de otro cuelga de la clasificación (volver). elo (con lo que le
     han costado las ausencias), balance y racha, la curva de elo, sus récords (de la temporada o de siempre), cara a
     cara, compañeros y sus partidos, con los días sin jugar que le costaron elo entre ellos. en escritorio, cifras,
     curva, récords y partidos a la izquierda y cara a cara y compañeros al lado; los partidos y los días sin jugar, bajo el título de su día (juan, 28/12) -->
<script lang="ts">
  import { FORMAT, RECORD_SCOPE, type Format, type RecordDto, type RecordScope } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import Avatar from '$lib/components/Avatar.svelte';
  import DayGroup from '$lib/components/DayGroup.svelte';
  import Delta from '$lib/components/Delta.svelte';
  import EloChart from '$lib/components/EloChart.svelte';
  import MatchCard from '$lib/components/MatchCard.svelte';
  import PageHead from '$lib/components/PageHead.svelte';
  import RecordTable from '$lib/components/RecordTable.svelte';
  import SeasonPicker from '$lib/components/SeasonPicker.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import { api } from '$lib/api';
  import { groupByDay } from '$lib/day-groups';
  import { dayLabel, formatLabel, relativeDay, signedDelta, winRate } from '$lib/format';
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

  // los días sin jugar que costaron elo salen de su curva: cada uno, lo que bajó desde el punto anterior
  const absences = $derived(
    p.series.flatMap((point, i) =>
      point.absentAt === undefined ? [] : [{ at: point.absentAt, delta: point.rating - p.series[i - 1]!.rating }],
    ),
  );
  const absenceTotal = $derived(absences.reduce((sum, a) => sum + a.delta, 0));
  // partidos y días sin jugar, lo último primero
  const timeline = $derived(
    [...data.matches.map((match) => ({ at: match.playedAt, match })), ...absences.map((absence) => ({ at: absence.at, absence }))].sort(
      (a, b) => b.at - a.at,
    ),
  );
  const days = $derived(
    groupByDay(timeline, (item) => item.at).map((group) => ({
      ...group,
      matches: group.items.filter((item) => 'match' in item).length,
    })),
  );

  const records = $derived(p.records[data.scope]);
  // un récord de esta temporada está en la lista de abajo; uno de otra, en el perfil de esa temporada
  const recordHref = (r: RecordDto) =>
    r.matchId === null
      ? null
      : r.season === p.season
        ? `#match-${r.matchId}`
        : `/players/${p.player.id}?season=${r.season}&format=${p.format}&scope=${data.scope}#match-${r.matchId}`;

  const setFormat = (format: Format) => setSearchParams({ format });
  const playerHref = (id: number) => `/players/${id}?season=${p.season}&format=${p.format}`;
  const rankLine = $derived(
    p.rank ? m.profile_rank({ rank: p.rank, count: p.playerCount, format: formatName }) : m.profile_unranked({ format: formatName }),
  );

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
  <div class="identity card mobile-only">
    <Avatar player={p.player} size={56} ring="var(--green)" />
    <div class="identity-text">
      <h2>{p.player.name}</h2>
      <span class="sub">{rankLine}</span>
    </div>
  </div>

  <PageHead title={p.player.name}>
    {#snippet lead()}<Avatar player={p.player} size={64} ring="var(--green)" />{/snippet}
    {#snippet meta()}{rankLine}{/snippet}
    {#snippet actions()}
      <Segmented
        label={m.format_label()}
        value={p.format}
        onchange={setFormat}
        options={[
          { value: FORMAT.doubles, label: m.format_doubles() },
          { value: FORMAT.singles, label: m.format_singles() },
        ]}
      />
      {#if mine}<button type="button" class="logout desktop-only" onclick={logout}>{m.logout()}</button>{/if}
    {/snippet}
  </PageHead>

  <div class="tiles">
    <div class="card tile">
      <span class="label">{m.tile_elo()}</span>
      <span class="num value">{p.rating}</span>
      {#if absenceTotal}
        <span class="tile-sub down">{m.tile_absences({ delta: signedDelta(absenceTotal) })}</span>
      {:else}
        <span class="tile-sub">{formatLabel(p.format)}</span>
      {/if}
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

  {#if p.records.all.length}
    <section class="records" aria-labelledby="player-records">
      <div class="section-head">
        <h2 id="player-records" class="section-title">{m.records_title()}</h2>
        <Segmented
          label={m.records_scope()}
          value={data.scope}
          onchange={(scope: RecordScope) => setSearchParams({ scope })}
          options={[
            { value: RECORD_SCOPE.season, label: m.records_season() },
            { value: RECORD_SCOPE.all, label: m.records_all() },
          ]}
        />
      </div>
      {#if records.length}
        <RecordTable {records} href={recordHref} />
      {:else}
        <p class="empty card">{m.profile_unranked({ format: formatName })}</p>
      {/if}
    </section>
  {/if}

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
    {#each days as { day, items, matches } (day)}
      <DayGroup {day} {matches} heading="h3">
        {#each items as item ('match' in item ? `match-${item.match.id}` : `absence-${item.at}`)}
          <li>
            {#if 'match' in item}
              <MatchCard match={item.match} focus={p.player.id} grouped />
            {:else}
              <div class="card absence">
                <span
                  ><span class="mobile-only"><span class="soft">{dayLabel(item.at)}</span>{' · '}</span><strong
                    >{m.elo_point_absence()}</strong
                  ></span
                >
                <Delta value={item.absence.delta} />
              </div>
            {/if}
          </li>
        {/each}
      </DayGroup>
    {:else}
      <p class="empty">{m.profile_unranked({ format: formatName })}</p>
    {/each}
  </section>

  {#if mine}
    <button type="button" class="logout mobile-only" onclick={logout}>{m.logout()}</button>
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
  .down {
    color: var(--red-ink);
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
  .matches,
  .records {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 8px;
  }
  .section-head :global(.segmented) {
    width: 200px;
    flex: none;
  }
  .section-head .section-title {
    margin-top: 0;
  }
  .records .empty {
    margin: 0;
  }
  .section-title {
    margin-top: 8px;
    font-size: 16px;
  }
  .matches .empty {
    margin: 0;
  }
  .absence {
    padding: 10px 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 14px;
  }
  .absence .soft {
    font-weight: 600;
    color: var(--ink-soft);
  }
  /* escritorio: la cabecera a lo ancho; cifras, curva y partidos a la izquierda, y al lado cara a cara y compañeros, que
     bajan hasta donde haga falta sin estirar la curva */
  @media (min-width: 1024px) {
    .page {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(300px, 1fr);
      grid-template-areas:
        'head head'
        'tiles tab'
        'tiles stats'
        'chart stats'
        'records stats'
        'matches stats';
      grid-template-rows: auto auto auto auto auto 1fr;
      gap: 16px 24px;
      align-items: start;
    }
    .page > :global(.head) {
      grid-area: head;
    }
    .tiles {
      grid-area: tiles;
      gap: 12px;
    }
    .tile {
      padding: 14px 16px;
    }
    .label {
      font-size: 12px;
    }
    .value {
      font-size: 28px;
    }
    .tile-sub {
      font-size: 12px;
    }
    .page > :global(.chart) {
      grid-area: chart;
    }
    .page > :global(.segmented) {
      grid-area: tab;
    }
    .stats {
      grid-area: stats;
      gap: 8px;
    }
    .records {
      grid-area: records;
      gap: 12px;
    }
    .section-head :global(.segmented) {
      width: 260px;
    }
    .matches {
      grid-area: matches;
      gap: 20px;
    }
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
