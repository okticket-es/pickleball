// a dónde volver tras entrar, igual en la api (callback de google) y en la web (redirección a /login): solo una ruta
// del propio origen y nunca la propia página de entrada. se resuelve como lo haría el navegador (que trata «\» como
// «/», así que «/\otro.com» es otro host) y se compara el origen; cualquier otra cosa vuelve al inicio
export const LOGIN_PATH = '/login';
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
    // volver a /login tras entrar dejaba en la página de entrada con la sesión ya abierta (t#803)
    const usable = target.origin === base.origin && path !== LOGIN_PATH;
    return usable ? `${path}${target.search}${target.hash}` : HOME;
  } catch (err) {
    console.warn(`[return-path] ruta ilegible, se vuelve al inicio: ${String(err)}`);
    return HOME;
  }
}
