<!-- iconos de trazo de la app (24×24); decorativos salvo que el botón que los lleva tenga su aria-label -->
<script lang="ts" module>
  export const ICONS = {
    trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
    list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
    paddle: 'M9.6 13.8 4 19.5M19 17a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM18.5 4.5a6 6 0 0 1 0 8.5l-1.8 1.8a3 3 0 0 1-4.2 0l-2.3-2.3a3 3 0 0 1 0-4.2L12 4.5a6 6 0 0 1 6.5 0z',
    user: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21a8 8 0 0 1 16 0',
    plus: 'M12 5v14M5 12h14',
    back: 'm15 18-6-6 6-6',
    chevron: 'm6 9 6 6 6-6',
    crown: 'm2 7 5 4 5-7 5 7 5-4-2 12H4z',
    google: 'M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.1a4.4 4.4 0 0 1-1.9 2.9v2.4h3A9 9 0 0 0 21 12.2zM12 21a9 9 0 0 0 6.2-2.3l-3-2.4a5.6 5.6 0 0 1-8.4-2.9H3.7v2.5A9 9 0 0 0 12 21zM6.8 13.4a5.4 5.4 0 0 1 0-3.5V7.4H3.7a9 9 0 0 0 0 8.1zM12 6.6a4.9 4.9 0 0 1 3.5 1.4l2.6-2.6A8.8 8.8 0 0 0 12 3a9 9 0 0 0-8.3 4.4l3.1 2.5A5.4 5.4 0 0 1 12 6.6z',
  } as const;
  export type IconName = keyof typeof ICONS;
</script>

<script lang="ts">
  let { name, size = 24, stroke = 2 }: { name: IconName; size?: number; stroke?: number } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={stroke}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={ICONS[name]} />
</svg>
