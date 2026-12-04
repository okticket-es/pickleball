<!-- selector de dos o tres opciones en píldora (modalidad, pestañas) -->
<script lang="ts" generics="T extends string">
  let {
    options,
    value,
    onchange,
    label,
    dark = false,
  }: { options: { value: T; label: string }[]; value: T; onchange: (v: T) => void; label: string; dark?: boolean } =
    $props();
</script>

<div class="segmented" class:dark role="group" aria-label={label} style:--count={options.length}>
  {#each options as option (option.value)}
    <button type="button" aria-pressed={option.value === value} onclick={() => onchange(option.value)}>
      {option.label}
    </button>
  {/each}
</div>

<style>
  .segmented {
    display: grid;
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    gap: 4px;
    padding: 4px;
    border-radius: var(--radius-pill);
    background: var(--line);
  }
  button {
    height: 36px;
    border: 0;
    border-radius: var(--radius-pill);
    background: transparent;
    color: var(--ink);
    font-weight: 700;
    font-size: 14px;
  }
  button[aria-pressed='true'] {
    background: var(--paper);
    box-shadow: var(--shadow-card);
  }
  .dark {
    background: var(--navy-raised);
  }
  .dark button {
    color: var(--on-dark-soft);
  }
  .dark button[aria-pressed='true'] {
    color: var(--ink);
  }
</style>
