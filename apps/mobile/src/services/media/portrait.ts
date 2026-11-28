import { File } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { getLocalIdentityProfile } from '@/data/repositories/profile-repository';
import { getMemoryById } from '@/data/repositories/memory-repository';
import { ensureMemoryPhotoCached } from '@/services/media/cloud-photo-storage';

export const PORTRAIT_MEMORY_TITLE = 'Retrato principal de mi ser querido';

export async function loadLovedOnePortrait(
  db: SQLiteDatabase,
  lovedOneId: string
): Promise<string | null> {
  const row = await db.getFirstAsync<{
    id: string;
    media_uri: string | null;
    media_object_path: string | null;
  }>(
    `SELECT id, media_uri, media_object_path FROM memories
      WHERE loved_one_id = ?
        AND type = 'photo' AND title = ?
        AND deleted_at IS NULL
      ORDER BY created_at DESC LIMIT 1`,
    lovedOneId,
    PORTRAIT_MEMORY_TITLE
  );

  if (!row) return null;

  if (row.media_uri) {
    const file = new File(row.media_uri);
    if (file.exists) return file.uri;
  }

  if (!row.media_object_path) return null;
  const profile = await getLocalIdentityProfile(db);
  if (!profile.remoteUserId) return null;
  const memory = await getMemoryById(db, row.id);
  if (!memory) return null;
  return ensureMemoryPhotoCached(db, memory, profile.remoteUserId);
}
