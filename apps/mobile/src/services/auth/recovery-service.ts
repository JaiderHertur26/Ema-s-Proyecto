import type { SQLiteDatabase } from 'expo-sqlite';
import { getLocalIdentityProfile } from '@/data/repositories/profile-repository';
import { countPendingSync } from '@/data/repositories/sync-runtime-repository';
import { getSupabaseClient } from '@/services/auth/supabase-client';
import { ensureMemoryAudioCached } from '@/services/media/cloud-audio-storage';
import { ensureMemoryPhotoCached, MEMORY_MEDIA_BUCKET } from '@/services/media/cloud-photo-storage';
import { parseMediaIntegrityInfo } from '@/services/media/media-sha256';
import { getMemoryById } from '@/data/repositories/memory-repository';
import { syncNow } from '@/services/sync/sync-engine';
import { supportedSyncTables } from '@/services/sync/entity-adapter';
import { normalizeRecoveryEmail } from './account-protection-policy';
import { clearRecoveryCheckpoint, hasValidRecoveryCheckpoint, saveRecoveryCheckpoint } from './recovery-checkpoint';

export type RecoveryProgress = {
  phase: 'preparing' | 'signing_in' | 'records' | 'media' | 'completed';
  processed: number;
  total: number;
  message: string;
};

export type RecoveryReport = {
  records: number;
  cloudRecordsExpected: number;
  localRecordsFound: number;
  unverifiedTables: string[];
  mediaTotal: number;
  mediaRestored: number;
  sha256Verified: number;
  historicalUnverified: number;
  failedMediaIds: string[];
  complete: boolean;
};

/** Todas las entidades locales, también eliminadas; un borrador no se desecha. */
export async function countLocalContent(db: SQLiteDatabase) {
  const tables = [
    ...supportedSyncTables, 'onboarding_draft', 'journey_stage_visits', 'sync_conflicts', 'journal_entries_local'
  ] as const;
  let content = 0;
  for (const table of tables) {
    const row = await db.getFirstAsync<{ total: number }>(
      `SELECT COUNT(*) AS total FROM ${table}`
    );
    content += row?.total ?? 0;
  }
  const profile = await db.getFirstAsync<{ display_name: string | null }>(
    'SELECT display_name FROM profiles LIMIT 1'
  );
  if (profile?.display_name?.trim()) content++;
  return content + await countPendingSync(db);
}

/**
 * El dispositivo nuevo debe estar realmente vacío y su identidad anónima
 * provisional no debe tener recuerdos en la nube. Cualquier duda bloquea.
 * Nunca se usa un perfil real ni se borran registros para "prepararlo".
 */
export async function requireSafeRecoveryDestination(db: SQLiteDatabase, email: string) {
  const client = getSupabaseClient();
  if (!client) throw new Error('La conexión con el respaldo seguro no está disponible.');
  const local = await getLocalIdentityProfile(db);
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    // Ausencia comprobable de sesion no equivale a una caida de red. Un
    // fallo transitorio jamas autoriza reemplazar la identidad local.
    const missingSession = error?.name === 'AuthSessionMissingError' ||
      (!error && !data.user);
    if (!missingSession) {
      throw new Error('No se pudo comprobar la identidad por un fallo de conexion. La recuperacion fue bloqueada.');
    }
    if (!local.remoteUserId) {
      throw new Error('No se pudo verificar una identidad previa en este teléfono.');
    }
    // Sesión perdida: aceptar solo la MISMA identidad local al volver a entrar.
    // Se comprobará el UID del correo verificado ANTES de cualquier sincronización.
    return { localId: local.id, previousId: local.remoteUserId, canRebind: false };
  }
  const current = data.user;
  if (local.remoteUserId !== current.id) {
    const canResume = await hasValidRecoveryCheckpoint(local.remoteUserId ?? '', email);
    if (
      !canResume || current.is_anonymous === true ||
      !current.email_confirmed_at || current.email?.toLowerCase() !== email ||
      await countLocalContent(db) !== 0
    ) {
      throw new Error('Hay una identidad local distinta de la sesión. Se ha bloqueado la recuperación.');
    }
    // Reinicio tras autenticación confirmada, antes de vincular un perfil vacío.
    return { localId: local.id, previousId: local.remoteUserId!, canRebind: true };
  }
  const hasData = await countLocalContent(db);
  if (hasData > 0) {
    // Solo se admite reparar la MISMA cuenta permanente, nunca mezclar datos.
    if (current.is_anonymous === true ||
      !current.email || current.email.toLowerCase() !== email ||
      !current.email_confirmed_at) {
      throw new Error('Este teléfono ya contiene un camino o recuerdos. La recuperación desde otra cuenta solo se permite en una instalación vacía.');
    }
    return { localId: local.id, previousId: current.id, canRebind: false };
  }
  if (current.is_anonymous !== true) {
    if (!current.email || current.email.toLowerCase() !== email || !current.email_confirmed_at) {
      throw new Error('Este dispositivo ya pertenece a otra cuenta. No se cambiará el propietario.');
    }
    return { localId: local.id, previousId: current.id, canRebind: false };
  }
  // La cuenta anónima provisional NO debe dejar datos remotos abandonados.
  for (const table of supportedSyncTables) {
    const { count, error: queryError } = await client.from(table)
      .select('id', { count: 'exact', head: true })
      .eq('user_id', current.id);
    if (queryError || count === null) {
      throw new Error('No fue posible comprobar que el perfil provisional esté vacío. No se cambió de cuenta.');
    }
    if (count > 0) {
      throw new Error('La cuenta anónima de este teléfono ya tiene información en la nube. No se reemplazará.');
    }
  }
  return { localId: local.id, previousId: current.id, canRebind: true };
}

/** Inventario independiente: confirma que ninguna tabla quedó truncada al descargar. */
export async function verifyRestoredRecordCounts(
  db: SQLiteDatabase, localOwnerId: string, remoteUserId: string
) {
  const client = getSupabaseClient();
  if (!client) throw new Error('La conexión segura no está disponible.');
  let cloudRecordsExpected = 0;
  let localRecordsFound = 0;
  const unverifiedTables: string[] = [];
  for (const table of supportedSyncTables) {
    const { count, error } = await client.from(table)
      .select('id', { count: 'exact', head: true })
      .eq('user_id', remoteUserId);
    if (error || count === null) {
      throw new Error('No se pudo comprobar el inventario de la nube. La recuperación sigue pendiente.');
    }
    const local = await db.getFirstAsync<{ total: number }>(
      `SELECT COUNT(*) AS total FROM ${table} WHERE owner_id = ?`, localOwnerId
    );
    const localCount = local?.total ?? 0;
    cloudRecordsExpected += count;
    localRecordsFound += localCount;
    if (count !== localCount) unverifiedTables.push(table);
  }
  return { cloudRecordsExpected, localRecordsFound, unverifiedTables };
}

type MediaRow = { id: string; type: 'photo' | 'audio'; media_object_path: string | null };

export async function restoreOwnCloudMedia(
  db: SQLiteDatabase,
  ownerLocalId: string,
  remoteUserId: string,
  onProgress?: (value: RecoveryProgress) => void
): Promise<Pick<RecoveryReport, 'mediaTotal' | 'mediaRestored' | 'sha256Verified' | 'historicalUnverified' | 'failedMediaIds'>> {
  const client = getSupabaseClient();
  if (!client) throw new Error('La conexión segura no está configurada.');
  const rows = await db.getAllAsync<MediaRow>(
    `SELECT id, type, media_object_path FROM memories
      WHERE owner_id = ? AND deleted_at IS NULL AND type IN ('photo','audio')
      ORDER BY created_at, id`, ownerLocalId
  );
  let mediaRestored = 0;
  let sha256Verified = 0;
  let historicalUnverified = 0;
  const failedMediaIds: string[] = [];
  for (const row of rows) {
    onProgress?.({
      phase: 'media', processed: mediaRestored + failedMediaIds.length,
      total: rows.length, message: 'Comprobando las fotografías y grabaciones…'
    });
    if (!row.media_object_path) {
      failedMediaIds.push(row.id);
      continue;
    }
    try {
      const memory = await getMemoryById(db, row.id);
      if (!memory) throw new Error('El recuerdo no está disponible localmente.');
      const bucket = client.storage.from(MEMORY_MEDIA_BUCKET);
      const { data: info, error } = await bucket.info(row.media_object_path);
      if (error || !info) throw new Error('Falta el archivo remoto.');
      const integrity = parseMediaIntegrityInfo(info);
      const uri = row.type === 'photo'
        ? await ensureMemoryPhotoCached(db, memory, remoteUserId, { verifyFromCloud: true })
        : await ensureMemoryAudioCached(db, memory, remoteUserId, { verifyFromCloud: true });
      if (!uri) throw new Error('No se descargó el archivo.');
      mediaRestored++;
      if (integrity) sha256Verified++;
      else historicalUnverified++;
    } catch {
      failedMediaIds.push(row.id);
    }
  }
  return { mediaTotal: rows.length, mediaRestored, sha256Verified,
    historicalUnverified, failedMediaIds };
}

/**
 * Recuperación idempotente: no borrar la base local ni reiniciar el teléfono.
 * La vinculación entre cuentas solo se permite si todos los datos están vacíos.
 * Si la descarga falla, conserva lo recuperado para reintentar con el mismo UID.
 */
export async function recoverExistingAccount(
  db: SQLiteDatabase, emailInput: string, password: string,
  onProgress?: (value: RecoveryProgress) => void
): Promise<RecoveryReport> {
  const email = normalizeRecoveryEmail(emailInput);
  if (!password) throw new Error('Introduce la contraseña de la cuenta.');
  onProgress?.({ phase:'preparing',processed:0,total:1,message:'Protegiendo los recuerdos de este dispositivo…' });
  const destination = await requireSafeRecoveryDestination(db, email);
  const client = getSupabaseClient();
  if (!client) throw new Error('La conexión segura no está configurada.');

  if (destination.canRebind) {
    await saveRecoveryCheckpoint(destination.previousId, email);
  }
  onProgress?.({ phase:'signing_in',processed:0,total:1,message:'Verificando la cuenta original…' });
  const { data: signIn, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !signIn.user) {
    if (destination.canRebind) await clearRecoveryCheckpoint();
    throw new Error('No se pudo acceder a esa cuenta. Revisa tu correo y contraseña.');
  }
  const { data: confirmed, error: checkError } = await client.auth.getUser();
  if (checkError || !confirmed.user || confirmed.user.id !== signIn.user.id ||
    !confirmed.user.email_confirmed_at || confirmed.user.is_anonymous === true ||
    confirmed.user.email?.toLowerCase() !== email) {
    throw new Error('No se pudo comprobar la titularidad de la cuenta. Recuperación detenida.');
  }
  const newRemoteId = confirmed.user.id;

  if (!destination.canRebind && destination.previousId !== newRemoteId) {
    throw new Error('La cuenta no coincide con el propietario actual. No se modificaron los recuerdos.');
  }
  if (destination.canRebind) {
    // Se conserva el id local; los hijos de profiles no se modifican ni eliminan.
    // Precondición: todas las tablas + outbox + borrador estaban vacías.
    await db.withTransactionAsync(async () => {
      if (await countLocalContent(db) !== 0) {
        throw new Error('Aparecieron datos locales mientras se comprobaba la cuenta. Recuperación bloqueada.');
      }
      const local = await getLocalIdentityProfile(db);
      if (local.id !== destination.localId || local.remoteUserId !== destination.previousId) {
        throw new Error('La identidad cambió durante el acceso. No se combinarán cuentas.');
      }
      await db.runAsync(
        'UPDATE profiles SET remote_user_id = ?, updated_at = ? WHERE id = ? AND remote_user_id = ?',
        newRemoteId, new Date().toISOString(), local.id, destination.previousId
      );
    });
  }
  if (destination.canRebind) await clearRecoveryCheckpoint();
  onProgress?.({ phase:'records',processed:0,total:1,message:'Recuperando los registros y cartas…' });
  const sync = await syncNow(db);
  if (sync.status === 'failed' || sync.status === 'disabled' || sync.status === 'no_session') {
    throw new Error('La recuperación de registros está pendiente: ' + (sync.message ?? sync.status));
  }
  const local = await getLocalIdentityProfile(db);
  if (local.remoteUserId !== newRemoteId) {
    throw new Error('La identidad cambió mientras se restauraban los registros.');
  }
  const counts = await verifyRestoredRecordCounts(db, local.id, newRemoteId);
  const media = await restoreOwnCloudMedia(db, local.id, newRemoteId, onProgress);
  const complete = sync.status === 'success' && sync.conflicts === 0 &&
    counts.unverifiedTables.length === 0 &&
    media.failedMediaIds.length === 0 && media.historicalUnverified === 0;
  const report = { records: sync.pulled, ...counts, ...media, complete };
  onProgress?.({
    phase:'completed',processed:media.mediaTotal,total:media.mediaTotal,
    message: complete ? 'Recuerdos recuperados y verificados.' :
      'Se conservaron los datos, pero aún hay elementos pendientes de comprobar.'
  });
  return report;
}
