// parámetros de consulta comunes: temporada (por defecto, la actual) y modalidad (por defecto, dobles)
import { z } from 'zod';
import { FORMAT, FORMATS, parseSeason, seasonOf } from '@pickleball/contracts';

export const seasonQuery = z
  .string()
  .optional()
  .transform((v) => v ?? seasonOf(Date.now()))
  .refine((v) => parseSeason(v) !== null, 'temporada no válida (AAAA-Qn)');

export const formatQuery = z.enum(FORMATS).default(FORMAT.doubles);

export const idParam = z.coerce.number().int().positive();
