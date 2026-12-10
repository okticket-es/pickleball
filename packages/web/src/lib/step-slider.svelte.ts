// deslizador por pasos sobre un dibujo svg (curva de elo, evolución de la clasificación): el ratón, el dedo o las flechas
// eligen un paso. el dibujo va al ancho medido (1 unidad = 1 px) y el ratón se pasa a coordenadas del dibujo con su
// propia transformación: con un ancho fijo quedaba centrado en una pantalla ancha y el ratón no casaba con el punto.
// lo que lleva `data-no-pick` (la franja del detalle, con su enlace) no mueve el paso: si no, ir hacia el enlace cambiaría
// de partido antes del clic
export class StepSlider {
  /** paso elegido, o null si no hay ninguno. */
  active = $state<number | null>(null);
  readonly #last: () => number;

  /** `last`: índice del último paso (los pasos van de 0 a last). */
  constructor(last: () => number) {
    this.#last = last;
  }

  /** elige el paso más cercano al puntero; `from` y `to` son las x del primer y el último paso en el dibujo. */
  pick(event: PointerEvent, svg: SVGSVGElement | undefined, from: number, to: number): void {
    const last = this.#last();
    if (!svg || last < 1 || (event.target as Element).closest('[data-no-pick]')) return;
    const screen = svg.getScreenCTM();
    if (!screen) return;
    const { x } = new DOMPoint(event.clientX, event.clientY).matrixTransform(screen.inverse());
    this.active = Math.min(last, Math.max(0, Math.round(((x - from) / (to - from)) * last)));
  }

  /** flechas, inicio, fin y escape; devuelve si la tecla era suya. */
  keys(event: KeyboardEvent): boolean {
    const last = this.#last();
    const moves: Record<string, () => number | null> = {
      ArrowRight: () => Math.min(last, (this.active ?? -1) + 1),
      ArrowLeft: () => Math.max(0, (this.active ?? last + 1) - 1),
      Home: () => 0,
      End: () => last,
      Escape: () => null,
    };
    const move = moves[event.key];
    if (!move) return false;
    event.preventDefault();
    this.active = move();
    return true;
  }

  /** al salir el ratón se suelta el paso; con el dedo se queda el último tocado. */
  leave(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.active = null;
  }

  /** al irse el foco fuera del deslizador (no a su enlace), se suelta el paso. */
  blur(event: FocusEvent): void {
    if (!(event.currentTarget as Node).contains(event.relatedTarget as Node | null)) this.active = null;
  }
}
