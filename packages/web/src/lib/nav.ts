// las cuatro pestañas de la app: abajo en el móvil (TabBar) y en la cabecera en escritorio (AppBar). una pantalla que
// cuelga de otra marca su madre (registrar partido → partidos; el perfil de otro, la explicación del elo y los récords →
// clasificación)
import type { IconName } from '$lib/components/Icon.svelte';
import * as m from '$lib/paraglide/messages';

export interface NavTab {
  href: string;
  icon: IconName;
  label: string;
  match: (path: string) => boolean;
}

/** las pestañas para quien mira (su perfil es la cuarta), en orden. */
export function navTabs(meId: number): NavTab[] {
  const mine = `/players/${meId}`;
  return [
    {
      href: '/',
      icon: 'trophy',
      label: m.nav_standings(),
      match: (p) => p === '/' || p === '/elo' || p === '/records' || (p.startsWith('/players/') && p !== mine),
    },
    { href: '/matches', icon: 'list', label: m.nav_matches(), match: (p) => p.startsWith('/matches') },
    { href: '/scorer', icon: 'paddle', label: m.nav_scorer(), match: (p) => p.startsWith('/scorer') },
    { href: mine, icon: 'user', label: m.nav_profile(), match: (p) => p === mine },
  ];
}
