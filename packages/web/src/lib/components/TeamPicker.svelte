<!-- elegir jugadores: se toca un hueco de un equipo y luego un jugador. los habituales primero (la api los ordena),
     con buscador para el resto; también da de alta a quien aún no ha entrado -->
<script lang="ts">
  import type { Format, RosterPlayerDto } from '@pickleball/contracts';
  import Avatar from './Avatar.svelte';
  import { api, ApiError } from '$lib/api';
  import { teamSlots, type Slots } from '$lib/slots';
  import * as m from '$lib/paraglide/messages';

  let {
    players = $bindable(),
    format,
    slots = $bindable(),
  }: { players: RosterPlayerDto[]; format: Format; slots: Slots } = $props();

  // los habituales que caben sin buscar; el resto, con «ver todos» o el buscador
  const PREVIEW = 9;

  // null: el primer hueco libre (o el primero, si están todos)
  let active = $state<number | null>(null);
  let adding = $state(false);
  let name = $state('');
  let email = $state('');
  let addError = $state<string | null>(null);
  let query = $state('');
  let showAll = $state(false);

  const teams = $derived(teamSlots(format));
  const order = $derived(teams.flat());
  const current = $derived(
    active !== null && order.includes(active) ? active : (order.find((k) => slots[k] === null) ?? order[0]!),
  );
  const byId = $derived(new Map(players.map((p) => [p.id, p])));
  const used = $derived(new Set(order.map((k) => slots[k])));
  const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const found = $derived(query.trim() ? players.filter((p) => fold(p.name).includes(fold(query.trim()))) : players);
  const visible = $derived(query.trim() || showAll ? found : found.slice(0, PREVIEW));
  const hidden = $derived(found.length - visible.length);

  function pick(id: number) {
    const next = slots.map((s) => (s === id ? null : s));
    next[current] = id;
    slots = next;
    query = '';
    active = order.find((k) => next[k] === null) ?? order[(order.indexOf(current) + 1) % order.length]!;
  }

  async function add(event: SubmitEvent) {
    event.preventDefault();
    try {
      const player = await api.addPlayer({ name, email });
      // recién dado de alta: justo después de quien registra, para que se vea sin buscar
      players = [players[0]!, player, ...players.slice(1)];
      pick(player.id);
      [adding, name, email, addError] = [false, '', '', null];
    } catch (err) {
      addError = err instanceof ApiError && err.code === 'player_exists' ? m.error_player_exists() : m.error_invalid_player();
    }
  }
</script>

<div class="picker">
  <div class="teams">
    {#each teams as keys, t (t)}
      <div class="team">
        <span class="label">{m.team_label({ n: t + 1 })}</span>
        {#each keys as key (key)}
          {@const player = slots[key] ? byId.get(slots[key]) : undefined}
          <button type="button" class="slot" aria-pressed={key === current} onclick={() => (active = key)}>
            {#if player}
              <Avatar {player} size={28} />
              <span class="slot-name">{player.shortName}</span>
            {:else}
              <span class="slot-empty" aria-hidden="true">+</span>
              <span class="slot-name">{m.player_slot_empty()}</span>
            {/if}
          </button>
        {/each}
      </div>
    {/each}
  </div>

  <span class="label">{m.pick_hint()}</span>
  <input class="search" type="search" bind:value={query} placeholder={m.search_player()} aria-label={m.search_player()} autocomplete="off" />
  <div class="roster">
    {#each visible as player (player.id)}
      <button type="button" class="chip" class:used={used.has(player.id)} onclick={() => pick(player.id)}>
        <Avatar {player} size={28} />
        {player.shortName}
      </button>
    {/each}
    {#if hidden > 0}
      <button type="button" class="chip more" onclick={() => (showAll = true)}>{m.show_all_players({ count: hidden })}</button>
    {/if}
    {#if query.trim() && found.length === 0}
      <span class="none">{m.no_player_found()}</span>
    {/if}
    <button type="button" class="chip add" aria-expanded={adding} onclick={() => (adding = !adding)}>
      + {m.add_player()}
    </button>
  </div>

  {#if adding}
    <form class="add-form" onsubmit={add}>
      <label>
        <span class="label">{m.add_player_name()}</span>
        <input bind:value={name} required minlength="2" autocomplete="off" />
      </label>
      <label>
        <span class="label">{m.add_player_email()}</span>
        <input bind:value={email} type="email" required autocomplete="off" />
      </label>
      <p class="hint">{m.add_player_hint()}</p>
      {#if addError}<p class="error" role="alert">{addError}</p>{/if}
      <div class="add-actions">
        <button type="button" class="ghost" onclick={() => (adding = false)}>{m.cancel()}</button>
        <button type="submit" class="primary">{m.add_player_submit()}</button>
      </div>
    </form>
  {/if}
</div>

<style>
  .picker {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .label {
    font-size: 12px;
    font-weight: 700;
    color: var(--ink-soft);
  }
  .teams {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .team {
    padding: 10px;
    border-radius: var(--radius-m);
    background: var(--paper);
    box-shadow: var(--shadow-card);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .slot {
    height: var(--touch);
    border: 0;
    border-radius: var(--radius-s);
    background: var(--mist);
    color: var(--ink);
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 8px;
    font-weight: 600;
    font-size: 14px;
    text-align: left;
  }
  .slot[aria-pressed='true'] {
    box-shadow: inset 0 0 0 2px var(--green-line);
  }
  .slot-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .slot-empty {
    width: 28px;
    height: 28px;
    flex: none;
    display: grid;
    place-items: center;
    border-radius: var(--radius-pill);
    background: var(--line);
    color: var(--ink);
    font-weight: 800;
  }
  .roster {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chip {
    height: 36px;
    border: 0;
    border-radius: var(--radius-pill);
    padding: 0 12px 0 4px;
    display: flex;
    align-items: center;
    gap: 6px;
    background: var(--paper);
    color: var(--ink);
    font-size: 13px;
    font-weight: 600;
    box-shadow: var(--shadow-card);
  }
  .chip.used {
    background: var(--green);
    color: var(--ink);
  }
  .chip.add,
  .chip.more {
    padding: 0 12px;
    color: var(--green-ink);
  }
  .search {
    height: var(--touch);
    border: 0;
    border-radius: var(--radius-s);
    padding: 0 12px;
    background: var(--paper);
    box-shadow: var(--shadow-card);
  }
  .none {
    align-self: center;
    font-size: 13px;
    color: var(--ink-soft);
  }
  .add-form {
    padding: 12px;
    border-radius: var(--radius-m);
    background: var(--paper);
    box-shadow: var(--shadow-card);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .add-form label {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  input {
    height: var(--touch);
    border: 0;
    border-radius: var(--radius-s);
    padding: 0 12px;
    background: var(--mist);
    color: var(--ink);
  }
  .hint {
    margin: 0;
    font-size: 12px;
    color: var(--ink-soft);
  }
  .error {
    margin: 0;
    font-size: 12px;
    font-weight: 600;
    color: var(--red-ink);
  }
  .add-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
  .ghost,
  .primary {
    height: 40px;
    padding: 0 16px;
    border: 0;
    border-radius: var(--radius-pill);
    font-weight: 700;
  }
  .ghost {
    background: transparent;
    color: var(--ink);
  }
  .primary {
    background: var(--green);
    color: var(--ink);
  }
</style>
