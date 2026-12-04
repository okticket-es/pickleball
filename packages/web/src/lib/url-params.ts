// cambia parámetros de la url actual sin apilar historial: temporada y modalidad son filtros, no pantallas
import { goto } from '$app/navigation';
import { page } from '$app/state';

export function setSearchParams(changes: Record<string, string>): void {
  const url = new URL(page.url);
  Object.entries(changes).forEach(([key, value]) => url.searchParams.set(key, value));
  void goto(url, { replaceState: true, keepFocus: true, noScroll: true });
}
