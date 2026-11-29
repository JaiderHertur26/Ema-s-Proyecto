/** Reaplica FLAG_SECURE en Android aun cuando Expo ya tiene una clave activa.
 * Nueva clave primero; libera la anterior después para evitar intervalos sin protección.
 * iOS no debe rotar claves: su implementación nativa tiene un comportamiento distinto.
 */
type ScreenCaptureAdapter = {
  prevent: (key: string) => Promise<void>;
  allow: (key: string) => Promise<void>;
};

export function createAndroidCapturePolicy(adapter: ScreenCaptureAdapter) {
  let activeKey: string | null = null;
  let counter = 0;
  let desired = false;
  let serial: Promise<void> = Promise.resolve();

  function setProtected(enabled: boolean): Promise<void> {
    desired = enabled;
    serial = serial.catch(() => undefined).then(async () => {
      if (!desired) {
        const previous = activeKey;
        activeKey = null;
        if (previous) await adapter.allow(previous);
        return;
      }

      const next = `emaus-android-capture-${++counter}`;
      await adapter.prevent(next);
      const previous = activeKey;
      activeKey = next;

      // Expo no libera la protección nativa mientras quede otra clave activa.
      if (previous) await adapter.allow(previous);
    });
    return serial;
  }

  return { setProtected };
}
