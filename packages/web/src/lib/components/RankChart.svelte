<!-- evolución de la clasificación en la temporada: una línea por jugador con su puesto tras cada partido, el 1.º arriba.
     todas en gris salvo la del jugador elegido (quien mira, o el líder si no ha jugado), y el nombre de cada uno al final
     de su línea, en su puesto actual (las filas no se pisan). como la curva de elo: ratón, dedo o flechas eligen un
     partido y la franja de debajo dice quién jugó y qué puestos cambió; sin partido elegido, el último. tocar un nombre
     o las flechas arriba y abajo cambian de jugador -->
<script lang="ts">
  import type { RankTimelineDto } from '@pickleball/contracts';
  import { joinNames, ordinal, when } from '$lib/format';
  import { StepSlider } from '$lib/step-slider.svelte';
  import * as m from '$lib/paraglide/messages';

  let { timeline, me = null }: { timeline: RankTimelineDto; me?: number | null } = $props();

  // filas de 24 px, lo mínimo para tocar un nombre; la columna de nombres se ajusta al más largo hasta un tope
  const VIEW = { fallbackWidth: 326, row: 24, padY: 4, rankCol: 18, gap: 10, charWidth: 6.4, maxNameCol: 104 };

  let width = $state(VIEW.fallbackWidth);
  let svg = $state<SVGSVGElement>();
  let chosen = $state<number | null>(null);
  const last = $derived(timeline.steps.length - 1);
  const slider = new StepSlider(() => last);

  const byId = $derived(new Map(timeline.players.map((p) => [p.id, p])));
  const nameOf = (id: number): string => byId.get(id)?.shortName ?? '';
  const final = $derived(timeline.steps[last]?.ranks ?? {});
  // en el orden de la clasificación de ahora: así cada nombre cae al final de su línea
  const order = $derived(timeline.players.map((p) => p.id).sort((a, b) => final[a]! - final[b]!));
  const focus = $derived(chosen ?? (me !== null && final[me] !== undefined ? me : order[0]!));

  const geometry = $derived.by(() => {
    const longest = Math.max(...timeline.players.map((p) => p.shortName.length));
    const nameCol = Math.min(VIEW.maxNameCol, longest * VIEW.charWidth);
    const from = VIEW.rankCol + VIEW.gap / 2;
    const to = width - nameCol - VIEW.gap;
    const x = (i: number) => from + (last > 0 ? (i * (to - from)) / last : (to - from) / 2);
    const y = (rank: number) => VIEW.padY + (rank - 0.5) * VIEW.row;
    const lines = order.map((id) => {
      const points = timeline.steps.flatMap((step, i) => {
        const rank = step.ranks[id];
        return rank === undefined ? [] : [{ x: x(i), y: y(rank), step: i }];
      });
      return { id, points, path: points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') };
    });
    return { from, to, x, y, lines, height: order.length * VIEW.row + 2 * VIEW.padY };
  });
  const focusLine = $derived(geometry.lines.find((l) => l.id === focus)!);

  // el partido elegido (o el último): quién jugó y qué puestos se movieron, el mejor puesto primero
  const detail = $derived.by(() => {
    const index = slider.active ?? last;
    const step = timeline.steps[index]!;
    const before = timeline.steps[index - 1]?.ranks ?? {};
    const names = (ids: number[]) => joinNames(ids.map(nameOf));
    const moves = Object.keys(step.ranks)
      .map(Number)
      .filter((id) => before[id] !== step.ranks[id])
      .sort((a, b) => step.ranks[a]! - step.ranks[b]!)
      .map((id) => {
        const [was, now] = [before[id], step.ranks[id]!];
        return {
          id,
          text: `${nameOf(id)} ${was === undefined ? m.rank_enter({ rank: ordinal(now) }) : `${ordinal(was)} → ${ordinal(now)}`}`,
          tone: was === undefined ? '' : now < was ? 'up' : 'down',
        };
      });
    return {
      when: when(step.playedAt),
      headline: m.rank_point_match({ one: names(step.sides[0]), score: `${step.score[0]}–${step.score[1]}`, two: names(step.sides[1]) }),
      moves,
    };
  });
  const valueText = $derived(
    [detail.when, detail.headline, detail.moves.map((mv) => mv.text).join(', ') || m.rank_no_change()].join(', '),
  );

  function keys(event: KeyboardEvent) {
    if (slider.keys(event)) return;
    const shift = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!shift) return;
    event.preventDefault();
    const at = order.indexOf(focus) + shift;
    chosen = order[Math.min(order.length - 1, Math.max(0, at))]!;
  }

  function down(event: PointerEvent) {
    const name = (event.target as Element).closest('[data-player]');
    if (name) chosen = Number(name.getAttribute('data-player'));
    else slider.pick(event, svg, geometry.from, geometry.to);
  }
</script>

<div class="card chart">
  <span class="label">{m.rank_chart()}</span>
  <div
    class="slider"
    bind:clientWidth={width}
    role="slider"
    tabindex="0"
    aria-label={m.rank_chart()}
    aria-valuemin={0}
    aria-valuemax={last}
    aria-valuenow={slider.active ?? last}
    aria-valuetext={valueText}
    onkeydown={keys}
    onpointermove={(e) => slider.pick(e, svg, geometry.from, geometry.to)}
    onpointerdown={down}
    onpointerleave={(e) => slider.leave(e)}
    onblur={(e) => slider.blur(e)}
  >
    <svg
      bind:this={svg}
      viewBox="0 0 {width} {geometry.height}"
      width="100%"
      height={geometry.height}
      role="img"
      aria-label={m.rank_chart_aria({ count: order.length, matches: timeline.steps.length })}
    >
      {#each order as _, r (r)}
        <text x={VIEW.rankCol / 2} y={geometry.y(r + 1)} class="rank">{r + 1}</text>
      {/each}
      {#if slider.active !== null}
        <line x1={geometry.x(slider.active)} y1="0" x2={geometry.x(slider.active)} y2={geometry.height} class="guide" />
      {/if}
      {#each geometry.lines as line (line.id)}
        {#if line.id !== focus}
          <polyline points={line.path} class="line" />
          <circle cx={line.points.at(-1)!.x} cy={line.points.at(-1)!.y} r="2.5" class="end" />
        {/if}
      {/each}
      <polyline points={focusLine.path} class="line focus" />
      <circle cx={focusLine.points.at(-1)!.x} cy={focusLine.points.at(-1)!.y} r="4" class="end focus" />
      {#if slider.active !== null}
        {@const point = focusLine.points.find((p) => p.step === slider.active)}
        {#if point}<circle cx={point.x} cy={point.y} r="5.5" class="active" />{/if}
      {/if}
      {#each order as id, r (id)}
        <g data-player={id} data-no-pick class="name" class:focus={id === focus}>
          <rect x={geometry.to + VIEW.gap / 2} y={geometry.y(r + 1) - VIEW.row / 2} width={width - geometry.to} height={VIEW.row} />
          <text x={geometry.to + VIEW.gap} y={geometry.y(r + 1)}>{nameOf(id)}</text>
        </g>
      {/each}
    </svg>
    <div class="detail" data-no-pick>
      <span class="detail-line"><span class="soft">{detail.when}</span> · <strong>{detail.headline}</strong></span>
      <span class="detail-line">
        {#each detail.moves as move, i (move.id)}
          {#if i > 0}<span class="soft">{' · '}</span>{/if}<span class="move {move.tone}" class:mine={move.id === focus}>{move.text}</span>
        {:else}
          <span class="soft">{m.rank_no_change()}</span>
        {/each}
      </span>
    </div>
  </div>
</div>

<style>
  .chart {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .label {
    font-size: 11px;
  }
  .slider:focus-visible {
    outline: 3px solid var(--green-line);
    outline-offset: 4px;
    border-radius: var(--radius-s);
  }
  svg {
    display: block;
    touch-action: pan-y;
    cursor: crosshair;
    font-size: 11px;
  }
  text {
    dominant-baseline: central;
  }
  .rank {
    text-anchor: middle;
    fill: var(--ink-soft);
    font-variant-numeric: tabular-nums;
  }
  .line {
    fill: none;
    stroke: var(--line-strong);
    stroke-width: 1.5;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .line.focus {
    stroke: var(--green-line);
    stroke-width: 2.5;
  }
  .end {
    fill: var(--line-strong);
  }
  .end.focus,
  .active {
    fill: var(--navy);
  }
  .active {
    stroke: var(--paper);
    stroke-width: 2;
  }
  .guide {
    stroke: var(--navy);
    stroke-width: 1;
    stroke-dasharray: 2 3;
  }
  .name {
    cursor: pointer;
  }
  .name rect {
    fill: transparent;
  }
  .name text {
    fill: var(--ink-soft);
    font-weight: 600;
  }
  .name.focus text {
    fill: var(--ink);
    font-weight: 800;
  }
  .detail {
    min-height: 52px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 2px;
    font-size: 12px;
  }
  .detail-line {
    line-height: 1.4;
  }
  .soft {
    color: var(--ink-soft);
  }
  .detail strong,
  .move.mine {
    font-weight: 700;
  }
  .move.up {
    color: var(--green-ink);
  }
  .move.down {
    color: var(--red-ink);
  }
</style>
