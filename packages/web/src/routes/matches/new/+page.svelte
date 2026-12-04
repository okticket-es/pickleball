<!-- registrar o corregir un partido (cuelga de partidos): jugadores por hueco, un resultado a 7 validado con las reglas compartidas y la
     vista previa del elo (lo esperado frente a lo que cuenta el resultado) -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    ELO_BASE,
    FORMAT,
    eloDelta,
    expectedScore,
    matchError,
    resultScore,
    seasonOf,
    teamRating,
    type Format,
    type MatchError,
  } from '@pickleball/contracts';
  import AppBar from '$lib/components/AppBar.svelte';
  import Segmented from '$lib/components/Segmented.svelte';
  import TeamPicker from '$lib/components/TeamPicker.svelte';
  import { api, ApiError } from '$lib/api';
  import { firstNames, percent, signedDelta, when } from '$lib/format';
  import { clearScorer } from '$lib/scorer-store';
  import { sidesOf } from '$lib/slots';
  import * as m from '$lib/paraglide/messages';

  let { data } = $props();

  const ERRORS: Record<string, () => string> = {
    tie: m.error_tie,
    score: m.error_score,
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
    data.fromScorer ? '/scorer' : data.editing ? `/matches?season=${data.editing.season}` : '/matches',
  );
  // la hora casi siempre es «ahora»: se esconde en «más opciones» y el resumen dice cuál va
  const whenSummary = $derived(
    !data.editing && playedAt === initialPlayedAt ? m.when_now() : when(new Date(playedAt).getTime()),
  );
  const sides = $derived(sidesOf(format, slots));
  const rule = $derived(
    matchError({ format, side1: sides[0], side2: sides[1], score1: score1 ?? -1, score2: score2 ?? -1 }),
  );
  const scored = $derived(score1 !== null && score2 !== null);
  const byId = $derived(new Map(players.map((p) => [p.id, p])));
  const namesOf = (ids: number[]) => firstNames(ids.map((id) => byId.get(id)?.name ?? ''));

  const preview = $derived.by(() => {
    if (rule || data.editing || score1 === null || score2 === null) return null;
    const rating = (ids: number[]) => teamRating(ids.map((id) => data.ratings[format][id] ?? ELO_BASE));
    const [r1, r2] = [rating(sides[0]), rating(sides[1])];
    const expected1 = expectedScore(r1, r2);
    const delta = eloDelta(r1, r2, score1, score2);
    const favourite = expected1 >= 0.5 ? 0 : 1;
    const result1 = resultScore(score1, score2);
    return {
      line: m.elo_preview({
        names: namesOf(sides[favourite]),
        expected: percent(favourite === 0 ? expected1 : 1 - expected1),
        score: favourite === 0 ? `${score1}–${score2}` : `${score2}–${score1}`,
        result: percent(favourite === 0 ? result1 : 1 - result1),
      }),
      sides: [
        { delta, names: namesOf(sides[0]) },
        { delta: -delta, names: namesOf(sides[1]) },
      ],
    };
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
    if (rule) {
      failure = ERRORS[rule]?.() ?? m.error_generic();
      return;
    }
    saving = true;
    failure = null;
    const when = new Date(playedAt).getTime();
    const body = { format, side1: sides[0], side2: sides[1], score1: score1!, score2: score2!, playedAt: when };
    try {
      if (data.editing) await api.updateMatch(data.editing.id, body);
      else await api.createMatch(body);
      if (data.fromScorer) clearScorer();
      await goto(`/matches?season=${seasonOf(when)}`, { invalidateAll: true });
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
      await goto(`/matches?season=${data.editing.season}`, { invalidateAll: true });
    } catch (err) {
      failure = describe(err);
    }
  }
</script>

<svelte:head><title>{data.editing ? m.edit_match_title() : m.new_match_title()} · {m.app_name()}</title></svelte:head>

<AppBar title={data.editing ? m.edit_match_title() : m.new_match_title()} back={parent} />

<form class="page" onsubmit={save}>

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
      <summary>{m.more_options()} · {m.played_at_label()}: {whenSummary}</summary>
      <label class="when">
        <span class="label">{m.played_at_label()}</span>
        <input type="datetime-local" bind:value={playedAt} required />
      </label>
    </details>
  </div>

  {#if preview}
    <div class="preview" aria-live="polite">
      <span class="preview-line">{preview.line}</span>
      {#each preview.sides as side, i (i)}
        <span class="preview-side">
          <span class:up={side.delta > 0} class:down={side.delta < 0}>{signedDelta(side.delta)}</span>
          {side.names}
        </span>
      {/each}
    </div>
  {/if}

  {#if failure}<p class="error" role="alert">{failure}</p>{/if}

  <div class="actions">
    <p class="note">{m.save_note()}</p>
    <button type="submit" class="save" disabled={saving}>{m.save_match()}</button>
    {#if data.editing}
      <button type="button" class="delete" onclick={remove}>{m.delete_match()}</button>
    {/if}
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
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-soft);
    cursor: pointer;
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
    border-radius: var(--radius-m);
    background: var(--navy);
    color: var(--paper);
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .preview-line {
    font-size: 12px;
    font-weight: 600;
    color: var(--on-dark-soft);
  }
  .preview-side {
    font-size: 14px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .up {
    color: var(--green);
  }
  .down {
    color: var(--red-soft);
  }
  .actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .note {
    margin: 0;
    font-size: 11px;
    color: var(--ink-soft);
    text-align: center;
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
  .delete {
    height: var(--touch);
    border: 0;
    background: transparent;
    color: var(--red-ink);
    font-weight: 700;
  }
</style>
