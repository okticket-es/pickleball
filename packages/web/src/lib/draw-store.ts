// el sorteo sobrevive a recargas y a guardar un partido: quiénes están y la última ronda, para jugar sus partidos seguidos.
// v2: el primer lado de cada partido es el del lado pequeño de la pista
import type { Draw, Format } from '@pickleball/contracts';
import { localJson } from './local-json';

export interface DrawSnapshot {
  pool: number[];
  /** la última ronda, con la modalidad en que se sorteó. */
  round: (Draw & { format: Format }) | null;
}

export const drawStore = localJson<DrawSnapshot>('pickleball.draw.v2');
