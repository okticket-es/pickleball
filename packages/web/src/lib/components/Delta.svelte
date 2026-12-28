<!-- cambio de elo con su flecha y su color (verde sube, rojo baja); aproximado, con ≈. el tamaño lo fija quien lo usa
     con --delta-size -->
<script lang="ts">
  import { deltaTone, signedDelta } from '$lib/format';

  let { value, dark = false, approx = false }: { value: number; dark?: boolean; approx?: boolean } = $props();
</script>

<span class="delta {deltaTone(value)}" class:dark>{signedDelta(value, approx)}</span>

<style>
  .delta {
    font-size: var(--delta-size, 12px);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .up {
    color: var(--green-ink);
  }
  .down {
    color: var(--red-ink);
  }
  .flat {
    color: var(--ink-soft);
  }
  .dark.up {
    color: var(--green);
  }
  .dark.down {
    color: var(--red-soft);
  }
  .dark.flat {
    color: var(--on-dark-soft);
  }
</style>
