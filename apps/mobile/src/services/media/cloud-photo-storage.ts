import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  getMemoryById,
  type MemoryRecord,
  updateMemoryLocalMediaUri,
  updateMemoryMediaRemotePath,
} from '@/data/repositories/memory-repository';
import { getSupabaseClient } from '@/services/auth/supabase-client';
import { assertOwnedMemoryMediaPath, assertPrivateMediaLength, usableLocalMediaLength } from './media-restore-validation';
import { assertMediaSha256, mediaIntegrityMetadata, parseMediaIntegrityInfo, sha256Bytes } from './media-sha256';

export const MEMORY_MEDIA_BUCKET = 'emaus-private';
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

function extensionFromMime(mimeType: string | null) {
  switch (mimeType?.toLowerCase()) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/heic':
      return 'heic';
    case 'image/heif':
      return 'heif';
    default:
      return 'jpg';
  }
}

function mimeFromExtension(extension: string) {
  switch (extension.toLowerCase()) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'heic':
      return 'image/heic';
    case 'heif':
      return 'image/heif';
    default:
      return 'image/jpeg';
  }
}

function extensionFromPath(path: string) {
  const match = path.match(/\.([a-zA-Z0-9]+)$/);
  return match?.[1]?.toLowerCase() ?? 'jpg';
}

function objectPathFor(
  remoteUserId: string,
  memoryId: string,
  mimeType: string | null
) {
  const extension = extensionFromMime(mimeType);
  return `${remoteUserId}/memories/${memoryId}/original.${extension}`;
}

export async function uploadMemoryPhoto(
  db: SQLiteDatabase,
  memoryId: string,
  remoteUserId: string
) {
  const memory = await getMemoryById(db, memoryId);

  if (!memory || memory.type !== 'photo') {
    return null;
  }

  if (memory.mediaObjectPath) {
    assertOwnedMemoryMediaPath(memory.mediaObjectPath, remoteUserId, memory.id, 'photo');
    return memory.mediaObjectPath;
  }

  if (!memory.mediaUri) {
    throw new Error('La fotografía no tiene una copia local disponible.');
  }

  const file = new File(memory.mediaUri);

  if (!file.exists) {
    throw new Error('La copia local de la fotografía ya no existe.');
  }

  const size = file.size;
  assertPrivateMediaLength('photo', size, memory.mediaSizeBytes);

  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase no está configurado.');
  }

  const objectPath = objectPathFor(
    remoteUserId,
    memory.id,
    memory.mediaMimeType
  );
  const arrayBuffer = await file.arrayBuffer();
  assertPrivateMediaLength('photo', arrayBuffer.byteLength, size);
  const originalHash = await sha256Bytes(arrayBuffer);
  const contentType =
    memory.mediaMimeType ?? mimeFromExtension(file.extension.replace('.', ''));

  const bucket = client.storage.from(MEMORY_MEDIA_BUCKET);
  const { error } = await bucket.upload(objectPath, arrayBuffer, {
    contentType,
    cacheControl: '3600',
    upsert: false, // Los originales no se reemplazan silenciosamente.
    metadata: mediaIntegrityMetadata(originalHash, size),
  });
  // Si la subida se completó pero la respuesta se perdió, se valida el objeto
  // anterior en lugar de sobrescribirlo; evita pérdida por reintentos.
  const alreadyExists = !!error &&
    (String(error.statusCode) === '409' || /already exists|duplicate|conflict/i.test(error.message));
  if (error && !alreadyExists) {
    throw new Error(`No se pudo respaldar la fotografía: ${error.message}`);
  }
  const { data: stored, error: infoError } = await bucket.info(objectPath);
  if (infoError || !stored) {
    throw new Error('No se pudo comprobar la huella del respaldo de la fotografía.');
  }
  const integrity = parseMediaIntegrityInfo(stored);
  if (!integrity || integrity.sha256 !== originalHash || integrity.bytes !== size) {
    throw new Error('El respaldo remoto no coincide con el original; no se reemplazó el archivo.');
  }

  await updateMemoryMediaRemotePath(
    db,
    memory.id,
    objectPath,
    contentType,
    size
  );

  return objectPath;
}

export async function ensureMemoryPhotoCached(
  db: SQLiteDatabase,
  memory: MemoryRecord,
  remoteUserId: string,
  options: { verifyFromCloud?: boolean } = {}
) {
  if (memory.type !== 'photo') {
    return null;
  }

  if (memory.mediaUri) {
    const existing = new File(memory.mediaUri);
    if (!options.verifyFromCloud && existing.exists && usableLocalMediaLength('photo', existing.size, memory.mediaSizeBytes)) return existing.uri;
  }

  if (!memory.mediaObjectPath) {
    return null;
  }

  assertOwnedMemoryMediaPath(memory.mediaObjectPath, remoteUserId, memory.id, 'photo');

  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase no está configurado.');
  }

  const bucket = client.storage.from(MEMORY_MEDIA_BUCKET);
  const { data: objectInfo, error: infoError } = await bucket.info(memory.mediaObjectPath);
  if (infoError || !objectInfo) {
    throw new Error('No se pudo consultar la integridad de la fotografía remota.');
  }
  const integrity = parseMediaIntegrityInfo(objectInfo);
  const { data, error } = await bucket.download(memory.mediaObjectPath);

  if (error || !data) {
    throw new Error(
      `No se pudo recuperar la fotografía: ${error?.message ?? 'sin archivo'}`
    );
  }

  const originalBytes = await data.arrayBuffer();
  assertPrivateMediaLength('photo', originalBytes.byteLength, memory.mediaSizeBytes);
  if (integrity) await assertMediaSha256(originalBytes, integrity);
  // Los archivos históricos sin metadatos SHA conservan validación de tamaño,
  // pero NO se consideran criptográficamente certificados.
  const bytes = new Uint8Array(originalBytes);
  const extension = extensionFromPath(memory.mediaObjectPath);
  const directory = new Directory(Paths.document, 'emaus-media', 'photos');

  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }

  const file = new File(directory, `${memory.id}.${extension}`);
  file.create({ intermediates: true, overwrite: true });
  file.write(bytes);

  await updateMemoryLocalMediaUri(db, memory.id, file.uri);

  return file.uri;
}
