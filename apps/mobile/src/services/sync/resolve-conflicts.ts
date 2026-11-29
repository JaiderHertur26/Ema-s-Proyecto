import type { SQLiteDatabase } from 'expo-sqlite';

import { getLocalIdentityProfile } from '@/data/repositories/profile-repository';
import { upsertSyncMetadata } from '@/data/repositories/sync-repository';
import { getSupabaseClient } from '@/services/auth/supabase-client';
import {
  applyRemoteEntity,
  buildRemoteEntity,
  getRemoteClientUpdatedAt,
  getRemoteServerUpdatedAt,
  isSupportedSyncTable,
} from '@/services/sync/entity-adapter';

type JsonRecord = Record<string, unknown>;
export type ConflictChoice = 'device' | 'cloud';
export type PendingDifference = {
  id: string;
  entityTable: string;
  entityId: string;
  localPayload: JsonRecord;
  remotePayload: JsonRecord;
  detectedAt: string;
};

type ConflictRow = {
  id: string;
  entity_table: string;
  entity_id: string;
  local_payload_json: string;
  remote_payload_json: string;
  detected_at: string;
};

function parseRow(payload: string): JsonRecord {
  const value: unknown = JSON.parse(payload);
  if (!value || Array.isArray(value) || typeof value !== 'object') {
    throw new Error('La copia del recuerdo no tiene un formato válido.');
  }
  return value as JsonRecord;
}

function parseConflict(row: ConflictRow): PendingDifference {
  return {
    id: row.id,
    entityTable: row.entity_table,
    entityId: row.entity_id,
    localPayload: parseRow(row.local_payload_json),
    remotePayload: parseRow(row.remote_payload_json),
    detectedAt: row.detected_at,
  };
}

export async function listPendingDifferences(db: SQLiteDatabase): Promise<PendingDifference[]> {
  const rows = await db.getAllAsync<ConflictRow>(
    `SELECT id, entity_table, entity_id, local_payload_json,
            remote_payload_json, detected_at
       FROM sync_conflicts WHERE resolved_at IS NULL
       ORDER BY detected_at DESC LIMIT 200`
  );
  return rows.map(parseConflict);
}

function sameVersion(a: JsonRecord, b: JsonRecord): boolean {
  return a.id === b.id &&
    a.user_id === b.user_id &&
    a.client_updated_at === b.client_updated_at &&
    a.deleted_at === b.deleted_at;
}

export function canResolveDifference(
  table: string,
  local: JsonRecord,
  remote: JsonRecord
): boolean {
  if (!isSupportedSyncTable(table)) return false;
  if (table === 'grief_journeys') return false; // Solo puede existir un camino activo.
  if (table === 'memories' &&
      (local.type === 'audio' || local.type === 'photo' ||
       remote.type === 'audio' || remote.type === 'photo')) return false;
  return true;
}

/**
 * Una decisión explícita, nunca una combinación automática. El conflicto y
 * ambas copias permanecen en SQLite con historial incluso después de resolver.
 * Si la cuenta, la nube o el dato local cambiaron, no se ejecuta la decisión.
 */
export async function resolvePendingDifference(
  db: SQLiteDatabase,
  conflictId: string,
  choice: ConflictChoice
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('El respaldo no está conectado. Intenta más tarde.');
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user) throw new Error('Inicia sesión en la cuenta original para revisar tus recuerdos.');
  const localProfile = await getLocalIdentityProfile(db);
  if (localProfile.remoteUserId !== user.id) {
    throw new Error('Esta cuenta no coincide con la propietaria de tus recuerdos.');
  }
  const row = await db.getFirstAsync<ConflictRow>(
    `SELECT id,entity_table,entity_id,local_payload_json,remote_payload_json,detected_at
       FROM sync_conflicts WHERE id=? AND resolved_at IS NULL`, conflictId);
  if (!row) throw new Error('Esta diferencia ya fue resuelta o no existe.');
  const conflict = parseConflict(row);
  if (!canResolveDifference(conflict.entityTable, conflict.localPayload, conflict.remotePayload)) {
    throw new Error('Este tipo de recuerdo requiere revisión especializada. Conservamos ambas copias sin cambios.');
  }
  if (!isSupportedSyncTable(conflict.entityTable)) throw new Error('Tipo de recuerdo no compatible.');
  if (conflict.localPayload.user_id !== user.id ||
      conflict.remotePayload.user_id !== user.id ||
      conflict.localPayload.id !== conflict.entityId ||
      conflict.remotePayload.id !== conflict.entityId) {
    throw new Error('Los datos no pertenecen a la identidad o al registro esperado.');
  }

  const currentLocal = await buildRemoteEntity(db, conflict.entityTable, conflict.entityId, user.id);
  if (!currentLocal || JSON.stringify(currentLocal) !== JSON.stringify(conflict.localPayload)) {
    throw new Error('Este recuerdo fue modificado de nuevo en el teléfono. No sobrescribiremos los cambios.');
  }
  const { data: currentRemote, error: remoteError } = await client
    .from(conflict.entityTable).select('*').eq('id', conflict.entityId)
    .eq('user_id', user.id).maybeSingle();
  if (remoteError) throw remoteError;
  if (!currentRemote || !sameVersion(currentRemote as JsonRecord, conflict.remotePayload)) {
    throw new Error('La copia en la nube cambió desde la detección del conflicto. No se sobrescribirá.');
  }

  const now = new Date().toISOString();
  if (choice === 'device') {
    const updatedLocal = { ...currentLocal, client_updated_at: now };
    // Comparación optimista: jamás sobreescribir una versión que haya cambiado.
    const { data: saved, error: updateError } = await client
      .from(conflict.entityTable)
      .update(updatedLocal)
      .eq('id', conflict.entityId)
      .eq('user_id', user.id)
      .eq('client_updated_at', String(conflict.remotePayload.client_updated_at))
      .select('id,client_updated_at,server_updated_at').maybeSingle();
    if (updateError) throw updateError;
    if (!saved) throw new Error('La nube recibió otros cambios. No se realizó ninguna sustitución.');
    await db.withExclusiveTransactionAsync(async tx => {
      const stillPending = await tx.getFirstAsync<{id:string}>(
        'SELECT id FROM sync_conflicts WHERE id=? AND resolved_at IS NULL', conflictId);
      if (!stillPending) return;
      // La versión conservada se replica localmente también con la nueva fecha.
      if (!['prayer_logs', 'emotional_checkins'].includes(conflict.entityTable)) {
        await tx.runAsync(
          `UPDATE ${conflict.entityTable} SET updated_at=? WHERE id=? AND owner_id=?`,
          now, conflict.entityId, localProfile.id
        );
      }
      await upsertSyncMetadata(tx, {
        entityTable: conflict.entityTable,
        entityId: conflict.entityId,
        localUpdatedAt: now,
        remoteUpdatedAt: getRemoteServerUpdatedAt(saved as JsonRecord),
        syncState: 'synced',
      });
      await tx.runAsync(
        'UPDATE sync_conflicts SET resolved_at=?, resolution=? WHERE id=? AND resolved_at IS NULL',
        now, 'device', conflictId
      );
    });
  } else {
    await db.withExclusiveTransactionAsync(async tx => {
      const stillPending = await tx.getFirstAsync<{id:string}>(
        'SELECT id FROM sync_conflicts WHERE id=? AND resolved_at IS NULL', conflictId);
      if (!stillPending) throw new Error('La diferencia ya fue resuelta.');
      const unchanged = await buildRemoteEntity(tx, conflict.entityTable as import('./entity-adapter').SupportedSyncTable, conflict.entityId, user.id);
      if (!unchanged || JSON.stringify(unchanged) !== JSON.stringify(conflict.localPayload)) {
        throw new Error('El recuerdo cambió en el teléfono. Se conservan ambas versiones.');
      }
      await applyRemoteEntity(tx, conflict.entityTable as import('./entity-adapter').SupportedSyncTable, currentRemote as JsonRecord, localProfile.id);
      await upsertSyncMetadata(tx, {
        entityTable: conflict.entityTable,
        entityId: conflict.entityId,
        localUpdatedAt: getRemoteClientUpdatedAt(currentRemote as JsonRecord),
        remoteUpdatedAt: getRemoteServerUpdatedAt(currentRemote as JsonRecord),
        syncState: 'synced',
      });
      await tx.runAsync(
        'UPDATE sync_conflicts SET resolved_at=?, resolution=? WHERE id=? AND resolved_at IS NULL',
        now, 'cloud', conflictId
      );
    });
  }
}
