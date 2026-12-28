<!-- marcador en vivo (pestaña): preparación (modalidad y jugadores, elegidos a mano o sorteados entre los presentes con
     MatchDraw) y el partido punto a punto. un toque en un equipo es un punto suyo; debajo, la probabilidad de ganar de
     cada lado en una barra y el elo de cada jugador si gana y si pierde (contracts/live-odds.ts): aproximado (≈), salvo
     lo que cierra el partido con el siguiente punto, que es exacto y va resaltado. sin saque: solo cuenta puntos.
     deshacer y, al acabar, guardar de un toque, guardar y empezar la revancha con los mismos equipos o revisar en el
     formulario relleno. en juego la pantalla no se desplaza: los equipos crecen hasta llenar lo que queda (en escritorio,
     con la previsión y los botones al lado). con teclado, ← y → son un punto del equipo de la izquierda o de la derecha y
     Z deshace, sin nada en pantalla que lo diga (juan, 28/12) -->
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
  import PageHead from '$lib/components/PageHead.svelte';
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

  // las teclas del partido; mantener una pulsada no suma más puntos y un campo con el foco se las queda
  const KEYS: Record<string, () => void> = { ArrowLeft: () => point(0), ArrowRight: () => point(1), z: undo, Z: undo };
  function keys(event: KeyboardEvent) {
    const action = KEYS[event.key];
    if (!snapshot || !action || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target instanceof Element && event.target.closest('input, select, textarea')) return;
    event.preventDefault();
    action();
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
      // a un punto de ganar: su elo de ganar es exacto
      point: winner === null ? (SIDES.find((t) => odds[t].exact) ?? null) : null,
      names: (t: Side) => firstNames(teams[t].map((p) => p.name)),
      share: (t: Side) => shown(odds[t].chance),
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
<svelte:window onkeydown={keys} />

<AppBar title={m.nav_scorer()} />

<!-- exacto sin ≈; resaltado, lo que cierra el partido con el siguiente punto -->
{#snippet change(value: number | undefined, exact: boolean, marked: boolean)}
  <span class="value" class:marked>
    {#if value === undefined}<span class="none">—</span>{:else}<Delta {value} dark approx={!exact} />{/if}
  </span>
{/snippet}

<main class="page" class:live={game !== null} class:setup={game === null}>
  {#if !game}
    <PageHead title={m.nav_scorer()} />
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
    <div class="board">
      {#each SIDES as t (t)}
        <button
          type="button"
          class="team"
          class:won={game.winner === t}
          class:lost={game.winner === rival(t)}
          class:point={game.point === t}
          disabled={game.winner !== null}
          aria-label={m.point_for({ names: game.names(t) })}
          onclick={() => point(t)}
        >
          <span class="team-names">
            {#each game.teams[t] as player (player.id)}<span>{player.shortName}</span>{/each}
          </span>
          <span class="score num">{game.score[t]}</span>
          <span class="state" class:on={game.winner === t || game.point === t}>
            {game.winner === t ? m.badge_winner() : m.game_point()}
          </span>
        </button>
      {/each}
    </div>

    <div class="side">
    <section class="forecast card-navy" aria-labelledby="stake-title">
      <div
        class="chance"
        role="img"
        aria-label={m.chance_aria({ one: game.names(0), pctOne: game.chance(0), two: game.names(1), pctTwo: game.chance(1) })}
      >
        <div class="pcts num">
          {#each SIDES as t (t)}<span>{game.chance(t)}</span>{/each}
        </div>
        <div class="bar">
          {#each SIDES as t (t)}<span class="side-{t}" style:flex-grow={game.share(t)}></span>{/each}
        </div>
      </div>
      <h2 id="stake-title" class="stake-title">{game.winner === null ? m.elo_at_stake() : m.elo_result()}</h2>
      <div class="stake">
        {#each SIDES as t (t)}
          <ul class="stake-team">
            {#each game.teams[t] as player, i (player.id)}
              <li>
                <span class="who">{player.shortName}</span>
                <span class="values">
                  {#if game.winner === null}
                    {@render change(game.odds[t].deltas?.[t][i], game.odds[t].exact, game.odds[t].exact)}
                    {@render change(game.odds[rival(t)].deltas?.[t][i], game.odds[rival(t)].exact, game.odds[rival(t)].exact)}
                  {:else}
                    {@render change(game.odds[game.winner].deltas?.[t][i], true, false)}
                  {/if}
                </span>
              </li>
            {/each}
          </ul>
        {/each}
      </div>
    </section>

    {#if game.winner !== null}
      <div class="save-actions">
        <button type="button" class="primary" disabled={saving} onclick={() => saveGame()}>{m.save_match()}</button>
        <button type="button" class="secondary" disabled={saving} onclick={() => saveGame(true)}>{m.save_and_rematch()}</button>
      </div>
      {#if saveError}<p class="save-error" role="alert">{saveError}</p>{/if}
    {/if}
    <div class="controls">
      <button type="button" class="secondary" onclick={undo} disabled={!snapshot?.history.length}>{m.undo()}</button>
      <button type="button" class="secondary" onclick={restart}>{m.restart()}</button>
      <a href={game.saveHref} class={game.winner === null ? 'primary' : 'secondary'}>
        {game.winner === null ? m.finish() : m.review()}
      </a>
    </div>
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
  .save-actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .save-error {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--red-ink);
  }
  /* en juego, la página es justo la pantalla entre las barras: sin el hueco del Fab de las listas */
  :global(.tabs:has(> .live)) {
    padding-bottom: calc(var(--tabbar-h) + var(--safe-bottom));
  }
  .live {
    height: calc(100dvh - var(--safe-top) - var(--appbar-h) - var(--tabbar-h) - var(--safe-bottom));
    padding-bottom: 12px;
  }
  .board {
    flex: 1;
    min-height: 200px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: minmax(0, 1fr);
    gap: 10px;
  }
  .team {
    border: 0;
    border-radius: var(--radius-l);
    background: var(--paper);
    color: var(--ink);
    box-shadow: var(--shadow-card);
    padding: 14px 10px 12px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    touch-action: manipulation;
    transition: box-shadow 150ms ease;
  }
  .team.point {
    box-shadow: inset 0 0 0 3px var(--lavender), var(--shadow-card);
  }
  .team.won {
    box-shadow: inset 0 0 0 3px var(--green-line), var(--shadow-card);
  }
  .team:active:not(:disabled) {
    transform: scale(0.98);
  }
  .team-names {
    display: flex;
    flex-direction: column;
    align-items: center;
    font-family: var(--font-title);
    font-size: 15px;
    font-weight: 700;
    line-height: 1.3;
  }
  .score {
    font-size: clamp(96px, 17dvh, 150px);
    line-height: 0.9;
    letter-spacing: -0.03em;
  }
  .lost .score {
    color: var(--line-strong);
  }
  .state {
    height: 26px;
    padding: 0 12px;
    border-radius: var(--radius-pill);
    background: var(--lavender-soft);
    font-size: 12px;
    font-weight: 800;
    display: flex;
    align-items: center;
    visibility: hidden;
  }
  .state.on {
    visibility: visible;
  }
  .won .state {
    background: var(--green);
  }
  .forecast {
    padding: 14px 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .chance {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .pcts {
    display: flex;
    justify-content: space-between;
    font-size: 20px;
    line-height: 1;
  }
  .bar {
    height: 10px;
    display: flex;
    gap: 2px;
  }
  .bar span {
    min-width: 4px;
    flex-basis: 0;
    border-radius: 4px;
    transition: flex-grow 300ms ease;
  }
  .bar .side-0 {
    background: var(--lavender);
  }
  .bar .side-1 {
    background: var(--paper);
  }
  .stake-title {
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 600;
    color: var(--on-dark-soft);
  }
  .stake {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    --delta-size: 15px;
  }
  .stake-team {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .stake-team + .stake-team {
    border-left: 1px solid var(--navy-raised);
    padding-left: 14px;
  }
  .stake-team li {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .who {
    font-size: 13px;
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .values {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
  }
  .value {
    justify-self: start;
    padding: 2px 8px;
    margin-left: -8px;
    border-radius: var(--radius-pill);
  }
  .value.marked {
    background: var(--navy-raised);
  }
  .none {
    font-size: 15px;
    color: var(--on-dark-soft);
  }
  .controls {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  /* escritorio: la preparación en una columna; en juego, los equipos a lo alto y al lado la previsión arriba y los botones
     abajo, sin barra inferior */
  @media (min-width: 1024px) {
    .setup {
      max-width: 760px;
    }
    :global(.tabs:has(> .live)) {
      padding-bottom: 0;
    }
    .live {
      height: calc(100dvh - var(--safe-top) - var(--appbar-h));
      padding-block: 24px;
      flex-direction: row;
    }
    .board {
      gap: 16px;
    }
    .team {
      padding: 28px 16px 24px;
    }
    .team-names {
      font-size: 22px;
    }
    .score {
      font-size: clamp(120px, 28dvh, 240px);
    }
    .state {
      height: 30px;
      padding: 0 14px;
      font-size: 13px;
    }
    .side {
      flex: none;
      width: 380px;
      gap: 16px;
    }
    .forecast {
      padding: 20px;
      gap: 16px;
    }
    .pcts {
      font-size: 28px;
    }
    .bar {
      height: 12px;
    }
    .stake {
      --delta-size: 16px;
    }
    .who {
      font-size: 14px;
    }
    .controls {
      margin-top: auto;
    }
  }
</style>
