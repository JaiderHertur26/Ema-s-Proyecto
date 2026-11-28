import type { SQLiteDatabase } from 'expo-sqlite';

import { migrations, type Migration } from './migrations';

type UserVersionRow = {
  user_version: number;
};

// Algunas instalaciones antiguas ya tenían estas columnas desde la versión 1.
// La migración 7 debe aceptar ambos esquemas sin eliminar datos ni repetir ALTER.
const softDeleteTables = ['support_contacts', 'masses', 'special_dates'] as const;

async function applyMigration(db: SQLiteDatabase, migration: Migration) {
  if (migration.version !== 7) {
    await db.execAsync(migration.sql);
    return;
  }

  for (const table of softDeleteTables) {
    const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
    if (columns.length === 0) {
      throw new Error(`La tabla ${table} no existe durante la migración 7.`);
    }
    if (!columns.some((column) => column.name === 'deleted_at')) {
      await db.execAsync(`ALTER TABLE ${table} ADD COLUMN deleted_at TEXT;`);
    }
  }
}

export async function migrateDatabase(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<UserVersionRow>('PRAGMA user_version');
  let currentVersion = row?.user_version ?? 0;

  for (const migration of migrations) {
    if (migration.version <= currentVersion) {
      continue;
    }

    // SQLCipher keys are connection-scoped. withExclusiveTransactionAsync()
    // opens a second SQLite connection, which would not have PRAGMA key applied.
    // During provider initialization no app queries can race this migration, so
    // the regular transaction keeps every migration on the already-keyed connection.
    await db.withTransactionAsync(async () => {
      await applyMigration(db, migration);
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    });

    currentVersion = migration.version;
  }
}
