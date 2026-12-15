// el marcador en vivo sobrevive a recargas y a que el móvil se bloquee: modalidad, jugadores, marcador e historial en localStorage
import type { Format, Score } from '@pickleball/contracts';
import { localJson } from './local-json';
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

const store = localJson<ScorerSnapshot>(KEY);

export function loadScorer(): ScorerSnapshot | null {
  localStorage.removeItem(LEGACY_KEY);
  return store.load();
}

export const saveScorer = store.save;

export const clearScorer = store.clear;
