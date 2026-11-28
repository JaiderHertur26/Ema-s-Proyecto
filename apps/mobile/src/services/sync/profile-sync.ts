import type { SQLiteDatabase } from 'expo-sqlite';

import { upsertSyncMetadata } from '@/data/repositories/sync-repository';
import { getSupabaseClient } from '@/services/auth/supabase-client';

type LocalProfile = {
  id: string;
  display_name: string | null;
  updated_at: string;
};

type RemoteProfile = {
  display_name: string | null;
  client_updated_at: string;
};

function timestamp(value: string) {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Syncs the optional display name without uploading unrelated local profile data.
 * The first cloud restore wins over a newly created, empty local profile.
 */
export async function syncProfileDisplayName(
  db: SQLiteDatabase,
  localOwnerId: string,
  remoteUserId: string
) {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');

  const local = await db.getFirstAsync<LocalProfile>(
    'SELECT id, display_name, updated_at FROM profiles WHERE id = ?',
    localOwnerId
  );
  if (!local) throw new Error('Perfil local no disponible.');

  const { data: remote, error: readError } = await client
    .from('profiles')
    .select('display_name, client_updated_at')
    .eq('user_id', remoteUserId)
    .single();
  if (readError) throw readError;

  const cloud = remote as RemoteProfile;
  const checkpoint = await db.getFirstAsync<{local_updated_at: string | null}>(
    "SELECT local_updated_at FROM sync_metadata WHERE entity_table = 'profiles' AND entity_id = ?",
    localOwnerId
  );

  const localName = local.display_name?.trim() || null;
  const remoteName = cloud.display_name?.trim() || null;
  const firstRestore = !checkpoint && !localName && !!remoteName;

  if (firstRestore || timestamp(cloud.client_updated_at) > timestamp(local.updated_at)) {
    if (localName !== remoteName) {
      await db.runAsync(
        'UPDATE profiles SET display_name = ?, updated_at = ? WHERE id = ?',
        remoteName,
        cloud.client_updated_at,
        localOwnerId
      );
    }
    await upsertSyncMetadata(db, {
      entityTable: 'profiles', entityId: localOwnerId,
      localUpdatedAt: cloud.client_updated_at,
      remoteUpdatedAt: cloud.client_updated_at,
      syncState: 'synced',
    });
    return;
  }

  if (localName !== remoteName) {
    const { error } = await client.from('profiles')
      .update({display_name: localName, client_updated_at: local.updated_at})
      .eq('user_id', remoteUserId);
    if (error) throw error;
  }
  await upsertSyncMetadata(db, {
    entityTable: 'profiles', entityId: localOwnerId,
    localUpdatedAt: local.updated_at,
    remoteUpdatedAt: local.updated_at,
    syncState: 'synced',
  });
}
