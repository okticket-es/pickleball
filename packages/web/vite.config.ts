// vite con el preset de la plataforma: proxy de /api en dev, textos con paraglide y pwa instalable
import { createPwaOptions, createWebConfig } from '@platform/config/vite';

const NAVY = '#212242';

export default createWebConfig({
  proxy: ['/api'],
  i18n: { strategy: ['localStorage', 'preferredLanguage', 'baseLocale'] },
  pwa: createPwaOptions({
    name: 'Okticket Pickleball',
    shortName: 'Pickleball',
    description: 'Partidos, clasificación y marcador del pickleball de Okticket',
    themeColor: NAVY,
    shortcuts: [
      { name: 'Marcador', url: '/scorer' },
      { name: 'Registrar partido', url: '/matches/new' },
    ],
  }),
});
