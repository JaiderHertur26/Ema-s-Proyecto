import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  getMemoryById,
  type MemoryRecord,
  updateMemoryLocalMediaUri,
  updateMemoryMediaRemotePath,
} from '@/data/repositories/memory-repository';
import { getSupabaseClient } from '@/services/auth/supabase-client';
import { MEMORY_MEDIA_BUCKET } from '@/services/media/cloud-photo-storage';
import { assertOwnedMemoryMediaPath, assertPrivateMediaLength, usableLocalMediaLength } from './media-restore-validation';
import { assertMediaSha256, mediaIntegrityMetadata, parseMediaIntegrityInfo, sha256Bytes } from './media-sha256';

export const MAX_AUDIO_BYTES = 30 * 1024 * 1024;

export async function uploadMemoryAudio(
  db: SQLiteDatabase,
  memoryId: string,
  remoteUserId: string
) {
  const memory = await getMemoryById(db, memoryId);
  if (!memory || memory.type !== 'audio') return null;
  if (memory.mediaObjectPath) {
    assertOwnedMemoryMediaPath(memory.mediaObjectPath, remoteUserId, memory.id, 'audio');
    return memory.mediaObjectPath;
  }
  if (!memory.mediaUri) throw new Error('No se encontró la grabación local.');
  const file = new File(memory.mediaUri);
  if (!file.exists) throw new Error('El audio no está disponible en este dispositivo.');
  assertPrivateMediaLength('audio', file.size, memory.mediaSizeBytes);
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');
  const path = remoteUserId + '/memories/' + memory.id + '/original.m4a';
  const buffer = await file.arrayBuffer();
  assertPrivateMediaLength('audio', buffer.byteLength, file.size);
  const originalHash = await sha256Bytes(buffer);
  const bucket = client.storage.from(MEMORY_MEDIA_BUCKET);
  const { error } = await bucket.upload(path, buffer, {
    contentType: 'audio/mp4',
    cacheControl: '3600',
    upsert: false,
    metadata: mediaIntegrityMetadata(originalHash, file.size),
  });
  const alreadyExists = !!error &&
    (String(error.statusCode) === '409' || /already exists|duplicate|conflict/i.test(error.message));
  if (error && !alreadyExists) throw new Error('No se pudo respaldar el audio: ' + error.message);
  const { data: stored, error: infoError } = await bucket.info(path);
  if (infoError || !stored) throw new Error('No se pudo comprobar la huella del respaldo del audio.');
  const integrity = parseMediaIntegrityInfo(stored);
  if (!integrity || integrity.sha256 !== originalHash || integrity.bytes !== file.size) {
    throw new Error('La grabación remota no coincide con el original; no se reemplazó el audio.');
  }
  await updateMemoryMediaRemotePath(db, memory.id, path, 'audio/mp4', file.size);
  return path;
}

export async function ensureMemoryAudioCached(
  db: SQLiteDatabase,
  memory: MemoryRecord,
  remoteUserId: string,
  options: { verifyFromCloud?: boolean } = {}
): Promise<string | null> {
  if (memory.type !== 'audio') return null;
  if (memory.mediaUri) {
    const file = new File(memory.mediaUri);
    if (!options.verifyFromCloud && file.exists && usableLocalMediaLength('audio', file.size, memory.mediaSizeBytes)) return file.uri;
  }
  if (!memory.mediaObjectPath) return null;
  assertOwnedMemoryMediaPath(memory.mediaObjectPath, remoteUserId, memory.id, 'audio');
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');
  const bucket = client.storage.from(MEMORY_MEDIA_BUCKET);
  const { data: objectInfo, error: infoError } = await bucket.info(memory.mediaObjectPath);
  if (infoError || !objectInfo) throw new Error('No se pudo consultar la integridad del audio remoto.');
  const integrity = parseMediaIntegrityInfo(objectInfo);
  const {data,error} = await bucket.download(memory.mediaObjectPath);
  if (error || !data) throw new Error(
    'No se pudo recuperar el audio: ' + (error?.message ?? 'sin archivo')
  );
  const buffer = await data.arrayBuffer();
  assertPrivateMediaLength('audio', buffer.byteLength, memory.mediaSizeBytes);
  if (integrity) await assertMediaSha256(buffer, integrity);
  const folder = new Directory(Paths.document, 'emaus-media', 'audios');
  if (!folder.exists) folder.create({intermediates:true,idempotent:true});
  const target = new File(folder, memory.id + '.m4a');
  target.create({intermediates:true,overwrite:true});
  target.write(new Uint8Array(buffer));
  await updateMemoryLocalMediaUri(db, memory.id, target.uri);
  return target.uri;
}
