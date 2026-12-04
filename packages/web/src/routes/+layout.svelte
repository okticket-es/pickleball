<!-- marco de la app: fuentes, tokens y la barra inferior (salvo en entrada, marcador y formulario de partido) -->
<script lang="ts">
  import '@fontsource-variable/dm-sans';
  import '@fontsource-variable/open-sans';
  import '../app.css';
  import { page } from '$app/state';
  import TabBar from '$lib/components/TabBar.svelte';
  import { getLocale } from '$lib/paraglide/runtime';

  let { data, children } = $props();

  const CHROMELESS = ['/login', '/scorer', '/matches/new'];
  const tabs = $derived(data.me !== null && !CHROMELESS.some((p) => page.url.pathname.startsWith(p)));

  $effect(() => {
    document.documentElement.lang = getLocale();
  });
</script>

<div class="shell" class:tabs>
  {@render children()}
</div>
{#if tabs && data.me}
  <TabBar meId={data.me.id} />
{/if}

<style>
  .shell {
    max-width: var(--page-max);
    min-height: 100dvh;
    margin: 0 auto;
  }
  .tabs {
    padding-bottom: calc(var(--tabbar-h) + var(--safe-bottom) + 96px);
  }
</style>
