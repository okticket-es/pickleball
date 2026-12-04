// esquema de pickleball: jugadores (cuentas de google de okticket), sus sesiones y los partidos. el elo no se guarda:
// se recalcula repitiendo la temporada (services/ratings.ts), así una corrección arregla todo lo que vino después
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { defineSessionTable } from '@platform/auth';
import { FORMATS, SCORINGS } from '@pickleball/contracts';

export const players = sqliteTable('player', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  // subject del id_token de google; null mientras un jugador dado de alta por otro no haya entrado
  oidcSub: text('oidc_sub').unique(),
  name: text('name').notNull(),
  picture: text('picture'),
  createdAt: integer('created_at').notNull(),
});
export type Player = typeof players.$inferSelect;

export const authSessions = defineSessionTable(() => players.id);

export const matches = sqliteTable(
  'match',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    format: text('format', { enum: FORMATS }).notNull(),
    scoring: text('scoring', { enum: SCORINGS }).notNull(),
    // sale de played_at (seasonOf): la repetición de una temporada lee por aquí
    season: text('season').notNull(),
    playedAt: integer('played_at').notNull(),
    score1: integer('score_1').notNull(),
    score2: integer('score_2').notNull(),
    recordedBy: integer('recorded_by').notNull().references(() => players.id),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [index('idx_match_season').on(t.season, t.format, t.playedAt)],
);
export type Match = typeof matches.$inferSelect;

export const matchPlayers = sqliteTable(
  'match_player',
  {
    matchId: integer('match_id').notNull().references(() => matches.id, { onDelete: 'cascade' }),
    playerId: integer('player_id').notNull().references(() => players.id),
    // SIDE.one o SIDE.two
    side: integer('side').notNull(),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.playerId] }), index('idx_match_player_player').on(t.playerId)],
);
