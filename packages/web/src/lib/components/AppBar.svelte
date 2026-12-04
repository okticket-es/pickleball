<!-- la cabecera de toda la app (salvo /login): mismo alto, color y sitio en cada pantalla. una pestaña lleva la marca;
     una pantalla que cuelga de otra lleva volver a su pestaña. a la derecha, las acciones de la pantalla (temporada) -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import * as m from '$lib/paraglide/messages';

  let { title, back, actions }: { title: string; back?: string; actions?: Snippet } = $props();
</script>

<header>
  <div class="bar">
    {#if back}
      <a href={back} class="back" aria-label={m.back()}><Icon name="back" /></a>
    {:else}
      <img src="/logo-on-dark.svg" alt="Okticket" class="logo" />
    {/if}
    <h1>{title}</h1>
    {#if actions}<div class="actions">{@render actions()}</div>{/if}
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
  .actions {
    flex: none;
  }
</style>
