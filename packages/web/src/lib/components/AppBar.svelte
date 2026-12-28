<!-- la cabecera de toda la app (salvo /login): mismo alto, color y sitio en cada pantalla. en el móvil, una pestaña lleva
     la marca y una pantalla que cuelga de otra lleva volver a su pestaña, con el título; a la derecha, las acciones de la
     pantalla (temporada). en escritorio lleva siempre la marca, las pestañas (lib/nav.ts), las acciones y registrar
     partido; el título y volver bajan al cuerpo (PageHead) -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import Icon from './Icon.svelte';
  import { navTabs } from '$lib/nav';
  import * as m from '$lib/paraglide/messages';

  let { title, back, actions }: { title: string; back?: string; actions?: Snippet } = $props();

  const NEW_MATCH_PATH = '/matches/new';
  const tabs = $derived(page.data.me ? navTabs(page.data.me.id) : []);
</script>

<header>
  <div class="bar">
    {#if back}
      <a href={back} class="back mobile-only" aria-label={m.back()}><Icon name="back" /></a>
    {/if}
    <img src="/logo-on-dark.svg" alt="Okticket" class="logo" class:child={back} />
    <h1 class="mobile-only">{title}</h1>
    <nav class="desktop-only" aria-label={m.nav_label()}>
      {#each tabs as tab (tab.href)}
        <a href={tab.href} class="tab" aria-current={tab.match(page.url.pathname) ? 'page' : undefined}>
          <Icon name={tab.icon} size={20} />
          {tab.label}
        </a>
      {/each}
    </nav>
    <div class="end">
      {#if actions}{@render actions()}{/if}
      {#if page.url.pathname !== NEW_MATCH_PATH}
        <a href={NEW_MATCH_PATH} class="log desktop-only">
          <Icon name="plus" size={18} stroke={2.6} />
          {m.log_match()}
        </a>
      {/if}
    </div>
  </div>
</header>

<style>
  header {
    position: sticky;
    top: 0;
    z-index: 10;
    padding-top: var(--safe-top);
    background: var(--navy);
    color: var(--paper);
  }
  .bar {
    height: var(--appbar-h);
    padding: 0 var(--gutter);
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .logo {
    height: 20px;
  }
  .back {
    display: grid;
    place-items: center;
    width: var(--touch);
    height: var(--touch);
    margin: 0 -8px 0 -12px;
  }
  h1 {
    flex: 1;
    min-width: 0;
    font-size: 19px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .end {
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  @media (max-width: 1023.98px) {
    .logo.child {
      display: none;
    }
  }
  @media (min-width: 1024px) {
    .bar {
      max-width: var(--desktop-max);
      margin: 0 auto;
      gap: 32px;
    }
    nav {
      flex: 1;
      align-self: stretch;
      display: flex;
      gap: 4px;
    }
    .tab {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 0 14px;
      font-size: 14px;
      font-weight: 600;
      color: var(--on-dark-soft);
    }
    .tab:hover,
    .tab[aria-current='page'] {
      color: var(--paper);
    }
    .tab[aria-current='page'] {
      font-weight: 700;
      box-shadow: inset 0 -3px 0 var(--green);
    }
    .log {
      flex: none;
      display: flex;
      align-items: center;
      gap: 8px;
      height: 40px;
      padding: 0 18px;
      border-radius: var(--radius-pill);
      background: var(--green);
      color: var(--ink);
      font-size: 14px;
      font-weight: 700;
    }
  }
</style>
