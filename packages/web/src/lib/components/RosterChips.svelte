<!-- la lista de jugadores en píldoras: los habituales primero (la api los ordena), con buscador y «ver todos» para el
     resto. la usan el selector de equipos (un toque elige para el hueco activo) y el sorteo (un toque marca presente) -->
<script lang="ts">
  import type { RosterPlayerDto } from '@pickleball/contracts';
  import Avatar from './Avatar.svelte';
  import * as m from '$lib/paraglide/messages';

  let {
    players,
    selected,
    onpick,
    onadd,
    adding = false,
  }: {
    players: RosterPlayerDto[];
    selected: ReadonlySet<number>;
    onpick: (id: number) => void;
    /** con él, una píldora más al final para dar de alta a alguien. */
    onadd?: () => void;
    adding?: boolean;
  } = $props();

  // los habituales que caben sin buscar; el resto, con «ver todos» o el buscador
  const PREVIEW = 9;

  let query = $state('');
  let showAll = $state(false);

  const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const found = $derived(query.trim() ? players.filter((p) => fold(p.name).includes(fold(query.trim()))) : players);
  const visible = $derived(query.trim() || showAll ? found : found.slice(0, PREVIEW));
  const hidden = $derived(found.length - visible.length);

  function pick(id: number) {
    onpick(id);
    query = '';
  }
</script>

<input class="search" type="search" bind:value={query} placeholder={m.search_player()} aria-label={m.search_player()} autocomplete="off" />
<div class="roster">
  {#each visible as player (player.id)}
    <button type="button" class="chip" class:used={selected.has(player.id)} aria-pressed={selected.has(player.id)} onclick={() => pick(player.id)}>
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
  {#if onadd}
    <button type="button" class="chip add" aria-expanded={adding} onclick={onadd}>+ {m.add_player()}</button>
  {/if}
</div>

<style>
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
    color: var(--ink);
  }
  .none {
    align-self: center;
    font-size: 13px;
    color: var(--ink-soft);
  }
</style>
