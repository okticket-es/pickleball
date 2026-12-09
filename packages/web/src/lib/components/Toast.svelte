<!-- aviso breve sobre la barra inferior (partido guardado): se anuncia a los lectores de pantalla y se va solo -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  const VISIBLE_MS = 6000;

  let { ondone, children }: { ondone: () => void; children: Snippet } = $props();

  $effect(() => {
    const timer = setTimeout(ondone, VISIBLE_MS);
    return () => clearTimeout(timer);
  });
</script>

<div class="toast" role="status">
  {@render children()}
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
</style>
