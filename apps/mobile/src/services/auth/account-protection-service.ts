import type { SQLiteDatabase } from 'expo-sqlite';
import { getLocalIdentityProfile } from '@/data/repositories/profile-repository';
import { getSupabaseClient } from './supabase-client';
import {
  assertRecoveryPassword,
  assertSameOwner,
  assertVerifiedEmail,
  normalizeRecoveryEmail,
} from './account-protection-policy';

async function requireCurrentOwner(db: SQLiteDatabase) {
  const client = getSupabaseClient();
  if (!client) throw new Error('La conexión segura todavía no está configurada.');
  const local = await getLocalIdentityProfile(db);
  // getUser verifica la sesión contra Auth; no confiar solo en getSession().
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new Error('No hay una sesión válida. Comprueba tu conexión antes de modificar la cuenta.');
  assertSameOwner(local.remoteUserId, data.user.id);
  return { client, user: data.user };
}

export async function readAccountProtection(db: SQLiteDatabase) {
  const { user } = await requireCurrentOwner(db);
  return {
    anonymous: user.is_anonymous === true,
    email: user.email ?? null,
    confirmed: !!user.email_confirmed_at && user.is_anonymous !== true,
  };
}

/** Paso 1: solicita correo sobre el MISMO uid anónimo. No envía la contraseña. */
export async function requestAccountEmail(db: SQLiteDatabase, value: string) {
  const email = normalizeRecoveryEmail(value);
  const { client, user } = await requireCurrentOwner(db);
  if (!user.is_anonymous) throw new Error('Esta identidad ya está vinculada. No crearemos otra cuenta ni cambiaremos su propietario.');
  const { data, error } = await client.auth.updateUser({ email });
  if (error) throw new Error('No se pudo solicitar la verificación: ' + error.message);
  assertSameOwner(user.id, data.user?.id ?? null);
  return email;
}

/** Paso 2: confirma el código enviado al correo, sin cambiar uid. */
export async function verifyAccountEmail(
  db: SQLiteDatabase,
  rawEmail: string,
  rawCode: string
) {
  const email = normalizeRecoveryEmail(rawEmail);
  const token = rawCode.trim();
  if (!/^\d{6}$/.test(token)) throw new Error('Introduce el código de seis cifras enviado al correo.');
  const { client, user } = await requireCurrentOwner(db);
  const originalId = user.id;
  const { data, error } = await client.auth.verifyOtp({ email, token, type: 'email_change' });
  if (error) throw new Error('No se pudo confirmar el correo: ' + error.message);
  assertSameOwner(originalId, data.user?.id ?? null);
  const { data: verified, error: verifyError } = await client.auth.getUser();
  if (verifyError || !verified.user) throw new Error('No fue posible confirmar el estado de la cuenta.');
  assertVerifiedEmail(verified.user, originalId, email);
  return email;
}

/** Paso 3: solo con correo confirmado se habilita credencial recuperable. */
export async function setAccountRecoveryPassword(db: SQLiteDatabase, password: string) {
  assertRecoveryPassword(password);
  const { client, user } = await requireCurrentOwner(db);
  assertVerifiedEmail(user, user.id);
  const { data, error } = await client.auth.updateUser({ password });
  if (error) throw new Error('No se pudo establecer la contraseña: ' + error.message);
  assertSameOwner(user.id, data.user?.id ?? null);
  return true;
}
