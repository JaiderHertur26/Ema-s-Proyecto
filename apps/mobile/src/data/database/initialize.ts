import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { getOrCreateDatabaseKey } from './database-key';
import { migrateDatabase } from './migrate';

export const DATABASE_NAME = 'emaus.db';

export async function initializeDatabase(db: SQLiteDatabase) {
  const key = await getOrCreateDatabaseKey();

  if (key) {
    await db.execAsync(`PRAGMA key = "x'${key}'";`);
  }

  if (key) {
    const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
    if (!cipher?.cipher_version) throw new Error('SQLCipher no disponible: base de datos cerrada.');
  }

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);

  await migrateDatabase(db);
  await ensureLocalProfile(db);
}

async function ensureLocalProfile(db: SQLiteDatabase) {
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM profiles LIMIT 1'
  );

  if (existing) {
    return existing.id;
  }

  const id = Crypto.randomUUID();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO profiles (id, created_at, updated_at) VALUES (?, ?, ?)`,
    id,
    now,
    now
  );

  await db.runAsync(
    `INSERT INTO user_preferences (
       owner_id,
       daily_notifications,
       special_date_notifications,
       updated_at
     ) VALUES (?, 0, 0, ?)`,
    id,
    now
  );

  return id;
}
