/**
 * Validación local no destructiva del material de Recuerdos.
 * Es una primera barrera contra archivos truncados o rutas alteradas.
 * NO sustituye un hash SHA-256 de extremo a extremo.
 */
export type PrivateMediaType = 'photo' | 'audio';

export const MAX_PRIVATE_PHOTO_BYTES = 15 * 1024 * 1024;
export const MAX_PRIVATE_AUDIO_BYTES = 30 * 1024 * 1024;

export function assertOwnedMemoryMediaPath(
  objectPath: string,
  remoteUserId: string,
  memoryId: string,
  type: PrivateMediaType
) {
  if (!remoteUserId || !memoryId || !/^[a-zA-Z0-9-]+$/.test(remoteUserId) ||
      !/^[a-zA-Z0-9-]+$/.test(memoryId)) {
    throw new Error('No se pudo validar el propietario del archivo.');
  }

  const expectedFolder = remoteUserId + '/memories/' + memoryId + '/';
  const match = objectPath.startsWith(expectedFolder)
    ? objectPath.slice(expectedFolder.length)
    : '';
  const pattern = type === 'photo'
    ? /^original\.(?:jpg|jpeg|png|webp|heic|heif)$/
    : /^original\.m4a$/;

  if (!pattern.test(match)) {
    throw new Error('El archivo remoto no corresponde a la identidad ni al recuerdo actual.');
  }
}

export function assertPrivateMediaLength(
  type: PrivateMediaType,
  actualBytes: number,
  expectedBytes: number | null
) {
  const limit = type === 'photo' ? MAX_PRIVATE_PHOTO_BYTES : MAX_PRIVATE_AUDIO_BYTES;
  if (!Number.isSafeInteger(actualBytes) || actualBytes <= 0 || actualBytes > limit) {
    throw new Error('El archivo está vacío, incompleto o supera el límite permitido.');
  }

  // El tamaño sincronizado identifica truncamiento, aunque no prueba hash.
  if (expectedBytes !== null &&
      (!Number.isSafeInteger(expectedBytes) || expectedBytes <= 0 ||
       expectedBytes > limit || actualBytes !== expectedBytes)) {
    throw new Error('El archivo recuperado no coincide con el tamaño del recuerdo original.');
  }
}

export function usableLocalMediaLength(
  type: PrivateMediaType,
  actualBytes: number,
  expectedBytes: number | null
): boolean {
  try {
    assertPrivateMediaLength(type, actualBytes, expectedBytes);
    return true;
  } catch {
    return false;
  }
}
