// entorno de hono: el gate de sesión (app.ts) inyecta el jugador que llama
import type { PlayerDto } from '@pickleball/contracts';

export interface AppEnv {
  Variables: {
    player: PlayerDto;
  };
}
