<!-- cabecera del cuerpo en escritorio, bajo las pestañas: volver a la pestaña madre, el título y sus datos a la izquierda
     y los filtros de la pantalla (modalidad) a la derecha. en el móvil título y volver van en la AppBar: solo quedan los
     filtros, a lo ancho, como el primer bloque de la página -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import Icon from './Icon.svelte';
  import { navTabs } from '$lib/nav';
  import * as m from '$lib/paraglide/messages';

  let {
    title,
    back,
    lead,
    meta,
    actions,
  }: { title: string; back?: string; lead?: Snippet; meta?: Snippet; actions?: Snippet } = $props();

  // volver lleva el nombre de la pestaña a la que vuelve
  const backLabel = $derived.by(() => {
    if (!back || !page.data.me) return m.back();
    const path = new URL(back, page.url).pathname;
    return navTabs(page.data.me.id).find((tab) => tab.match(path))?.label ?? m.back();
  });
</script>

<div class="head">
  <div class="titles desktop-only">
    {#if lead}{@render lead()}{/if}
    <div class="text">
      {#if back}
        <a href={back} class="back"><Icon name="back" size={16} stroke={2.4} />{backLabel}</a>
      {/if}
      <h1>{title}</h1>
      {#if meta}<p class="meta">{@render meta()}</p>{/if}
    </div>
  </div>
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</div>

<style>
  .head,
  .actions {
    display: contents;
  }
  @media (min-width: 1024px) {
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
    }
    .titles {
      display: flex;
      align-items: center;
      gap: 16px;
      min-width: 0;
    }
    .text {
      min-width: 0;
    }
    .back {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-height: 32px;
      font-size: 13px;
      font-weight: 700;
      color: var(--ink-soft);
    }
    .back:hover {
      color: var(--ink);
    }
    h1 {
      font-size: 32px;
      line-height: 1.1;
    }
    .meta {
      margin: 6px 0 0;
      font-size: 13px;
      color: var(--ink-soft);
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 20px;
    }
    .actions :global(.segmented) {
      width: 260px;
    }
  }
</style>
