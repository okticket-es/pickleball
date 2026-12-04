<!-- marcador en vivo para la pista: preparación (modalidad, puntuación, jugadores, quién saca) y partido rally a rally,
     con el canto, quién saca y quién recibe, deshacer y, al acabar, el formulario de partido relleno. la lógica es la
     de @pickleball/contracts (rally.ts); aquí solo se guarda el estado y su historial -->
<script lang="ts">
  import {
    FORMAT,
    SCORING,
    applyRally,
    callOf,
    courtOf,
    initialRally,
    isDeuce,
    winnerOf,
    type Format,
    type PlayerDto,
    type RallyState,
    type Scoring,
    type Side,
  } from '@pickleball/contracts';
  import Icon from '$lib/components/Icon.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import TeamPicker from '$lib/components/TeamPicker.svelte';
  import { firstNames, formatLabel } from '$lib/format';
  import { clearScorer, loadScorer, saveScorer, type ScorerSnapshot } from '$lib/scorer-store';
  import { EMPTY_SLOTS, sidesOf, teamSlots } from '$lib/slots';
  import * as m from '$lib/paraglide/messages';

  let { data } = $props();

  const SIDE_COUNT = 2;
  const restored = loadScorer();

  // la preparación arranca con lo que trae la carga y desde ahí es del usuario: copiarlo una vez es lo buscado
  // svelte-ignore state_referenced_locally
  const { players: loaded, me } = data;
  let players = $state(loaded);
  let snapshot = $state<ScorerSnapshot | null>(restored);
  let format = $state<Format>(restored?.state.format ?? FORMAT.doubles);
  let scoring = $state<Scoring>(restored?.state.scoring ?? SCORING.sideout);
  let slots = $state(restored?.slots ?? [me!.id, ...EMPTY_SLOTS.slice(1)]);
  let firstServing = $state<Side>(0);

  const byId = $derived(new Map(players.map((p) => [p.id, p])));
  const ready = $derived(sidesOf(format, slots).every((ids) => ids.length === teamSlots(format)[0]!.length));

  function start() {
    snapshot = { slots, state: initialRally(format, scoring, firstServing), history: [] };
    saveScorer(snapshot);
  }

  function rally(winner: Side) {
    if (!snapshot) return;
    snapshot = { ...snapshot, state: applyRally(snapshot.state, winner), history: [...snapshot.history, snapshot.state] };
    saveScorer(snapshot);
  }

  function undo() {
    if (!snapshot?.history.length) return;
    snapshot = { ...snapshot, state: snapshot.history.at(-1)!, history: snapshot.history.slice(0, -1) };
    saveScorer(snapshot);
  }

  function restart() {
    clearScorer();
    snapshot = null;
  }

  const game = $derived.by(() => {
    if (!snapshot) return null;
    const s: RallyState = snapshot.state;
    const teams = sidesOf(s.format, snapshot.slots).map((ids) => ids.map((id) => byId.get(id)!).filter(Boolean)) as [
      PlayerDto[],
      PlayerDto[],
    ];
    const receiving: Side = s.serving === 0 ? 1 : 0;
    const { serverOnRight, receiverSlot } = courtOf(s);
    const winner = winnerOf(s);
    const call = callOf(s);
    const isServer = (t: Side, slot: number) => winner === null && t === s.serving && slot === s.serverSlot;
    const isReceiver = (t: Side, slot: number) => winner === null && t === receiving && slot === receiverSlot;
    const cell = (t: Side, slot: number | null) =>
      slot === null
        ? { player: null, tag: null }
        : { player: teams[t][slot] ?? null, tag: isServer(t, slot) ? 'serve' : isReceiver(t, slot) ? 'receive' : null };
    const flip = (slot: number) => (slot === 0 ? 1 : 0);
    // vista cenital: el equipo 1 abajo (su derecha es la derecha de la pantalla), el 2 arriba (al revés)
    const doubles = s.format === FORMAT.doubles;
    const rightHalf = serverOnRight;
    const court = doubles
      ? { top: [cell(1, s.right[1]), cell(1, flip(s.right[1]))], bottom: [cell(0, flip(s.right[0])), cell(0, s.right[0])] }
      : {
          top: rightHalf ? [cell(1, 0), cell(1, null)] : [cell(1, null), cell(1, 0)],
          bottom: rightHalf ? [cell(0, null), cell(0, 0)] : [cell(0, 0), cell(0, null)],
        };
    const names = (t: Side) => firstNames(teams[t].map((p) => p.name));
    return {
      s,
      teams,
      winner,
      court,
      call: call.join('-'),
      hint: isDeuce(s) ? m.call_hint_deuce() : call.length === 3 ? m.call_hint_sideout() : m.call_hint_rally(),
      server: teams[s.serving][s.serverSlot]?.shortName ?? '',
      receiver: teams[receiving][receiverSlot]?.shortName ?? '',
      names,
      badge: (t: Side) =>
        winner !== null
          ? t === winner
            ? m.badge_winner()
            : ''
          : t === s.serving
            ? call.length === 3
              ? m.badge_serving_n({ n: s.server })
              : m.badge_serving()
            : m.badge_receiving(),
      saveHref: `/matches/new?${new URLSearchParams({
        from: 'scorer',
        format: s.format,
        scoring: s.scoring,
        side1: teams[0].map((p) => p.id).join(','),
        side2: teams[1].map((p) => p.id).join(','),
        score: `${s.score[0]}-${s.score[1]}`,
      })}`,
    };
  });

  const sideIndexes: Side[] = Array.from({ length: SIDE_COUNT }, (_, i) => i as Side);
</script>

<svelte:head><title>{m.scorer_title()} · {m.app_name()}</title></svelte:head>

<main>
  <header>
    <a href="/" aria-label={m.exit_scorer()} class="icon-button"><Icon name="back" /></a>
    <div class="title">
      <h1>{m.scorer_title()}</h1>
      <span>{m.scorer_rules({ format: formatLabel(game?.s.format ?? format) })}</span>
    </div>
    <span class="icon-button" aria-hidden="true"></span>
  </header>

  {#if !game}
    <section class="setup">
      <p class="lead">{m.scorer_setup()}</p>
      <Segmented
        dark
        label={m.format_label()}
        value={format}
        onchange={(v: Format) => (format = v)}
        options={[
          { value: FORMAT.doubles, label: m.format_doubles() },
          { value: FORMAT.singles, label: m.format_singles() },
        ]}
      />
      <Segmented
        dark
        label={m.scoring_label()}
        value={scoring}
        onchange={(v: Scoring) => (scoring = v)}
        options={[
          { value: SCORING.sideout, label: m.scoring_sideout() },
          { value: SCORING.rally, label: m.scoring_rally() },
        ]}
      />
      <TeamPicker dark bind:players bind:slots {format} />
      <span class="label">{m.scorer_first_serve()}</span>
      <Segmented
        dark
        label={m.scorer_first_serve()}
        value={String(firstServing)}
        onchange={(v: string) => (firstServing = Number(v) as Side)}
        options={sideIndexes.map((i) => ({ value: String(i), label: m.team_label({ n: i + 1 }) }))}
      />
      <button type="button" class="start" disabled={!ready} onclick={start}>{m.scorer_start()}</button>
    </section>
  {:else}
    {#if game.winner === null}
      <div class="call-card">
        <span class="hint">{game.hint}</span>
        <span class="call num" aria-live="polite">{game.call}</span>
        <span>{m.serving_line({ server: game.server, receiver: game.receiver })}</span>
      </div>
    {:else}
      <div class="over-card">
        <strong>{m.game_over({ names: game.names(game.winner) })}</strong>
        <span>{m.game_over_score({ score: `${Math.max(...game.s.score)}–${Math.min(...game.s.score)}` })}</span>
        <a href={game.saveHref}>{m.save_match()}</a>
      </div>
    {/if}

    <div class="teams">
      {#each sideIndexes as t (t)}
        {@const serving = game.winner === null && game.s.serving === t}
        <button
          type="button"
          class="team"
          class:serving
          disabled={game.winner !== null}
          aria-label={m.rally_for({ names: game.names(t) })}
          onclick={() => rally(t)}
        >
          <span class="badge" class:on={serving || game.winner === t} class:empty={!game.badge(t)}>{game.badge(t)}</span>
          <span class="score num">{game.s.score[t]}</span>
          <span class="team-names">
            {#each game.teams[t] as player (player.id)}<span>{player.shortName}</span>{/each}
          </span>
        </button>
      {/each}
    </div>

    <div class="court">
      <span class="label">{m.court_positions()}</span>
      {#each [game.court.top, game.court.bottom] as row, r (r)}
        {#if r === 1}<span class="net"></span>{/if}
        <div class="court-row">
          {#each row as c, i (i)}
            <span class="cell" class:serve={c.tag === 'serve'} class:receive={c.tag === 'receive'} class:void={!c.player}>
              <span>{c.player?.shortName ?? ''}</span>
              <span class="tag">{c.tag === 'serve' ? m.badge_serving() : c.tag === 'receive' ? m.tag_receives() : ''}</span>
            </span>
          {/each}
        </div>
      {/each}
    </div>

    <div class="controls">
      <button type="button" onclick={undo} disabled={!snapshot?.history.length}>{m.undo()}</button>
      <button type="button" onclick={restart}>{m.restart()}</button>
      <a href={game.saveHref} class="finish">{m.finish()}</a>
    </div>
  {/if}
</main>

<style>
  main {
    min-height: 100dvh;
    padding: var(--safe-top) var(--gutter) calc(var(--safe-bottom) + 16px);
    display: flex;
    flex-direction: column;
    gap: 12px;
    background: var(--navy-deep);
    color: var(--paper);
  }
  header {
    height: 56px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .icon-button {
    display: grid;
    place-items: center;
    width: var(--touch);
    height: var(--touch);
    margin-left: -10px;
  }
  .title {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .title h1 {
    font-size: 17px;
  }
  .title span {
    font-size: 12px;
    color: var(--on-dark-soft);
  }
  .setup {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .lead {
    margin: 0;
    color: var(--on-dark-soft);
  }
  .label {
    font-size: 12px;
    font-weight: 600;
    color: var(--on-dark-soft);
  }
  .start {
    height: 52px;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--green);
    color: var(--ink);
    font-weight: 700;
    font-size: 16px;
  }
  .start:disabled {
    background: var(--navy-raised);
    color: var(--on-dark-soft);
  }
  .call-card,
  .over-card {
    border-radius: var(--radius-l);
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    text-align: center;
  }
  .call-card {
    background: var(--navy);
    font-size: 13px;
  }
  .hint {
    font-size: 12px;
    font-weight: 600;
    color: var(--on-dark-soft);
  }
  .call {
    font-size: 64px;
    line-height: 1.05;
    color: var(--green);
    letter-spacing: -0.02em;
  }
  .over-card {
    background: var(--green);
    color: var(--ink);
    gap: 8px;
  }
  .over-card strong {
    font-family: var(--font-title);
    font-size: 26px;
  }
  .over-card a {
    display: flex;
    align-items: center;
    height: var(--touch);
    padding: 0 20px;
    border-radius: var(--radius-pill);
    background: var(--navy);
    color: var(--paper);
    font-weight: 700;
  }
  .teams {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .team {
    height: 230px;
    border: 0;
    border-radius: var(--radius-l);
    background: var(--navy);
    color: var(--paper);
    padding: 14px 12px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    touch-action: manipulation;
  }
  .team.serving {
    background: var(--navy-raised);
    box-shadow: inset 0 0 0 3px var(--green);
  }
  .team:active:not(:disabled) {
    transform: scale(0.98);
  }
  .badge {
    height: 24px;
    padding: 0 10px;
    border-radius: var(--radius-pill);
    background: var(--lavender);
    color: var(--ink);
    font-size: 12px;
    font-weight: 800;
    display: flex;
    align-items: center;
  }
  .badge.on {
    background: var(--green);
  }
  .badge.empty {
    visibility: hidden;
  }
  .score {
    font-size: 96px;
    line-height: 1;
  }
  .team-names {
    display: flex;
    flex-direction: column;
    font-size: 13px;
    font-weight: 600;
  }
  .court {
    border-radius: var(--radius-l);
    background: var(--navy);
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .court-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .net {
    height: 2px;
    border-radius: 2px;
    background: var(--lavender);
  }
  .cell {
    height: var(--touch);
    border-radius: var(--radius-s);
    background: var(--navy-raised);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 10px;
    font-size: 13px;
    font-weight: 700;
  }
  .cell.void {
    background: transparent;
    box-shadow: inset 0 0 0 1px var(--navy-raised);
  }
  .cell.serve {
    background: var(--green);
    color: var(--ink);
  }
  .cell.receive {
    background: var(--lavender);
    color: var(--ink);
  }
  .tag {
    font-size: 11px;
  }
  .controls {
    margin-top: auto;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .controls button,
  .controls a {
    height: 52px;
    border: 0;
    border-radius: var(--radius-m);
    background: var(--navy-raised);
    color: var(--paper);
    font-weight: 700;
    font-size: 14px;
    display: grid;
    place-items: center;
  }
  .controls button:disabled {
    opacity: 0.5;
  }
  .controls .finish {
    background: var(--paper);
    color: var(--ink);
  }
</style>
