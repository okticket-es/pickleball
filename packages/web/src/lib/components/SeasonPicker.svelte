<!-- temporada de la pantalla, en la cabecera: cambia ?season= y conserva el resto de la url -->
<script lang="ts">
  import type { SeasonDto } from '@pickleball/contracts';
  import Icon from './Icon.svelte';
  import { seasonLabel } from '$lib/format';
  import { setSearchParams } from '$lib/url-params';
  import * as m from '$lib/paraglide/messages';

  let { seasons, value }: { seasons: SeasonDto[]; value: string } = $props();
</script>

<label class="season">
  <span class="visually-hidden">{m.season_picker()}</span>
  <select {value} onchange={(e) => setSearchParams({ season: e.currentTarget.value })}>
    {#each seasons as season (season.key)}
      <option value={season.key}>{seasonLabel(season.key)}</option>
    {/each}
  </select>
  <Icon name="chevron" size={14} stroke={2.4} />
</label>

<style>
  .season {
    position: relative;
    display: flex;
    align-items: center;
  }
  select {
    appearance: none;
    height: 36px;
    padding: 0 32px 0 14px;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--navy-raised);
    color: var(--paper);
    font-size: 13px;
    font-weight: 600;
  }
  .season :global(svg) {
    position: absolute;
    right: 12px;
    pointer-events: none;
  }
</style>
