<!-- récords en una tabla (juan, 28/12): cada fila, lo mejor y lo peor de lo mismo, y al final los partidos en un día y en
     una temporada, que no tienen peor. en la liga, cada récord con quién lo tiene. un récord de un partido lleva a él -->
<script lang="ts">
  import { RECORD, type LeagueRecordDto, type PlayerDto, type RecordDto, type RecordKind } from '@pickleball/contracts';
  import Avatar from '$lib/components/Avatar.svelte';
  import { dateLabel, listNames, percent, seasonLabel, signedDelta } from '$lib/format';
  import * as m from '$lib/paraglide/messages';

  let { records, href }: { records: (RecordDto | LeagueRecordDto)[]; href: (record: RecordDto) => string | null } =
    $props();

  type Tone = 'up' | 'down' | 'flat';

  const PAIRS: { label: () => string; best: RecordKind; worst: RecordKind }[] = [
    { label: m.record_streak, best: RECORD.winStreak, worst: RECORD.lossStreak },
    { label: m.tile_elo, best: RECORD.peakElo, worst: RECORD.lowElo },
    { label: m.record_day, best: RECORD.bestDay, worst: RECORD.worstDay },
    { label: m.record_match, best: RECORD.bestMatch, worst: RECORD.worstMatch },
    { label: m.record_upset, best: RECORD.upsetWin, worst: RECORD.upsetLoss },
    { label: m.record_score, best: RECORD.bigWin, worst: RECORD.bigLoss },
  ];
  const VOLUME: { label: () => string; kind: RecordKind }[] = [
    { label: m.record_busiest_day, kind: RECORD.busiestDay },
    { label: m.record_busiest_season, kind: RECORD.busiestSeason },
  ];
  // los récords de un partido cuyo valor no dice el resultado lo llevan al lado de la fecha
  const WITH_SCORE = new Set<RecordKind>([RECORD.bestMatch, RECORD.worstMatch, RECORD.upsetWin, RECORD.upsetLoss]);

  const scoreOf = (r: RecordDto): string => (r.score ? `${r.score[0]}–${r.score[1]}` : '');
  const matches = (r: RecordDto) => m.rank_day_matches({ count: r.value });
  const VALUE: Record<RecordKind, (r: RecordDto) => string> = {
    winStreak: (r) => m.streak_wins({ n: r.value }),
    lossStreak: (r) => m.streak_losses({ n: r.value }),
    peakElo: (r) => String(r.value),
    lowElo: (r) => String(r.value),
    bestDay: (r) => signedDelta(r.value),
    worstDay: (r) => signedDelta(r.value),
    bestMatch: (r) => signedDelta(r.value),
    worstMatch: (r) => signedDelta(r.value),
    upsetWin: (r) => percent(r.value),
    upsetLoss: (r) => percent(r.value),
    bigWin: scoreOf,
    bigLoss: scoreOf,
    busiestDay: matches,
    busiestSeason: matches,
  };
  const sub = (r: RecordDto): string =>
    r.kind === RECORD.busiestSeason
      ? seasonLabel(r.season)
      : [WITH_SCORE.has(r.kind) ? scoreOf(r) : '', dateLabel(r.playedAt)].filter(Boolean).join(' · ');
  const names = (players: PlayerDto[]): string =>
    players.length === 1 ? players[0]!.shortName : listNames(players.map((p) => p.name.split(' ')[0] ?? p.name));

  const byKind = $derived(new Map(records.map((r) => [r.kind, r])));
</script>

{#snippet cell(record: RecordDto | LeagueRecordDto | undefined, tone: Tone)}
  {#if record}
    {@const link = href(record)}
    <svelte:element this={link ? 'a' : 'span'} class="cell" href={link}>
      <span class="value num {tone}">{VALUE[record.kind](record)}</span>
      {#if 'players' in record}
        <span class="holders">
          <span class="avatars">
            {#each record.players as player (player.id)}<Avatar {player} size={22} />{/each}
          </span>
          <span class="names">{names(record.players)}</span>
        </span>
      {/if}
      <span class="sub">{sub(record)}</span>
    </svelte:element>
  {:else}
    <span class="cell none" aria-hidden="true">—</span>
  {/if}
{/snippet}

<table class="records card">
  <thead>
    <tr>
      <td></td>
      <th scope="col">{m.records_best()}</th>
      <th scope="col">{m.records_worst()}</th>
    </tr>
  </thead>
  <tbody>
    {#each PAIRS as pair (pair.best)}
      <tr>
        <th scope="row">{pair.label()}</th>
        <td>{@render cell(byKind.get(pair.best), 'up')}</td>
        <td>{@render cell(byKind.get(pair.worst), 'down')}</td>
      </tr>
    {/each}
    {#each VOLUME as row (row.kind)}
      <tr>
        <th scope="row">{row.label()}</th>
        <td colspan="2">{@render cell(byKind.get(row.kind), 'flat')}</td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  .records {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    overflow: hidden;
  }
  th,
  td {
    padding: 10px 12px;
    text-align: left;
    vertical-align: top;
  }
  thead th {
    padding-block: 12px 6px;
    font-size: 12px;
    font-weight: 700;
    color: var(--ink-soft);
  }
  thead td {
    width: 28%;
  }
  tbody tr {
    border-top: 1px solid var(--line);
  }
  tbody th {
    font-size: 13px;
    font-weight: 700;
  }
  td {
    padding-inline: 4px 12px;
  }
  .cell {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    color: inherit;
    text-decoration: none;
  }
  .value {
    font-size: 16px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .up {
    color: var(--green-ink);
  }
  .down {
    color: var(--red-ink);
  }
  .holders {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    font-size: 13px;
    font-weight: 600;
  }
  .avatars {
    display: flex;
    flex: none;
  }
  .avatars > :global(* + *) {
    margin-left: -6px;
  }
  .names {
    min-width: 0;
  }
  .sub {
    font-size: 12px;
    color: var(--ink-soft);
  }
  .none {
    color: var(--ink-soft);
  }
  a.cell:hover .sub {
    text-decoration: underline;
  }
  /* escritorio: cada récord en una línea, valor, quién y cuándo */
  @media (min-width: 1024px) {
    th,
    td {
      padding: 12px 20px;
      vertical-align: middle;
    }
    td {
      padding-left: 8px;
    }
    thead td {
      width: 22%;
    }
    tbody th {
      font-size: 14px;
    }
    .cell {
      flex-direction: row;
      align-items: baseline;
      flex-wrap: wrap;
      column-gap: 12px;
    }
    .value {
      font-size: 18px;
    }
    .holders {
      align-self: center;
    }
  }
</style>
