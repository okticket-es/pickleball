<!-- avatar de jugador: su foto de google o sus iniciales sobre un color fijo por id -->
<script lang="ts">
  import type { PlayerDto } from '@pickleball/contracts';

  const PALETTE = ['#cbffcf', '#dfe0f9', '#fff2d0', '#bcc5f7', '#daffdd', '#f2f2fc', '#b0ffb6', '#e6e7f7'];

  let { player, size = 36, ring = 'transparent' }: { player: PlayerDto; size?: number; ring?: string } = $props();
  let broken = $state(false);
  const background = $derived(PALETTE[player.id % PALETTE.length]);
</script>

<span
  class="avatar"
  style:width="{size}px"
  style:height="{size}px"
  style:font-size="{Math.round(size * 0.36)}px"
  style:background
  style:box-shadow="0 0 0 3px {ring}"
>
  {#if player.picture && !broken}
    <img src={player.picture} alt="" referrerpolicy="no-referrer" onerror={() => (broken = true)} />
  {:else}
    <span aria-hidden="true">{player.initials}</span>
  {/if}
</span>

<style>
  .avatar {
    display: inline-grid;
    place-items: center;
    flex: none;
    border-radius: var(--radius-pill);
    overflow: hidden;
    color: var(--ink);
    font-family: var(--font-title);
    font-weight: 800;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
