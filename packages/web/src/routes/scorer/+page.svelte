<!-- marcador en vivo (pestaña): preparación (modalidad, puntuación, jugadores, quién saca) y partido rally a rally,
     con el canto, quién saca y quién recibe, deshacer y, al acabar, el formulario de partido relleno. la lógica es la
     de @pickleball/contracts (rally.ts); aquí solo se guarda el estado y su historial -->
<script lang="ts">
  import {
    FORMAT,
    applyRally,
    callOf,
    courtOf,
    initialRally,
    isDeuce,
    seasonOf,
    winnerOf,
    type Format,
    type PlayerDto,
    type RallyState,
    type Side,
  } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import TeamPicker from '$lib/components/TeamPicker.svelte';
  import { goto } from '$app/navigation';
  import { api, ApiError } from '$lib/api';
  import { keepAwake } from '$lib/keep-awake';
  import { firstNames, formatLabel } from '$lib/format';
  import { clearScorer, loadScorer, saveScorer, type ScorerSnapshot } from '$lib/scorer-store';
  import { EMPTY_SLOTS, sidesOf, teamSlots } from '$lib/slots';
  import * as m from '$lib/paraglide/messages';

  let { data } = $props();

  const SIDE_COUNT = 2;
  // un toque corto por punto; al acabar, dos
  const TAP_VIBRATION_MS = 15;
  const GAME_OVER_VIBRATION = [60, 40, 60];
  const restored = loadScorer();

  // la preparación arranca con lo que trae la carga y desde ahí es del usuario: copiarlo una vez es lo buscado
  // svelte-ignore state_referenced_locally
  const { players: loaded, me } = data;
  let players = $state(loaded);
  let snapshot = $state<ScorerSnapshot | null>(restored);
  let format = $state<Format>(restored?.state.format ?? FORMAT.doubles);
  let slots = $state(restored?.slots ?? [me!.id, ...EMPTY_SLOTS.slice(1)]);
  let firstServing = $state<Side>(0);
  let saving = $state(false);
  let saveError = $state<string | null>(null);

  const byId = $derived(new Map(players.map((p) => [p.id, p])));
  const ready = $derived(sidesOf(format, slots).every((ids) => ids.length === teamSlots(format)[0]!.length));

  function start() {
    snapshot = { slots, state: initialRally(format, firstServing), history: [] };
    saveScorer(snapshot);
  }

  function rally(winner: Side) {
    if (!snapshot) return;
    const state = applyRally(snapshot.state, winner);
    snapshot = { ...snapshot, state, history: [...snapshot.history, snapshot.state] };
    saveScorer(snapshot);
    navigator.vibrate?.(winnerOf(state) === null ? TAP_VIBRATION_MS : GAME_OVER_VIBRATION);
  }

  // al acabar, guardar es un toque: jugadores, resultado y hora ya se saben. revisar va al formulario relleno
  async function saveGame() {
    if (!snapshot || !game) return;
    saving = true;
    saveError = null;
    const playedAt = Date.now();
    try {
      const { id } = await api.createMatch({
        format: snapshot.state.format,
        side1: game.teams[0].map((p) => p.id),
        side2: game.teams[1].map((p) => p.id),
        score1: snapshot.state.score[0],
        score2: snapshot.state.score[1],
        playedAt,
      });
      const played = snapshot.state.format;
      clearScorer();
      snapshot = null;
      await goto(`/matches?season=${seasonOf(playedAt)}&format=${played}&saved=${id}`, { invalidateAll: true });
    } catch (err) {
      saveError = err instanceof ApiError && err.status !== 500 ? m.error_save_game() : m.error_generic();
    } finally {
      saving = false;
    }
  }

  const playing = $derived(snapshot !== null && winnerOf(snapshot.state) === null);
  $effect(() => {
    if (playing) return keepAwake();
  });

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
    const toPlayers = (ids: number[]): PlayerDto[] => ids.flatMap((id) => byId.get(id) ?? []);
    const [one, two] = sidesOf(s.format, snapshot.slots);
    const teams: [PlayerDto[], PlayerDto[]] = [toPlayers(one), toPlayers(two)];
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
      hint: isDeuce(s) ? m.call_hint_deuce() : doubles ? m.call_hint_sideout() : m.call_hint_singles(),
      server: teams[s.serving][s.serverSlot]?.shortName ?? '',
      receiver: teams[receiving][receiverSlot]?.shortName ?? '',
      names,
      badge: (t: Side) =>
        winner !== null
          ? t === winner
            ? m.badge_winner()
            : ''
          : t === s.serving
            ? doubles
              ? m.badge_serving_n({ n: s.server })
              : m.badge_serving()
            : m.badge_receiving(),
      saveHref: `/matches/new?${new URLSearchParams({
        from: 'scorer',
        format: s.format,
        side1: teams[0].map((p) => p.id).join(','),
        side2: teams[1].map((p) => p.id).join(','),
        score: `${s.score[0]}-${s.score[1]}`,
      })}`,
    };
  });

  const sideIndexes: Side[] = Array.from({ length: SIDE_COUNT }, (_, i) => i as Side);
</script>

<svelte:head><title>{m.scorer_title()} · {m.app_name()}</title></svelte:head>

<AppBar title={m.nav_scorer()} />

<main class="page">
  {#if !game}
    <p class="lead">{m.scorer_setup()}</p>
    <Segmented
      label={m.format_label()}
      value={format}
      onchange={(v: Format) => (format = v)}
      options={[
        { value: FORMAT.doubles, label: m.format_doubles() },
        { value: FORMAT.singles, label: m.format_singles() },
      ]}
    />
    <TeamPicker bind:players bind:slots {format} />
    <span class="label">{m.scorer_first_serve()}</span>
    <Segmented
      label={m.scorer_first_serve()}
      value={String(firstServing)}
      onchange={(v: string) => (firstServing = Number(v) as Side)}
      options={sideIndexes.map((i) => ({ value: String(i), label: m.team_label({ n: i + 1 }) }))}
    />
    <button type="button" class="primary" disabled={!ready} onclick={start}>{m.scorer_start()}</button>
  {:else}
    <p class="rules">{m.scorer_rules({ format: formatLabel(game.s.format) })}</p>
    {#if game.winner === null}
      <div class="call-card card-navy">
        <span class="hint">{game.hint}</span>
        <span class="call num" aria-live="polite">{game.call}</span>
        <span>{m.serving_line({ server: game.server, receiver: game.receiver })}</span>
      </div>
    {:else}
      <div class="over-card">
        <strong>{m.game_over({ names: game.names(game.winner) })}</strong>
        <span>{m.game_over_score({ score: `${Math.max(...game.s.score)}–${Math.min(...game.s.score)}` })}</span>
        <button type="button" class="save-now" disabled={saving} onclick={saveGame}>{m.save_match()}</button>
        <a href={game.saveHref} class="review">{m.review_before_saving()}</a>
        {#if saveError}<p class="save-error" role="alert">{saveError}</p>{/if}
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

    <div class="court card-navy">
      <span class="court-label">{m.court_positions()}</span>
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
      <button type="button" class="secondary" onclick={undo} disabled={!snapshot?.history.length}>{m.undo()}</button>
      <button type="button" class="secondary" onclick={restart}>{m.restart()}</button>
      <a href={game.saveHref} class="primary">{m.finish()}</a>
    </div>
  {/if}
</main>

<style>
  .rules,
  .lead {
    margin: 0;
    font-size: 13px;
    color: var(--ink-soft);
  }
  .label {
    font-size: 12px;
    font-weight: 700;
    color: var(--ink-soft);
  }
  .primary,
  .secondary {
    height: 52px;
    border: 0;
    border-radius: var(--radius-pill);
    font-weight: 700;
    font-size: 15px;
    display: grid;
    place-items: center;
  }
  .primary {
    background: var(--green);
    color: var(--ink);
  }
  .primary:disabled {
    background: var(--line-strong);
    color: var(--ink-soft);
  }
  .secondary {
    background: var(--paper);
    color: var(--ink);
    box-shadow: var(--shadow-card);
  }
  .secondary:disabled {
    opacity: 0.5;
  }
  .call-card,
  .over-card {
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    text-align: center;
  }
  .call-card {
    font-size: 13px;
  }
  .hint {
    font-size: 12px;
    font-weight: 600;
    color: var(--on-dark-soft);
  }
  .call {
    font-size: 60px;
    line-height: 1.05;
    color: var(--green);
    letter-spacing: -0.02em;
  }
  .over-card {
    border-radius: var(--radius-m);
    background: var(--green);
    color: var(--ink);
    gap: 8px;
  }
  .over-card strong {
    font-family: var(--font-title);
    font-size: 24px;
  }
  .save-now {
    height: 48px;
    padding: 0 28px;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--navy);
    color: var(--paper);
    font-weight: 700;
    font-size: 16px;
  }
  .review {
    min-height: var(--touch);
    display: flex;
    align-items: center;
    font-size: 13px;
    font-weight: 700;
    text-decoration: underline;
  }
  .save-error {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--red-ink);
  }
  .teams {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .team {
    height: 200px;
    border: 0;
    border-radius: var(--radius-m);
    background: var(--paper);
    color: var(--ink);
    box-shadow: var(--shadow-card);
    padding: 12px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    touch-action: manipulation;
  }
  .team.serving {
    box-shadow: inset 0 0 0 3px var(--green-line), var(--shadow-card);
  }
  .team:active:not(:disabled) {
    transform: scale(0.98);
  }
  .badge {
    height: 24px;
    padding: 0 10px;
    border-radius: var(--radius-pill);
    background: var(--lavender-soft);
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
    font-size: 88px;
    line-height: 1;
  }
  .team-names {
    display: flex;
    flex-direction: column;
    font-size: 13px;
    font-weight: 600;
  }
  .court {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .court-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--on-dark-soft);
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
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
</style>
