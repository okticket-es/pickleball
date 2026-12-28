<!-- registrar o corregir un partido (cuelga de partidos): jugadores por hueco, un resultado a 7 validado con las reglas compartidas y la
     vista previa del elo (lo esperado frente a lo que cuenta el resultado). en escritorio, el formulario a la izquierda y
     la vista previa con guardar al lado, siempre a la vista -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    FORMAT,
    matchElo,
    matchError,
    playedAtError,
    seasonOf,
    type Format,
    type MatchError,
  } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import EloBreakdown, { type BreakdownSide } from '$lib/components/EloBreakdown.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import PageHead from '$lib/components/PageHead.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import TeamPicker from '$lib/components/TeamPicker.svelte';
  import { api, ApiError } from '$lib/api';
  import { when } from '$lib/format';
  import { ratingsOf } from '$lib/ratings';
  import { clearScorer } from '$lib/scorer-store';
  import { sidesOf } from '$lib/slots';
  import * as m from '$lib/paraglide/messages';

  let { data } = $props();

  const ERRORS: Record<string, () => string> = {
    tie: m.error_tie,
    score: m.error_score,
    played_at: m.error_played_at,
    side_size: m.error_side_size,
    repeated_player: m.error_repeated_player,
    unknown_player: m.error_unknown_player,
    forbidden: m.error_forbidden,
    not_found: m.error_not_found,
  };
  // los que se ven mientras se escribe: los de jugadores esperan a que se intente guardar
  const LIVE_ERRORS: MatchError[] = ['tie', 'score'];

  // el formulario arranca con lo que trae la carga y desde ahí es del usuario: copiarlo una vez es lo buscado
  // svelte-ignore state_referenced_locally
  const { form, players: loaded } = data;
  let players = $state(loaded);
  let format = $state<Format>(form.format);
  let slots = $state(form.slots);
  let score1 = $state<number | null>(form.score1);
  let score2 = $state<number | null>(form.score2);
  const initialPlayedAt = toLocalInput(form.playedAt);
  let playedAt = $state(initialPlayedAt);
  let saving = $state(false);
  let failure = $state<string | null>(null);

  // cuelga de partidos; si viene del marcador, vuelve al marcador
  const parent = $derived(
    data.fromScorer
      ? '/scorer'
      : data.editing
        ? `/matches?season=${data.editing.season}&format=${data.editing.format}`
        : '/matches',
  );
  // la hora casi siempre es «ahora»: se esconde en «más opciones» y el resumen dice cuál va
  const whenSummary = $derived(
    !data.editing && playedAt === initialPlayedAt ? m.when_now() : when(new Date(playedAt).getTime()),
  );
  const sides = $derived(sidesOf(format, slots));
  const rule = $derived(
    matchError({ format, side1: sides[0], side2: sides[1], score1: score1 ?? -1, score2: score2 ?? -1 }),
  );
  // sin tocar la fecha va la de siempre (el campo no tiene segundos): así se puede corregir un partido antiguo
  const playedAtMs = $derived(playedAt === initialPlayedAt ? form.playedAt : new Date(playedAt).getTime());
  const dateRule = $derived(playedAt === initialPlayedAt ? null : playedAtError(playedAtMs, Date.now()));
  const scored = $derived(score1 !== null && score2 !== null);
  const byId = $derived(new Map(players.map((p) => [p.id, p])));

  const preview = $derived.by(() => {
    if (rule || data.editing || score1 === null || score2 === null) return null;
    const before = ratingsOf(data.ratings, format, sides);
    const elo = matchElo(before[0]!, before[1]!, score1, score2);
    const side = (s: 0 | 1, score: number): BreakdownSide => ({
      names: sides[s].map((id) => byId.get(id)?.shortName ?? ''),
      score,
      before: before[s]!,
      ...elo.sides[s],
    });
    return { sides: [side(0, score1), side(1, score2)] as [BreakdownSide, BreakdownSide], multiplier: elo.multiplier };
  });

  function toLocalInput(ms: number): string {
    const d = new Date(ms);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  }

  const describe = (err: unknown): string =>
    err instanceof ApiError ? (ERRORS[err.code]?.() ?? m.error_generic()) : m.error_generic();

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const blocked = rule ?? dateRule;
    if (blocked) {
      failure = ERRORS[blocked]?.() ?? m.error_generic();
      return;
    }
    saving = true;
    failure = null;
    const when = playedAtMs;
    const body = { format, side1: sides[0], side2: sides[1], score1: score1!, score2: score2!, playedAt: when };
    try {
      if (data.editing) await api.updateMatch(data.editing.id, body);
      const id = data.editing?.id ?? (await api.createMatch(body)).id;
      if (data.fromScorer) clearScorer();
      await goto(`/matches?season=${seasonOf(when)}&format=${format}&saved=${id}`, { invalidateAll: true });
    } catch (err) {
      failure = describe(err);
    } finally {
      saving = false;
    }
  }

  async function remove() {
    if (!data.editing || !confirm(m.delete_confirm())) return;
    try {
      await api.deleteMatch(data.editing.id);
      await goto(`/matches?season=${data.editing.season}&format=${data.editing.format}`, { invalidateAll: true });
    } catch (err) {
      failure = describe(err);
    }
  }
</script>

<svelte:head><title>{data.editing ? m.edit_match_title() : m.new_match_title()} · {m.app_name()}</title></svelte:head>

<AppBar title={data.editing ? m.edit_match_title() : m.new_match_title()} back={parent} />

<form class="page" onsubmit={save}>
  <PageHead title={data.editing ? m.edit_match_title() : m.new_match_title()} back={parent} />

  <div class="split">
  <div class="stack main">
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

  <div class="card result">
    <span class="label">{m.result_label()}</span>
    <div class="scores">
      <label>
        <span class="visually-hidden">{m.score_for_team({ n: 1 })}</span>
        <span aria-hidden="true" class="label">{m.team_label({ n: 1 })}</span>
        <input type="number" inputmode="numeric" min="0" bind:value={score1} required />
      </label>
      <span class="dash" aria-hidden="true">–</span>
      <label>
        <span class="visually-hidden">{m.score_for_team({ n: 2 })}</span>
        <span aria-hidden="true" class="label">{m.team_label({ n: 2 })}</span>
        <input type="number" inputmode="numeric" min="0" bind:value={score2} required />
      </label>
    </div>
    {#if scored && rule && LIVE_ERRORS.includes(rule)}
      <p class="error" role="alert">{ERRORS[rule]?.()}</p>
    {/if}
    <details class="more">
      <summary>{m.more_options()} · {m.played_at_label()}: {whenSummary} <Icon name="chevron" size={14} stroke={2.4} /></summary>
      <label class="when">
        <span class="label">{m.played_at_label()}</span>
        <input type="datetime-local" bind:value={playedAt} required />
      </label>
      {#if dateRule}<p class="error" role="alert">{ERRORS[dateRule]?.()}</p>{/if}
    </details>
  </div>
  </div>

  <div class="stack side">
  {#if preview}
    <div class="preview card-navy" aria-live="polite">
      <EloBreakdown dark {...preview} />
    </div>
  {/if}

  {#if failure}<p class="error" role="alert">{failure}</p>{/if}

  <div class="actions">
    <button type="submit" class="save" disabled={saving}>{m.save_match()}</button>
    {#if data.editing}
      <button type="button" class="delete" onclick={remove}>{m.delete_match()}</button>
    {/if}
  </div>
  </div>
  </div>
</form>

<style>
  .result {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .scores {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 20px minmax(0, 1fr);
    align-items: end;
    gap: 8px;
  }
  .scores label,
  .when {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .scores input {
    height: 56px;
    border: 0;
    border-radius: 12px;
    background: var(--mist);
    text-align: center;
    font-family: var(--font-title);
    font-weight: 800;
    font-size: 28px;
    min-width: 0;
  }
  .dash {
    padding-bottom: 16px;
    text-align: center;
    color: var(--ink-soft);
  }
  .more summary {
    min-height: var(--touch);
    display: flex;
    align-items: center;
    gap: 4px;
    list-style: none;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-soft);
    cursor: pointer;
  }
  .more[open] summary :global(svg) {
    transform: rotate(180deg);
  }
  .when input {
    height: var(--touch);
    border: 0;
    border-radius: var(--radius-s);
    padding: 0 8px;
    background: var(--mist);
    min-width: 0;
  }
  .error {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--red-ink);
  }
  .preview {
    padding: 12px 14px;
    --breakdown-soft: var(--on-dark-soft);
  }
  .actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .save {
    height: 52px;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--green);
    color: var(--ink);
    font-weight: 700;
    font-size: 16px;
  }
  .save:disabled {
    background: var(--line-strong);
    color: var(--ink-soft);
  }
  @media (min-width: 1024px) {
    .main > :global(.segmented) {
      align-self: flex-start;
      width: 260px;
    }
    .side {
      position: sticky;
      top: calc(var(--safe-top) + var(--appbar-h) + 24px);
    }
    .preview {
      padding: 18px 20px;
    }
  }
  .delete {
    height: var(--touch);
    border: 0;
    background: transparent;
    color: var(--red-ink);
    font-weight: 700;
  }
</style>
