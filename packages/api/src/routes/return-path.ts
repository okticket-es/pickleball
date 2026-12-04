// a dónde volver tras entrar: solo una ruta del propio origen. se resuelve como lo haría el navegador (que trata «\»
// como «/», así que «/\otro.com» es otro host) y se compara el origen; cualquier otra cosa vuelve al inicio
const HOME = '/';
const LEADING_SLASHES = /^[/\\]+/;

/** ruta segura (path + query + hash) del mismo origen que `baseUrl`, o «/». */
export function returnPath(value: string | null | undefined, baseUrl: string): string {
  if (!value) return HOME;
  const base = new URL(baseUrl);
  try {
    const target = new URL(value, base);
    // «/.//otro.com» se normaliza a la ruta «//otro.com», que en un Location vuelve a ser otro host
    const path = target.pathname.replace(LEADING_SLASHES, '/');
    return target.origin === base.origin ? `${path}${target.search}${target.hash}` : HOME;
  } catch (err) {
    console.warn(`[oidc] returnTo ilegible, se vuelve al inicio: ${String(err)}`);
    return HOME;
  }
}
