<!-- curva de elo de un jugador en la temporada. al pasar el ratón, tocar o recorrer con las flechas, cada punto dice qué
     partido lo movió (cuándo, marcador, compañero, rivales, cambio y elo resultante) y enlaza a su tarjeta en la lista.
     el detalle va en una franja fija bajo el dibujo, nunca encima: flotando tapaba los puntos que quedaban debajo (el
     ratón no llegaba a ellos) y en el móvil el dedo lo taparía a él. sin punto elegido, la franja explica cómo usarlo -->
<script lang="ts">
  import type { EloPoint, MatchDto } from '@pickleball/contracts';
  import Delta from './Delta.svelte';
  import { joinNames, signedDelta, when } from '$lib/format';
  import * as m from '$lib/paraglide/messages';

  let { series, matches, playerId }: { series: EloPoint[]; matches: MatchDto[]; playerId: number } = $props();

  // el dibujo se hace al ancho medido de la tarjeta (1 unidad = 1 px): con un ancho fijo, en una pantalla ancha quedaba
  // centrado en medio del elemento y el ratón se medía contra todo el elemento, así que no casaba con el punto
  const VIEW = { fallbackWidth: 326, height: 96, padX: 8, padY: 8 };
  // con muchos partidos, los puntos sueltos estorban más que ayudan
  const MAX_DOTS = 40;

  let active = $state<number | null>(null);
  let svg = $state<SVGSVGElement>();
  let width = $state(VIEW.fallbackWidth);

  const last = $derived(series.length - 1);
  const geometry = $derived.by(() => {
    const ratings = series.map((p) => p.rating);
    const [lo, hi] = [Math.min(...ratings), Math.max(...ratings)];
    const span = hi - lo || 1;
    const plot = width - 2 * VIEW.padX;
    const x = (i: number) => VIEW.padX + (last > 0 ? (i * plot) / last : plot / 2);
    const y = (v: number) => VIEW.height - VIEW.padY - ((v - lo) * (VIEW.height - 2 * VIEW.padY)) / span;
    const points = series.map((p, i) => ({ x: x(i), y: y(p.rating) }));
    const line = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const [first, final] = [points[0]!, points[points.length - 1]!];
    return {
      points,
      line,
      area: `${first.x},${VIEW.height} ${line} ${final.x},${VIEW.height}`,
      base: y(series[0]!.rating),
    };
  });
  const change = $derived(series[last]!.rating - series[0]!.rating);

  const detail = $derived.by(() => {
    if (active === null) return null;
    const point = series[active]!;
    const match = matches.find((candidate) => candidate.id === point.matchId);
    if (!match) return { point, match: null };
    const own = match.sides.findIndex((side) => side.players.some((p) => p.id === playerId));
    const [mine, rivals] = [match.sides[own]!, match.sides[own === 0 ? 1 : 0]!];
    const index = mine.players.findIndex((p) => p.id === playerId);
    const partners = mine.players.filter((p) => p.id !== playerId).map((p) => p.shortName);
    return {
      point,
      match,
      when: when(match.playedAt),
      headline: m.elo_point_match({ score: `${mine.score}–${rivals.score}`, rivals: joinNames(rivals.players.map((p) => p.shortName)) }),
      partner: partners.length ? m.elo_point_partner({ partner: joinNames(partners) }) : null,
      delta: mine.deltas[index] ?? 0,
    };
  });

  function pick(event: PointerEvent) {
    // sobre la franja del detalle no se mueve: si no, ir hacia su enlace cambiaría de partido antes del clic
    if (!svg || last < 1 || (event.target as Element).closest('.detail')) return;
    // de la pantalla a las coordenadas del dibujo con su propia transformación: exacto se escale como se escale
    const screen = svg.getScreenCTM();
    if (!screen) return;
    const { x } = new DOMPoint(event.clientX, event.clientY).matrixTransform(screen.inverse());
    const ratio = (x - VIEW.padX) / (width - 2 * VIEW.padX);
    active = Math.min(last, Math.max(0, Math.round(ratio * last)));
  }

  // lo que lee un lector de pantalla al moverse: el mismo detalle en una frase
  const valueText = $derived(
    !detail
      ? m.elo_chart_aria({ from: series[0]!.rating, to: series[last]!.rating, count: last })
      : detail.match
        ? [detail.when, detail.headline, detail.partner, `${signedDelta(detail.delta)} → ${detail.point.rating}`].filter(Boolean).join(', ')
        : m.elo_point_start({ rating: detail.point.rating }),
  );

  function keys(event: KeyboardEvent) {
    const moves: Record<string, () => number | null> = {
      ArrowRight: () => Math.min(last, (active ?? -1) + 1),
      ArrowLeft: () => Math.max(0, (active ?? last + 1) - 1),
      Home: () => 0,
      End: () => last,
      Escape: () => null,
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    active = move();
  }
</script>

<div class="card chart">
  <div class="head">
    <span class="label">{m.elo_chart()}</span>
    <span class:up={change > 0} class:down={change < 0} class="change">{signedDelta(change)}</span>
  </div>

  <!-- un deslizador sobre los puntos de la temporada: ratón, dedo o flechas. la franja del detalle va dentro, para que
       bajar el ratón hasta su enlace no cuente como salir -->
  <div
    class="slider"
    bind:clientWidth={width}
    role="slider"
    tabindex="0"
    aria-label={m.elo_chart()}
    aria-describedby="elo-chart-hint"
    aria-valuemin={0}
    aria-valuemax={last}
    aria-valuenow={active ?? last}
    aria-valuetext={valueText}
    onkeydown={keys}
    onpointermove={pick}
    onpointerdown={pick}
    onpointerleave={(e) => {
      if (e.pointerType === 'mouse') active = null;
    }}
    onblur={(e) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) active = null;
    }}
  >
    <svg
      bind:this={svg}
      viewBox="0 0 {width} {VIEW.height}"
      width="100%"
      height={VIEW.height}
      role="img"
      aria-label={m.elo_chart_aria({ from: series[0]!.rating, to: series[last]!.rating, count: last })}
    >
      <line x1={VIEW.padX} y1={geometry.base} x2={width - VIEW.padX} y2={geometry.base} class="base" />
      <polygon points={geometry.area} class="area" />
      <polyline points={geometry.line} class="line" />
      {#if last <= MAX_DOTS}
        {#each geometry.points.slice(1, -1) as point, i (i)}
          <circle cx={point.x} cy={point.y} r="2.5" class="dot-small" />
        {/each}
      {/if}
      {#if active !== null}
        <line x1={geometry.points[active]!.x} y1="0" x2={geometry.points[active]!.x} y2={VIEW.height} class="guide" />
        <circle cx={geometry.points[active]!.x} cy={geometry.points[active]!.y} r="5.5" class="dot-active" />
      {:else}
        <circle cx={geometry.points[last]!.x} cy={geometry.points[last]!.y} r="4.5" class="dot" />
      {/if}
    </svg>
    <div class="detail">
      {#if detail?.match}
        <span class="detail-line">
          <span class="soft">{detail.when}</span> · <strong>{detail.headline}</strong>
          {#if detail.partner}<span class="soft">{` · ${detail.partner}`}</span>{/if}
        </span>
        <span class="detail-line">
          <Delta value={detail.delta} /> → <span class="num">{detail.point.rating}</span> ·
          <a href="#match-{detail.match.id}">{m.elo_point_open()}</a>
        </span>
      {:else if detail}
        <span class="detail-line"><strong>{m.elo_point_start({ rating: detail.point.rating })}</strong></span>
      {:else}
        <span id="elo-chart-hint" class="detail-line soft">{m.elo_chart_hint()}</span>
      {/if}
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
  .slider:focus-visible {
    outline: 3px solid var(--green-line);
    outline-offset: 4px;
    border-radius: var(--radius-s);
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .label {
    font-size: 11px;
  }
  .change {
    font-size: 12px;
    font-weight: 700;
  }
  .up {
    color: var(--green-ink);
  }
  .down {
    color: var(--red-ink);
  }
  svg {
    display: block;
    touch-action: pan-y;
    cursor: crosshair;
  }
  .base {
    stroke: var(--line-strong);
    stroke-dasharray: 3 4;
  }
  .area {
    fill: var(--green-soft);
  }
  .line {
    fill: none;
    stroke: var(--green-line);
    stroke-width: 2.5;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .dot-small {
    fill: var(--paper);
    stroke: var(--green-line);
    stroke-width: 1.5;
  }
  .dot,
  .dot-active {
    fill: var(--navy);
  }
  .dot-active {
    stroke: var(--paper);
    stroke-width: 2;
  }
  .guide {
    stroke: var(--navy);
    stroke-width: 1;
    stroke-dasharray: 2 3;
  }
  .detail {
    min-height: 40px;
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
  .detail strong {
    font-weight: 700;
  }
  .detail a {
    font-weight: 700;
    color: var(--green-ink);
  }
</style>
