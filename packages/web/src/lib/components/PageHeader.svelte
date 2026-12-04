<!-- cabecera de una vista secundaria: volver y título -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import * as m from '$lib/paraglide/messages';

  let { title, back = '/', dark = false, children }: { title: string; back?: string; dark?: boolean; children?: Snippet } =
    $props();
</script>

<header class:dark>
  <a href={back} aria-label={m.back()} class="back"><Icon name="back" /></a>
  <h1>{title}</h1>
  {@render children?.()}
</header>

<style>
  header {
    min-height: 56px;
    padding-top: var(--safe-top);
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .back {
    display: grid;
    place-items: center;
    width: var(--touch);
    height: var(--touch);
    margin-left: -10px;
  }
  h1 {
    flex: 1;
    font-size: 20px;
  }
  .dark {
    color: var(--paper);
  }
</style>
