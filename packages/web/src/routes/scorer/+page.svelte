<!-- marcador en vivo (pestaña): preparación (modalidad y jugadores, elegidos a mano o sorteados entre los presentes con
     MatchDraw) y el partido punto a punto. un toque en un equipo es un
     punto suyo; cada lado enseña su probabilidad de ganar y cada jugador el elo que se espera que gane o pierda desde ese
     marcador (contracts/live-odds.ts). sin saque: solo cuenta puntos. deshacer y, al acabar, guardar de un toque, guardar
     y empezar la revancha con los mismos equipos o revisar en el formulario relleno -->
<script lang="ts">
  import {
    FORMAT,
    liveOdds,
    seasonOf,
    winnerOf,
    type DrawnMatch,
    type Format,
    type PlayerDto,
    type Score,
    type Side,
  } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import Delta from '$lib/components/Delta.svelte';
  import MatchDraw from '$lib/components/MatchDraw.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import TeamPicker from '$lib/components/TeamPicker.svelte';
  import Toast from '$lib/components/Toast.svelte';
  import { goto, invalidateAll } from '$app/navigation';
  import { api, ApiError } from '$lib/api';
  import { keepAwake } from '$lib/keep-awake';
  import { firstNames, percent } from '$lib/format';
  import { ratingsOf } from '$lib/ratings';
  import { drawStore } from '$lib/draw-store';
  import { clearScorer, loadScorer, saveScorer, type ScorerSnapshot } from '$lib/scorer-store';
  import { EMPTY_SLOTS, sidesOf, slotsOf, teamSlots } from '$lib/slots';
  import * as m from '$lib/paraglide/messages';

  let { data } = $props();

  const SIDES: Side[] = [0, 1];
  // los equipos se eligen a mano o se sortean entre los presentes
  const SETUP = { pick: 'pick', draw: 'draw' } as const;
  type SetupMode = (typeof SETUP)[keyof typeof SETUP];
  // un toque corto por punto; al acabar, dos
  const TAP_VIBRATION_MS = 15;
  const GAME_OVER_VIBRATION = [60, 40, 60];
  // mientras se juega nadie lo tiene ganado ni perdido: el porcentaje no enseña 0 ni 100
  const MIN_CHANCE = 0.01;
  const MAX_CHANCE = 0.99;
  const restored = loadScorer();
  const initialFormat = restored?.format ?? FORMAT.doubles;

  // la preparación arranca con lo que trae la carga y desde ahí es del usuario: copiarlo una vez es lo buscado
  // svelte-ignore state_referenced_locally
  const { players: loaded, me } = data;
  let players = $state(loaded);
  let snapshot = $state<ScorerSnapshot | null>(restored);
  let format = $state<Format>(initialFormat);
  // con una ronda sorteada de esta modalidad, se vuelve a ella para jugar el siguiente partido
  let mode = $state<SetupMode>(drawStore.load()?.round?.format === initialFormat ? SETUP.draw : SETUP.pick);
  let slots = $state(restored?.slots ?? [me!.id, ...EMPTY_SLOTS.slice(1)]);
  let saving = $state(false);
  let saveError = $state<string | null>(null);
  let savedToast = $state(false);

  const byId = $derived(new Map(players.map((p) => [p.id, p])));
  const ready = $derived(sidesOf(format, slots).every((ids) => ids.length === teamSlots(format)[0]!.length));
  const rival = (t: Side): Side => (t === 0 ? 1 : 0);

  function start() {
    snapshot = { format, slots, score: [0, 0], history: [] };
    saveScorer(snapshot);
  }

  function startDrawn(match: DrawnMatch) {
    slots = slotsOf(match[0], match[1]);
    start();
  }

  function point(side: Side) {
    if (!snapshot || winnerOf(snapshot.score) !== null) return;
    const score: Score = side === 0 ? [snapshot.score[0] + 1, snapshot.score[1]] : [snapshot.score[0], snapshot.score[1] + 1];
    snapshot = { ...snapshot, score, history: [...snapshot.history, snapshot.score] };
    saveScorer(snapshot);
    navigator.vibrate?.(winnerOf(score) === null ? TAP_VIBRATION_MS : GAME_OVER_VIBRATION);
  }

  function undo() {
    if (!snapshot?.history.length) return;
    snapshot = { ...snapshot, score: snapshot.history.at(-1)!, history: snapshot.history.slice(0, -1) };
    saveScorer(snapshot);
  }

  function restart() {
    clearScorer();
    snapshot = null;
  }

  const game = $derived.by(() => {
    if (!snapshot) return null;
    const { format: played, score } = snapshot;
    const sides = sidesOf(played, snapshot.slots);
    const toPlayers = (ids: number[]): PlayerDto[] => ids.flatMap((id) => byId.get(id) ?? []);
    const teams: [PlayerDto[], PlayerDto[]] = [toPlayers(sides[0]), toPlayers(sides[1])];
    const before = ratingsOf(data.ratings, played, sides);
    const odds = liveOdds(before[0]!, before[1]!, score);
    const winner = winnerOf(score);
    const shown = (chance: number) => (winner === null ? Math.min(MAX_CHANCE, Math.max(MIN_CHANCE, chance)) : chance);
    return {
      format: played,
      score,
      teams,
      winner,
      odds,
      names: (t: Side) => firstNames(teams[t].map((p) => p.name)),
      chance: (t: Side) => percent(shown(odds[t].chance)),
      saveHref: `/matches/new?${new URLSearchParams({
        from: 'scorer',
        format: played,
        side1: sides[0].join(','),
        side2: sides[1].join(','),
        score: `${score[0]}-${score[1]}`,
      })}`,
    };
  });

  const playing = $derived(game !== null && game.winner === null);
  $effect(() => {
    if (playing) return keepAwake();
  });

  // al acabar, guardar es un toque: jugadores, resultado y hora ya se saben. revisar va al formulario relleno. la
  // revancha guarda y vuelve a 0–0 con los mismos equipos, con el elo ya movido por este partido
  async function saveGame(rematch = false) {
    if (!snapshot || !game) return;
    saving = true;
    saveError = null;
    const playedAt = Date.now();
    try {
      const { id } = await api.createMatch({
        format: game.format,
        side1: game.teams[0].map((p) => p.id),
        side2: game.teams[1].map((p) => p.id),
        score1: game.score[0],
        score2: game.score[1],
        playedAt,
      });
      if (rematch) {
        snapshot = { ...snapshot, score: [0, 0], history: [] };
        saveScorer(snapshot);
        await invalidateAll();
        players = data.players;
        savedToast = true;
        return;
      }
      const played = game.format;
      clearScorer();
      snapshot = null;
      await goto(`/matches?season=${seasonOf(playedAt)}&format=${played}&saved=${id}`, { invalidateAll: true });
    } catch (err) {
      saveError = err instanceof ApiError && err.status !== 500 ? m.error_save_game() : m.error_generic();
    } finally {
      saving = false;
    }
  }
</script>

<svelte:head><title>{m.scorer_title()} · {m.app_name()}</title></svelte:head>

<AppBar title={m.nav_scorer()} />

{#snippet change(value: number | undefined)}
  {#if value === undefined}<span class="none">—</span>{:else}<Delta {value} dark />{/if}
{/snippet}

<main class="page">
  {#if !game}
    <Segmented
      label={m.format_label()}
      value={format}
      onchange={(v: Format) => (format = v)}
      options={[
        { value: FORMAT.doubles, label: m.format_doubles() },
        { value: FORMAT.singles, label: m.format_singles() },
      ]}
    />
    <Segmented
      label={m.setup_mode()}
      value={mode}
      onchange={(v: SetupMode) => (mode = v)}
      options={[
        { value: SETUP.pick, label: m.setup_pick() },
        { value: SETUP.draw, label: m.setup_draw() },
      ]}
    />
    {#if mode === SETUP.draw}
      <MatchDraw {players} {format} ratings={data.ratings} me={me!.id} onstart={startDrawn} />
    {:else}
      <TeamPicker bind:players bind:slots {format} />
      <button type="button" class="primary" disabled={!ready} onclick={start}>{m.scorer_start()}</button>
    {/if}
  {:else}
    {#if game.winner !== null}
      <div class="over-card">
        <strong>{m.game_over({ names: game.names(game.winner) })}</strong>
        <span>{m.game_over_score({ score: `${Math.max(...game.score)}–${Math.min(...game.score)}` })}</span>
        <div class="save-actions">
          <button type="button" class="save-now" disabled={saving} onclick={() => saveGame()}>{m.save_match()}</button>
          <button type="button" class="save-now rematch" disabled={saving} onclick={() => saveGame(true)}>{m.save_and_rematch()}</button>
        </div>
        <a href={game.saveHref} class="review">{m.review_before_saving()}</a>
        {#if saveError}<p class="save-error" role="alert">{saveError}</p>{/if}
      </div>
    {/if}

    <div class="teams">
      {#each SIDES as t (t)}
        <button
          type="button"
          class="team"
          class:won={game.winner === t}
          disabled={game.winner !== null}
          aria-label={m.point_for({ names: game.names(t) })}
          onclick={() => point(t)}
        >
          <span class="badge" class:on={game.winner === t} class:empty={game.winner !== null && game.winner !== t}>
            {game.winner === null ? m.win_chance({ pct: game.chance(t) }) : m.badge_winner()}
          </span>
          <span class="score num">{game.score[t]}</span>
          <span class="team-names">
            {#each game.teams[t] as player (player.id)}<span>{player.shortName}</span>{/each}
          </span>
        </button>
      {/each}
    </div>

    <section class="stake card-navy" aria-labelledby="stake-title">
      <div class="stake-row head">
        <span id="stake-title">{m.elo_at_stake()}</span>
        <span>{m.if_win()}</span>
        <span>{m.if_lose()}</span>
      </div>
      {#each SIDES as t (t)}
        <div class="stake-team">
          {#each game.teams[t] as player, i (player.id)}
            <div class="stake-row">
              <span class="who">{player.shortName}</span>
              {@render change(game.odds[t].deltas?.[t][i])}
              {@render change(game.odds[rival(t)].deltas?.[t][i])}
            </div>
          {/each}
        </div>
      {/each}
    </section>

    <div class="controls">
      <button type="button" class="secondary" onclick={undo} disabled={!snapshot?.history.length}>{m.undo()}</button>
      <button type="button" class="secondary" onclick={restart}>{m.restart()}</button>
      <a href={game.saveHref} class="primary">{m.finish()}</a>
    </div>
  {/if}
</main>

{#if savedToast}
  <Toast ondone={() => (savedToast = false)}><strong>{m.match_saved()}</strong></Toast>
{/if}

<style>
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
  .over-card {
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    text-align: center;
    border-radius: var(--radius-m);
    background: var(--green);
    color: var(--ink);
  }
  .over-card strong {
    font-family: var(--font-title);
    font-size: 24px;
  }
  .save-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }
  .save-now {
    height: 48px;
    padding: 0 20px;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--navy);
    color: var(--paper);
    font-weight: 700;
    font-size: 16px;
  }
  .save-now.rematch {
    background: var(--paper);
    color: var(--ink);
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
  .team.won {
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
    font-variant-numeric: tabular-nums;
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
  .stake {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .stake-row {
    min-height: 28px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) repeat(2, 76px);
    align-items: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 700;
  }
  .stake-row > :not(:first-child) {
    justify-self: end;
  }
  .head {
    font-size: 12px;
    font-weight: 600;
    color: var(--on-dark-soft);
  }
  .who {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .stake-team + .stake-team {
    border-top: 1px solid var(--navy-raised);
    padding-top: 4px;
  }
  .none {
    font-size: 12px;
    color: var(--on-dark-soft);
  }
  .controls {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
</style>
