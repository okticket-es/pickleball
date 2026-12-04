// pantalla encendida mientras dura un partido en el marcador (screen wake lock). el sistema la suelta al ocultar la
// pestaña, así que se vuelve a pedir al volver. sin soporte o sin permiso, el móvil se bloquea como siempre
/** pide la pantalla encendida y devuelve con qué soltarla. */
export function keepAwake(): () => void {
  if (!('wakeLock' in navigator)) return () => {};
  let lock: WakeLockSentinel | null = null;
  let active = true;
  const acquire = async () => {
    if (!active || document.visibilityState !== 'visible') return;
    try {
      lock = await navigator.wakeLock.request('screen');
    } catch (err) {
      console.warn('[scorer] la pantalla puede apagarse (sin wake lock):', err);
    }
  };
  const onVisibility = () => void acquire();
  document.addEventListener('visibilitychange', onVisibility);
  void acquire();
  return () => {
    active = false;
    document.removeEventListener('visibilitychange', onVisibility);
    void lock?.release();
  };
}
