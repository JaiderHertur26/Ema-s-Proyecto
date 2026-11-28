import type { SQLiteDatabase } from 'expo-sqlite';

import { supabaseConfig } from '@/config/supabase';
import { getLocalIdentityProfile } from '@/data/repositories/profile-repository';
import {
  countUnresolvedSyncConflicts,
  hasUnresolvedSyncConflict,
  saveSyncConflict,
} from '@/data/repositories/sync-conflict-repository';
import {
  countPendingSync,
  markSyncAttempt,
  markSyncFailure,
  markSyncSuccess,
} from '@/data/repositories/sync-runtime-repository';
import {
  enqueueSync,
  hasPendingEntity,
  listPendingSync,
  markOutboxFailure,
  removeOutboxItem,
  upsertSyncMetadata,
} from '@/data/repositories/sync-repository';
import { getSupabaseClient } from '@/services/auth/supabase-client';
import { uploadMemoryPhoto } from '@/services/media/cloud-photo-storage';
import { uploadMemoryAudio } from '@/services/media/cloud-audio-storage';
import { syncPersonalState } from './personal-cloud-state';

import { syncProfileDisplayName } from './profile-sync';

import {
  applyRemoteEntity,
  buildRemoteEntity,
  getRemoteClientUpdatedAt,
  getRemoteServerUpdatedAt,
  isSupportedSyncTable,
  supportedSyncTables,
  type SupportedSyncTable,
} from './entity-adapter';

type JsonRecord = Record<string, unknown>;

export type SyncRunResult = {
  status:
    | 'disabled'
    | 'no_session'
    | 'success'
    | 'partial'
    | 'failed';
  pushed: number;
  pulled: number;
  conflicts: number;
  pending: number;
  message: string | null;
};

function asTimestamp(value: string | null) {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getSyncErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  if (
    error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof error.message === 'string' &&
    error.message.trim()
  ) {
    return error.message;
  }

  return 'Falló la sincronización remota.';
}

async function pushOutbox(
  db: SQLiteDatabase,
  remoteUserId: string
): Promise<{ pushed: number; conflicts: number }> {
  const items = await listPendingSync(db, 100);
  let pushed = 0;
  let conflicts = 0;

  for (const item of items) {
    if (!isSupportedSyncTable(item.entityTable)) {
      const message = `Entidad no soportada todavía: ${item.entityTable}`;
      await markOutboxFailure(db, item.id, message);
      throw new Error(message);
    }

    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase no está configurado.');

    let localEntity = await buildRemoteEntity(
      db,
      item.entityTable,
      item.entityId,
      remoteUserId
    );

    if (!localEntity) {
      const message = `No existe localmente ${item.entityTable}/${item.entityId}`;
      await markOutboxFailure(db, item.id, message);
      throw new Error(message);
    }

    const { data: remoteExisting, error: readError } = await client
      .from(item.entityTable)
      .select('*')
      .eq('id', item.entityId)
      .maybeSingle();

    if (readError) {
      await markOutboxFailure(db, item.id, readError.message);
      throw readError;
    }

    const localUpdatedAt = getRemoteClientUpdatedAt(localEntity);

    if (remoteExisting) {
      const remoteRow = remoteExisting as JsonRecord;
      const remoteUpdatedAt = getRemoteClientUpdatedAt(remoteRow);

      if (
        asTimestamp(remoteUpdatedAt) > asTimestamp(localUpdatedAt)
      ) {
        await saveSyncConflict(db, {
          entityTable: item.entityTable,
          entityId: item.entityId,
          localPayload: localEntity,
          remotePayload: remoteRow,
        });

        await upsertSyncMetadata(db, {
          entityTable: item.entityTable,
          entityId: item.entityId,
          localUpdatedAt,
          remoteUpdatedAt: getRemoteServerUpdatedAt(remoteRow),
          syncState: 'conflict',
        });

        await removeOutboxItem(db, item.id);
        conflicts += 1;
        continue;
      }
    }

    if (
      item.entityTable === 'grief_journeys' &&
      localEntity.active === true &&
      !localEntity.deleted_at
    ) {
      const { error: deactivateError } = await client
        .from('grief_journeys')
        .update({
          active: false,
          client_updated_at: localUpdatedAt ?? new Date().toISOString(),
        })
        .eq('user_id', remoteUserId)
        .eq('active', true)
        .is('deleted_at', null)
        .neq('id', item.entityId);

      if (deactivateError) {
        await markOutboxFailure(db, item.id, deactivateError.message);
        throw deactivateError;
      }
    }

    if (
      item.entityTable === 'memories' &&
      (localEntity.type === 'photo' || localEntity.type === 'audio') &&
      !localEntity.deleted_at &&
      !localEntity.media_object_path
    ) {
      if (localEntity.type === 'photo') {
        await uploadMemoryPhoto(db, item.entityId, remoteUserId);
      } else {
        await uploadMemoryAudio(db, item.entityId, remoteUserId);
      }

      localEntity = await buildRemoteEntity(
        db,
        item.entityTable,
        item.entityId,
        remoteUserId
      );

      if (!localEntity) {
        throw new Error('El archivo dejó de estar disponible durante el respaldo.');
      }
    }

    const { data: remoteSaved, error: saveError } = await client
      .from(item.entityTable)
      .upsert(localEntity, { onConflict: 'id' })
      .select('client_updated_at, server_updated_at')
      .single();

    if (saveError) {
      await markOutboxFailure(db, item.id, saveError.message);
      throw saveError;
    }

    const savedRow = remoteSaved as JsonRecord;

    await upsertSyncMetadata(db, {
      entityTable: item.entityTable,
      entityId: item.entityId,
      localUpdatedAt,
      remoteUpdatedAt: getRemoteServerUpdatedAt(savedRow),
      syncState: 'synced',
    });

    await removeOutboxItem(db, item.id);
    pushed += 1;
  }

  return { pushed, conflicts };
}

async function pullTable(
  db: SQLiteDatabase,
  table: SupportedSyncTable,
  localOwnerId: string,
  remoteUserId: string
) {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');

  // Una respuesta de PostgREST no garantiza la tabla completa: por defecto
  // puede truncarse a 1.000 filas. Avanzar por ID evita perder registros
  // incluso si se agregan nuevos mientras se recupera una cuenta.
  const pageSize = 250;
  let lastRemoteId: string | null = null;
  let pulled = 0;

  while (true) {
    let query = client
      .from(table)
      .select('*')
      .eq('user_id', remoteUserId)
      .order('id', { ascending: true })
      .limit(pageSize);
    if (lastRemoteId) query = query.gt('id', lastRemoteId);
    const { data, error } = await query;
    if (error) throw error;
    if (!data?.length) break;

    for (const raw of data) {
    const remoteRow = raw as JsonRecord;
    const entityId = String(remoteRow.id);

    if (
      (await hasPendingEntity(db, table, entityId)) ||
      (await hasUnresolvedSyncConflict(db, table, entityId))
    ) {
      // Nunca sustituir silenciosamente una versión local cuya diferencia
      // con la nube necesita una decisión explícita del usuario.
      continue;
    }

    const localEntity = await buildRemoteEntity(
      db,
      table,
      entityId,
      remoteUserId
    );

    const remoteClientUpdatedAt = getRemoteClientUpdatedAt(remoteRow);
    const localClientUpdatedAt = localEntity
      ? getRemoteClientUpdatedAt(localEntity)
      : null;

    if (
      localEntity &&
      asTimestamp(localClientUpdatedAt) > asTimestamp(remoteClientUpdatedAt)
    ) {
      await enqueueSync(
        db,
        localOwnerId,
        table,
        entityId,
        'update',
        localEntity
      );
      continue;
    }

    await applyRemoteEntity(db, table, remoteRow, localOwnerId);

    await upsertSyncMetadata(db, {
      entityTable: table,
      entityId,
      localUpdatedAt: remoteClientUpdatedAt,
      remoteUpdatedAt: getRemoteServerUpdatedAt(remoteRow),
      syncState: 'synced',
    });

    pulled += 1;
    }

    const lastId = String(data[data.length - 1].id);
    if (lastRemoteId && lastId <= lastRemoteId) {
      throw new Error('La paginación de respaldo remoto no pudo avanzar.');
    }
    lastRemoteId = lastId;
    if (data.length < pageSize) break;
  }

  return pulled;
}

async function pullRemote(
  db: SQLiteDatabase,
  localOwnerId: string,
  remoteUserId: string
) {
  let pulled = 0;

  for (const table of supportedSyncTables) {
    pulled += await pullTable(
      db,
      table,
      localOwnerId,
      remoteUserId
    );
  }

  return pulled;
}

// Una sola sincronización por base: evita escrituras y actualizaciones
// de metadatos en paralelo cuando se abren etapas, notificaciones o la app.
const activeSyncs = new WeakMap<SQLiteDatabase, Promise<SyncRunResult>>();

export function syncNow(db: SQLiteDatabase): Promise<SyncRunResult> {
  const running = activeSyncs.get(db);
  if (running) return running;
  const task = performSyncNow(db);
  activeSyncs.set(db, task);
  void task.finally(() => {
    if (activeSyncs.get(db) === task) activeSyncs.delete(db);
  }).catch(() => undefined);
  return task;
}

async function performSyncNow(db: SQLiteDatabase): Promise<SyncRunResult> {
  if (!supabaseConfig.syncEnabled) {
    return {
      status: 'disabled',
      pushed: 0,
      pulled: 0,
      conflicts: 0,
      pending: await countPendingSync(db),
      message: 'La sincronización remota todavía no está habilitada.',
    };
  }

  const client = getSupabaseClient();

  if (!client) {
    return {
      status: 'failed',
      pushed: 0,
      pulled: 0,
      conflicts: 0,
      pending: await countPendingSync(db),
      message: 'Supabase no está configurado.',
    };
  }

  const {
    data: { session },
    error: sessionError,
  } = await client.auth.getSession();

  if (sessionError || !session?.user) {
    return {
      status: 'no_session',
      pushed: 0,
      pulled: 0,
      conflicts: 0,
      pending: await countPendingSync(db),
      message: sessionError?.message ?? 'No hay una sesión remota disponible.',
    };
  }

  const localProfile = await getLocalIdentityProfile(db);
  if (localProfile.remoteUserId !== session.user.id) {
    return {
      status: 'failed',
      pushed: 0,
      pulled: 0,
      conflicts: 0,
      pending: await countPendingSync(db),
      message: 'Identidad local y sesión remota diferentes: respaldo detenido para proteger tus datos.',
    };
  }
  const pendingBefore = await countPendingSync(db);
  await markSyncAttempt(db, pendingBefore);

  try {
    const push = await pushOutbox(db, session.user.id);
    const pulled = await pullRemote(
      db,
      localProfile.id,
      session.user.id
    );
    await syncProfileDisplayName(db, localProfile.id, session.user.id);
    await syncPersonalState(db, localProfile.id, session.user.id);
    const [pendingAfter, unresolvedConflicts] = await Promise.all([
      countPendingSync(db),
      countUnresolvedSyncConflicts(db),
    ]);

    await markSyncSuccess(db, pendingAfter);

    return {
      status: pendingAfter === 0 && unresolvedConflicts === 0 ? 'success' : 'partial',
      pushed: push.pushed,
      pulled,
      conflicts: unresolvedConflicts,
      pending: pendingAfter,
      message: unresolvedConflicts > 0
        ? 'Hay ' + unresolvedConflicts +
          ' diferencia(s) entre los recuerdos locales y la nube. Se conservaron ambas versiones para revisión.'
        : null,
    };
  } catch (error) {
    const pendingAfter = await countPendingSync(db);
    const message = getSyncErrorMessage(error);

    await markSyncFailure(db, message, pendingAfter);

    return {
      status: 'failed',
      pushed: 0,
      pulled: 0,
      conflicts: 0,
      pending: pendingAfter,
      message,
    };
  }
}
