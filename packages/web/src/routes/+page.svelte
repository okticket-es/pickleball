<!-- clasificación de la temporada (pestaña): podio, el resto por elo con su cambio de la semana, su evolución partido
     a partido y registrar partido -->
<script lang="ts">
  import { FORMAT, type Format, type StandingRow } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import Avatar from '$lib/components/Avatar.svelte';
  import Delta from '$lib/components/Delta.svelte';
  import Fab from '$lib/components/Fab.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import RankChart from '$lib/components/RankChart.svelte';
  import SeasonPicker from '$lib/components/SeasonPicker.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import { dayMonth, seasonEnd, winRate } from '$lib/format';
  import { setSearchParams } from '$lib/url-params';
  import * as m from '$lib/paraglide/messages';

  let { data } = $props();

  // con un solo día de juego no hay evolución que ver
  const MIN_TIMELINE_STEPS = 2;
  // el primero en medio, más alto; segundo a la izquierda y tercero a la derecha
  const PODIUM_ORDER = [1, 0, 2];
  const PODIUM_LOOK = [
    { size: 60, block: 72, first: true },
    { size: 48, block: 52, first: false },
    { size: 48, block: 38, first: false },
  ];

  const standings = $derived(data.standings);
  const current = $derived(data.seasons.find((s) => s.key === standings.season)?.current ?? false);
  const podium = $derived(
    PODIUM_ORDER.flatMap((i) => {
      const row: StandingRow | undefined = standings.rows[i];
      return row ? [{ row, look: PODIUM_LOOK[i]! }] : [];
    }),
  );
  const rest = $derived(standings.rows.slice(PODIUM_LOOK.length));
  const profileHref = (id: number) => `/players/${id}?season=${standings.season}&format=${standings.format}`;
</script>

<svelte:head><title>{m.nav_standings()} · {m.app_name()}</title></svelte:head>

<AppBar title={m.nav_standings()}>
  {#snippet actions()}<SeasonPicker seasons={data.seasons} value={standings.season} />{/snippet}
</AppBar>

<main class="page">
  <Segmented
    label={m.format_label()}
    value={standings.format}
    onchange={(format: Format) => setSearchParams({ format })}
    options={[
      { value: FORMAT.doubles, label: m.format_doubles() },
      { value: FORMAT.singles, label: m.format_singles() },
    ]}
  />

  {#if podium.length}
    <ol class="podium card-navy">
      {#each podium as { row, look } (row.player.id)}
        <li>
          <a href={profileHref(row.player.id)}>
            {#if look.first}<span class="crown"><Icon name="crown" size={20} /></span>{/if}
            <Avatar player={row.player} size={look.size} ring={look.first ? 'var(--green)' : 'var(--violet)'} />
            <span class="podium-name">{row.player.shortName}</span>
            <!-- en la misma línea que el elo: una línea más solo en quien jugó hoy descuadraría las columnas -->
            <span class="podium-score">
              <span class="num podium-elo">{row.rating}</span>
              {#if row.todayDelta !== null}<Delta value={row.todayDelta} dark />{/if}
            </span>
            <span class="block num" class:first={look.first} style:height="{look.block}px">{row.rank}</span>
          </a>
        </li>
      {/each}
    </ol>
  {/if}

  <p class="meta">
    <span>
      {current
        ? m.standings_meta({ date: dayMonth(seasonEnd(standings.season)), count: standings.matchCount })
        : m.standings_meta_closed({ count: standings.matchCount })}
    </span>
    <a href="/elo">{m.elo_how()}</a>
  </p>

  {#if standings.rows.length === 0}
    <div class="empty card">
      <p>{m.standings_empty()}</p>
      <a href="/matches/new">{m.standings_empty_cta()}</a>
    </div>
  {:else}
    <ol class="rows">
      {#each rest as row (row.player.id)}
        <li>
          <a class="row card" class:me={row.player.id === data.me?.id} href={profileHref(row.player.id)}>
            <span class="rank num">{row.rank}</span>
            <Avatar player={row.player} />
            <span class="who">
              <span class="row-name">{row.player.shortName}</span>
              <span class="record">{row.wins}–{row.losses} · {winRate(row.wins, row.losses)}</span>
            </span>
            <span class="score">
              <span class="num row-elo">{row.rating}</span>
              {#if row.todayDelta !== null}<Delta value={row.todayDelta} />{/if}
            </span>
          </a>
        </li>
      {/each}
    </ol>
  {/if}

  {#if data.timeline.steps.length >= MIN_TIMELINE_STEPS}
    <RankChart timeline={data.timeline} me={data.me?.id ?? null} />
  {/if}
</main>

<Fab />

<style>
  .podium {
    list-style: none;
    margin: 0;
    padding: 16px 12px 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    align-items: end;
    overflow: hidden;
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
  .podium-score {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }
  .podium-elo {
    font-size: 19px;
  }
  .block {
    width: 100%;
    display: grid;
    place-items: center;
    border-radius: 12px 12px 0 0;
    background: var(--navy-raised);
    font-size: 20px;
  }
  .block.first {
    background: var(--green);
    color: var(--ink);
  }
  .meta {
    margin: 0;
    padding: 0 4px;
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: 12px;
    color: var(--ink-soft);
  }
  .meta a {
    font-weight: 700;
    color: var(--green-ink);
    white-space: nowrap;
  }
  .rows {
    list-style: none;
    margin: 0;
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
</style>
