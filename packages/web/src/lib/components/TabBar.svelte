<!-- barra inferior del móvil, en toda la app salvo /login: las cuatro pestañas (lib/nav.ts). en escritorio van en la
     cabecera (AppBar) y esta no se ve -->
<script lang="ts">
  import { page } from '$app/state';
  import Icon from './Icon.svelte';
  import { navTabs } from '$lib/nav';
  import * as m from '$lib/paraglide/messages';

  let { meId }: { meId: number } = $props();

  const tabs = $derived(navTabs(meId));
</script>

<nav aria-label={m.nav_label()}>
  <div class="tabs">
    {#each tabs as tab (tab.href)}
      {@const current = tab.match(page.url.pathname)}
      <a href={tab.href} aria-current={current ? 'page' : undefined}>
        <Icon name={tab.icon} />
        <span>{tab.label}</span>
        <span class="mark" class:on={current}></span>
      </a>
    {/each}
  </div>
</nav>

<style>
  nav {
    position: fixed;
    inset: auto 0 0;
    z-index: 10;
    padding-bottom: var(--safe-bottom);
    background: var(--paper);
    box-shadow: var(--shadow-bar);
  }
  @media (min-width: 1024px) {
    nav {
      display: none;
    }
  }
  .tabs {
    max-width: var(--page-max);
    height: var(--tabbar-h);
    margin: 0 auto;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    align-items: center;
  }
  a {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    min-height: var(--touch);
    font-size: 11px;
    font-weight: 600;
    color: var(--ink-soft);
  }
  a[aria-current='page'] {
    font-weight: 700;
    color: var(--ink);
  }
  .mark {
    width: 18px;
    height: 3px;
    border-radius: 3px;
  }
  .mark.on {
    background: var(--green);
  }
</style>
