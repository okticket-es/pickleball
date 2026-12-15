// json en localStorage bajo una clave: lo que sobrevive a recargas y a que el móvil se bloquee (marcador, sorteo).
// lo ilegible (otra versión, a medio escribir) se descarta en vez de romper la página
export function localJson<T>(key: string) {
  return {
    load(): T | null {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      try {
        return JSON.parse(raw) as T;
      } catch (err) {
        console.warn(`[${key}] estado guardado ilegible, se descarta:`, err);
        localStorage.removeItem(key);
        return null;
      }
    },
    save: (value: T): void => localStorage.setItem(key, JSON.stringify(value)),
    clear: (): void => localStorage.removeItem(key),
  };
}
