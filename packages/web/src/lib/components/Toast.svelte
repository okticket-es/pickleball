<!-- aviso breve sobre la barra inferior (partido guardado; en escritorio, abajo a la derecha): se anuncia a los lectores de pantalla y se va solo. con una
     acción (la revancha) dura más, para que dé tiempo a tocarla -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  const VISIBLE_MS = 6000;
  const WITH_ACTION_MS = 12000;

  let { ondone, children, action }: { ondone: () => void; children: Snippet; action?: Snippet } = $props();

  $effect(() => {
    const timer = setTimeout(ondone, action ? WITH_ACTION_MS : VISIBLE_MS);
    return () => clearTimeout(timer);
  });
</script>

<div class="toast" role="status">
  {@render children()}
  {#if action}<span class="action">{@render action()}</span>{/if}
</div>

<style>
  .toast {
    position: fixed;
    left: 50%;
    bottom: calc(var(--tabbar-h) + var(--safe-bottom) + 84px);
    z-index: 20;
    width: min(calc(100% - 2 * var(--gutter)), calc(var(--page-max) - 2 * var(--gutter)));
    transform: translateX(-50%);
    padding: 12px 14px;
    border-radius: var(--radius-m);
    background: var(--navy);
    color: var(--paper);
    box-shadow: var(--shadow-float);
    font-size: 14px;
    font-weight: 600;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  @media (min-width: 1024px) {
    .toast {
      left: auto;
      right: var(--gutter);
      bottom: var(--gutter);
      width: 360px;
      transform: none;
    }
  }
  .action {
    align-self: flex-end;
    color: var(--green);
    font-weight: 700;
  }
  .action :global(a) {
    min-height: var(--touch);
    display: flex;
    align-items: center;
  }
</style>
