<!-- clasificación de la temporada (pestaña): podio, el resto por elo con su cambio de la semana, su evolución partido
     a partido, el paso a los récords y registrar partido. en escritorio, podio y tabla a la izquierda (con balance y
     victorias en columnas) y el elo movido el último día de juego, la
     evolución y los récords al lado -->
<script lang="ts">
  import { FORMAT, type Format, type StandingRow } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import Avatar from '$lib/components/Avatar.svelte';
  import Delta from '$lib/components/Delta.svelte';
  import Fab from '$lib/components/Fab.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import PageHead from '$lib/components/PageHead.svelte';
  import RankChart from '$lib/components/RankChart.svelte';
  import SeasonPicker from '$lib/components/SeasonPicker.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import { dayLabel, dayMonth, seasonEnd, winRate } from '$lib/format';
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
  // hoy o, si hoy no se ha jugado, el último día con partidos
  const lastDay = $derived(data.timeline.steps.at(-1));
  const rest = $derived(standings.rows.slice(PODIUM_LOOK.length));
  const profileHref = (id: number) => `/players/${id}?season=${standings.season}&format=${standings.format}`;
</script>

<svelte:head><title>{m.nav_standings()} · {m.app_name()}</title></svelte:head>

<AppBar title={m.nav_standings()}>
  {#snippet actions()}<SeasonPicker seasons={data.seasons} value={standings.season} />{/snippet}
</AppBar>

{#snippet meta()}
  <span>
    {current
      ? m.standings_meta({ date: dayMonth(seasonEnd(standings.season)), count: standings.matchCount })
      : m.standings_meta_closed({ count: standings.matchCount })}
  </span>
  <span class="desktop-only" aria-hidden="true">{' · '}</span>
  <a href="/elo" class="elo-link">{m.elo_how()}</a>
{/snippet}

<main class="page">
  <PageHead title={m.nav_standings()} {meta}>
    {#snippet actions()}
      <Segmented
        label={m.format_label()}
        value={standings.format}
        onchange={(format: Format) => setSearchParams({ format })}
        options={[
          { value: FORMAT.doubles, label: m.format_doubles() },
          { value: FORMAT.singles, label: m.format_singles() },
        ]}
      />
    {/snippet}
  </PageHead>

  <div class="split">
  <div class="stack">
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
            <span class="podium-record desktop-only">{row.wins}–{row.losses} · {winRate(row.wins, row.losses)}</span>
            <span class="block num" class:first={look.first} style:height="{look.block}px">{row.rank}</span>
          </a>
        </li>
      {/each}
    </ol>
  {/if}

  <p class="meta mobile-only">{@render meta()}</p>

  {#if standings.rows.length === 0}
    <div class="empty card">
      <p>{m.standings_empty()}</p>
      <a href="/matches/new">{m.standings_empty_cta()}</a>
    </div>
  {:else}
    <ol class="rows">
      <!-- los nombres de las columnas, solo en escritorio: cada fila ya se lee entera -->
      {#if rest.length}
        <li class="cols desktop-only" aria-hidden="true">
          <span>#</span><span class="cols-player">{m.col_player()}</span><span>{m.tile_record()}</span>
          <span>{m.col_wins()}</span><span>{m.col_today()}</span><span>{m.tile_elo()}</span>
        </li>
      {/if}
      {#each rest as row (row.player.id)}
        <li>
          <a class="row card" class:me={row.player.id === data.me?.id} href={profileHref(row.player.id)}>
            <span class="rank num">{row.rank}</span>
            <Avatar player={row.player} />
            <span class="who">
              <span class="row-name">{row.player.shortName}</span>
              <span class="record"
                ><span>{row.wins}–{row.losses}</span><span class="mobile-only">{' · '}</span><span class="rate"
                  >{winRate(row.wins, row.losses)}</span
                ></span
              >
            </span>
            <span class="score">
              <span class="num row-elo">{row.rating}</span>
              {#if row.todayDelta !== null}<Delta value={row.todayDelta} />{:else}<span class="no-delta desktop-only">—</span>{/if}
            </span>
          </a>
        </li>
      {/each}
    </ol>
  {/if}
  </div>

  <div class="stack">
    {#if lastDay}
      <div class="card moved">
        <span class="moved-text">
          <span class="label">{m.elo_moved()}</span>
          <span class="moved-day">{dayLabel(lastDay.playedAt)} · {m.rank_day_matches({ count: lastDay.matches })}</span>
        </span>
        <span class="num moved-value">{lastDay.eloMoved}</span>
      </div>
    {/if}
    {#if data.timeline.steps.length >= MIN_TIMELINE_STEPS}
      <RankChart timeline={data.timeline} me={data.me?.id ?? null} />
    {/if}
    {#if standings.matchCount}
      <a class="records-link card" href="/records?season={standings.season}&format={standings.format}">
        <Icon name="trophy" size={20} />
        <span>{m.records_title()}</span>
        <span class="chevron"><Icon name="chevron" size={18} /></span>
      </a>
    {/if}
  </div>
  </div>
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
  .elo-link {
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
  .podium-record {
    font-size: 12px;
    color: var(--on-dark-soft);
    font-variant-numeric: tabular-nums;
  }
  .moved {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 16px;
  }
  .moved-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .moved-day {
    font-size: 12px;
    color: var(--ink-soft);
  }
  .moved-value {
    font-size: 22px;
  }
  .records-link {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: var(--touch);
    padding: 10px 16px;
    color: var(--ink);
    font-weight: 700;
    text-decoration: none;
  }
  .records-link .chevron {
    margin-left: auto;
    display: flex;
    color: var(--ink-soft);
    transform: rotate(-90deg);
  }
  /* en escritorio la lista es una tabla: una tarjeta, una fila por jugador y una columna por dato */
  @media (min-width: 1024px) {
    .podium {
      padding: 24px 24px 0;
      gap: 16px;
    }
    .podium-name {
      font-size: 15px;
    }
    .podium-elo {
      font-size: 24px;
    }
    .rows {
      gap: 0;
      border-radius: var(--radius-m);
      background: var(--paper);
      box-shadow: var(--shadow-card);
      overflow: hidden;
    }
    .cols,
    .row {
      display: grid;
      grid-template-columns: 28px 36px minmax(0, 1fr) repeat(4, 64px);
      column-gap: 12px;
      align-items: center;
      padding: 10px 20px;
    }
    .cols {
      padding-block: 12px 10px;
      font-size: 12px;
      font-weight: 700;
      color: var(--ink-soft);
      text-align: right;
    }
    .cols-player {
      grid-column: span 2;
      text-align: left;
    }
    .row {
      border-radius: 0;
      box-shadow: none;
      border-top: 1px solid var(--line);
    }
    .row:hover {
      background: var(--mist);
    }
    .row.me:hover {
      background: var(--green-wash);
    }
    .who,
    .record,
    .score {
      display: contents;
    }
    .row-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .record > *,
    .row-elo,
    .score :global(.delta),
    .no-delta {
      justify-self: end;
    }
    .record {
      font-size: 14px;
      color: var(--ink);
    }
    .rate {
      color: var(--ink-soft);
    }
    /* hoy antes que el elo, como en las columnas */
    .score :global(.delta),
    .no-delta {
      order: 1;
      --delta-size: 13px;
    }
    .no-delta {
      font-size: 13px;
      color: var(--ink-soft);
    }
    .row-elo {
      order: 2;
    }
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
