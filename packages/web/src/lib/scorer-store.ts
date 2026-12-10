// el marcador en vivo sobrevive a recargas y a que el móvil se bloquee: modalidad, jugadores, marcador e historial en localStorage
import type { Format, Score } from '@pickleball/contracts';
import type { Slots } from './slots';

// v3: sin saque (26w50f), solo el marcador; un partido guardado con una forma vieja no se recupera
const KEY = 'pickleball.scorer.v3';
const LEGACY_KEY = 'pickleball.scorer.v2';

export interface ScorerSnapshot {
  format: Format;
  slots: Slots;
  score: Score;
  history: Score[];
}

export function loadScorer(): ScorerSnapshot | null {
  localStorage.removeItem(LEGACY_KEY);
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
