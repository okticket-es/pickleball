// tipos globales de sveltekit: quien mira viene del layout en todas las pantallas (null en /login)
import type { MeDto } from '@pickleball/contracts';

declare global {
  namespace App {
    interface PageData {
      me: MeDto | null;
    }
  }
}

export {};
