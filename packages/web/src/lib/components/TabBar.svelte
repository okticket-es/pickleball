<!-- barra inferior, en toda la app salvo /login: las cuatro pestañas. una pantalla que cuelga de otra deja marcada
     su pestaña (registrar partido → partidos; el perfil de otro y la explicación del elo → clasificación) -->
<script lang="ts">
  import { page } from '$app/state';
  import Icon, { type IconName } from './Icon.svelte';
  import * as m from '$lib/paraglide/messages';

  let { meId }: { meId: number } = $props();

  const mine = $derived(`/players/${meId}`);
  const tabs = $derived<{ href: string; icon: IconName; label: string; match: (p: string) => boolean }[]>([
    {
      href: '/',
      icon: 'trophy',
      label: m.nav_standings(),
      match: (p) => p === '/' || p === '/elo' || (p.startsWith('/players/') && p !== mine),
    },
    { href: '/matches', icon: 'list', label: m.nav_matches(), match: (p) => p.startsWith('/matches') },
    { href: '/scorer', icon: 'paddle', label: m.nav_scorer(), match: (p) => p.startsWith('/scorer') },
    { href: mine, icon: 'user', label: m.nav_profile(), match: (p) => p === mine },
  ]);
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
