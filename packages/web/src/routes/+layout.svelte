<!-- marco de la app: fuentes, tokens y la barra inferior en todas las pantallas salvo la de entrada (en escritorio, las
     pestañas van en la cabecera). cada pantalla pone su cabecera (AppBar) y su cuerpo (.page) -->
<script lang="ts">
  import '@fontsource-variable/dm-sans';
  import '@fontsource-variable/open-sans';
  import '../app.css';
  import TabBar from '$lib/components/TabBar.svelte';
  import { getLocale } from '$lib/paraglide/runtime';

  let { data, children } = $props();

  $effect(() => {
    document.documentElement.lang = getLocale();
  });
</script>

<div class="shell" class:tabs={data.me !== null}>
  {@render children()}
</div>
{#if data.me}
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
  /* en escritorio, sin barra inferior ni botón flotante: la página ocupa todo el ancho y su cuerpo se centra */
  @media (min-width: 1024px) {
    .shell {
      max-width: none;
    }
    .tabs {
      padding-bottom: 0;
    }
  }
</style>
