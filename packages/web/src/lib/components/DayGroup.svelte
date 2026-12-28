<!-- los partidos de un día: en escritorio, bajo el título del día (con cuántos partidos hubo, si alguno) y en rejilla; en
     el móvil el título no se ve y los días siguen uno tras otro con el mismo hueco. lo usan partidos y el perfil, que
     pone sus días bajo su propio título (h3). cada elemento lo pone quien lo usa, en su <li> -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { dayLabel } from '$lib/format';
  import * as m from '$lib/paraglide/messages';

  let {
    day,
    matches,
    heading = 'h2',
    children,
  }: { day: number; matches: number; heading?: 'h2' | 'h3'; children: Snippet } = $props();
</script>

<section class="day">
  <svelte:element this={heading} class="title desktop-only">
    {dayLabel(day)}{#if matches}<span class="count">{` · ${m.rank_day_matches({ count: matches })}`}</span>{/if}
  </svelte:element>
  <ul class="items">
    {@render children()}
  </ul>
</section>

<style>
  .day {
    display: contents;
  }
  .items {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  @media (min-width: 1024px) {
    .day {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .title {
      font-size: 16px;
    }
    .title::first-letter {
      text-transform: uppercase;
    }
    .count {
      font-family: var(--font-body);
      font-size: 13px;
      font-weight: 600;
      color: var(--ink-soft);
    }
    .items {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 12px;
      align-items: start;
    }
  }
</style>
