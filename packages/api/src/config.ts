// entorno de la api, leído al usarlo y nunca al importar: index.ts carga el .env antes de servir nada
import { GOOGLE_ISSUER } from './constants.js';

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} no configurado en .env`);
  return value;
};

export const config = {
  get oidcIssuer(): string {
    return process.env.OIDC_ISSUER || GOOGLE_ISSUER;
  },
  get oidcClientId(): string {
    return required('OIDC_CLIENT_ID');
  },
  get oidcClientSecret(): string {
    return required('OIDC_CLIENT_SECRET');
  },
  /** url pública sin barra final: de ella sale el callback de oauth. */
  get publicBaseUrl(): string {
    return required('PUBLIC_BASE_URL').replace(/\/$/, '');
  },
  get secureCookies(): boolean {
    return process.env.NODE_ENV === 'production';
  },
};
