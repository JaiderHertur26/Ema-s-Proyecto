import * as Crypto from 'expo-crypto';

/**
 * SHA-256 real sobre los bytes binarios, no sobre cadenas base64 ni el nombre.
 * El servidor guarda la huella como metadato de cada objeto privado.
 */
export async function sha256Bytes(bytes: ArrayBuffer): Promise<string> {
  const digest = await Crypto.digest(
    Crypto.CryptoDigestAlgorithm.SHA256,
    new Uint8Array(bytes)
  );
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

type Metadata = Record<string, unknown>;

/** Maneja tanto la forma nativa como el camelCase del SDK de Storage. */
export function parseMediaIntegrityInfo(info: unknown): {
  sha256: string;
  bytes: number;
} | null {
  if (!info || typeof info !== 'object') return null;
  const outer = info as Metadata;
  const raw = outer.metadata;
  if (!raw || typeof raw !== 'object') return null;
  const metadata = raw as Metadata;
  const custom = (
    metadata.userMetadata ??
    metadata.user_metadata ??
    metadata.user_meta ??
    metadata
  ) as Metadata;
  if (!custom || typeof custom !== 'object') return null;
  const hash = custom.emaus_sha256 ?? custom.emausSha256;
  const length = custom.emaus_bytes ?? custom.emausBytes;
  if (hash === undefined && length === undefined) return null; // Objeto anterior a V15.
  if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) {
    throw new Error('La huella SHA-256 del archivo es inválida.');
  }
  const size = typeof length === 'string' && /^\d+$/.test(length)
    ? Number(length)
    : length;
  if (!Number.isSafeInteger(size) || (size as number) <= 0) {
    throw new Error('Los metadatos de tamaño del archivo son inválidos.');
  }
  return { sha256: hash, bytes: size as number };
}

export async function assertMediaSha256(
  bytes: ArrayBuffer,
  info: { sha256: string; bytes: number }
) {
  if (bytes.byteLength !== info.bytes) {
    throw new Error('El archivo recuperado no coincide con la longitud del original.');
  }
  const hash = await sha256Bytes(bytes);
  if (hash !== info.sha256) {
    throw new Error('La fotografía o el audio no coincide con la huella SHA-256 original.');
  }
}

export function mediaIntegrityMetadata(hash: string, bytes: number) {
  if (!/^[a-f0-9]{64}$/.test(hash) || !Number.isSafeInteger(bytes) || bytes <= 0) {
    throw new Error('No se puede crear un respaldo sin una huella válida.');
  }
  return { emaus_sha256: hash, emaus_bytes: String(bytes) };
}
