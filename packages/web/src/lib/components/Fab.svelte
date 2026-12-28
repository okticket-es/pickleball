<!-- la acción principal de las listas (registrar partido), siempre en el mismo sitio: sobre la barra inferior. en
     escritorio está en la cabecera (AppBar) -->
<script lang="ts">
  import Icon from './Icon.svelte';
  import * as m from '$lib/paraglide/messages';
</script>

<a href="/matches/new" class="fab">
  <Icon name="plus" size={20} stroke={2.6} />
  {m.log_match()}
</a>

<style>
  .fab {
    position: fixed;
    right: max(var(--gutter), calc((100vw - var(--page-max)) / 2 + var(--gutter)));
    bottom: calc(var(--tabbar-h) + var(--safe-bottom) + 16px);
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 52px;
    padding: 0 20px;
    border-radius: var(--radius-pill);
    background: var(--green);
    color: var(--ink);
    font-weight: 700;
    box-shadow: var(--shadow-float);
  }
  @media (min-width: 1024px) {
    .fab {
      display: none;
    }
  }
</style>
