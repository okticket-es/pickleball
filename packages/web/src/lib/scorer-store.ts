// el marcador en vivo sobrevive a recargas y a que el móvil se bloquee: estado, historial y jugadores en localStorage
import type { RallyState } from '@pickleball/contracts';
import type { Slots } from './slots';

const KEY = 'pickleball.scorer';

export interface ScorerSnapshot {
  slots: Slots;
  state: RallyState;
  history: RallyState[];
}

export function loadScorer(): ScorerSnapshot | null {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ScorerSnapshot;
  } catch (err) {
    console.warn('[scorer] estado guardado ilegible, se descarta:', err);
    localStorage.removeItem(KEY);
    return null;
  }
}

export const saveScorer = (snapshot: ScorerSnapshot): void => localStorage.setItem(KEY, JSON.stringify(snapshot));

export const clearScorer = (): void => localStorage.removeItem(KEY);
