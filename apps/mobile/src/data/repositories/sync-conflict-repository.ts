import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

export async function hasUnresolvedSyncConflict(
  db: SQLiteDatabase,
  entityTable: string,
  entityId: string
): Promise<boolean> {
  const row = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM sync_conflicts
      WHERE entity_table = ? AND entity_id = ? AND resolved_at IS NULL
      LIMIT 1`,
    entityTable,
    entityId
  );
  return row !== null;
}

export async function countUnresolvedSyncConflicts(
  db: SQLiteDatabase
): Promise<number> {
  const row = await db.getFirstAsync<{ total: number }>(
    'SELECT COUNT(*) AS total FROM sync_conflicts WHERE resolved_at IS NULL'
  );
  return row?.total ?? 0;
}

export async function saveSyncConflict(
  db: SQLiteDatabase,
  input: {
    entityTable: string;
    entityId: string;
    localPayload: unknown;
    remotePayload: unknown;
  }
) {
  // No crear filas repetidas por cada reconexión.
  if (await hasUnresolvedSyncConflict(db, input.entityTable, input.entityId)) {
    return;
  }
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO sync_conflicts (
       id, entity_table, entity_id,
       local_payload_json, remote_payload_json,
       detected_at
     ) VALUES (?, ?, ?, ?, ?, ?)`,
    Crypto.randomUUID(),
    input.entityTable,
    input.entityId,
    JSON.stringify(input.localPayload),
    JSON.stringify(input.remotePayload),
    now
  );
}
