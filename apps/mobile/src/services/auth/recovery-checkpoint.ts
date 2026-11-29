import * as SecureStore from 'expo-secure-store';

const RECOVERY_PREFLIGHT_KEY = 'emaus_recovery_preflight_v1';
const VALID_FOR_MS = 60 * 60 * 1000;

type RecoveryCheckpoint = {
  oldUserId: string;
  email: string;
  preparedAt: number;
};

/** Sin contraseñas ni tokens: solo prueba local de la prevalidación vacía. */
export async function saveRecoveryCheckpoint(oldUserId: string, email: string) {
  const value: RecoveryCheckpoint = {
    oldUserId,
    email,
    preparedAt: Date.now(),
  };
  await SecureStore.setItemAsync(RECOVERY_PREFLIGHT_KEY, JSON.stringify(value));
}

export async function hasValidRecoveryCheckpoint(oldUserId: string, email: string) {
  try {
    const raw = await SecureStore.getItemAsync(RECOVERY_PREFLIGHT_KEY);
    if (!raw) return false;
    const value = JSON.parse(raw) as Partial<RecoveryCheckpoint>;
    return value.oldUserId === oldUserId &&
      value.email === email &&
      typeof value.preparedAt === 'number' &&
      value.preparedAt <= Date.now() &&
      Date.now() - value.preparedAt < VALID_FOR_MS;
  } catch {
    return false;
  }
}

export async function clearRecoveryCheckpoint() {
  await SecureStore.deleteItemAsync(RECOVERY_PREFLIGHT_KEY);
}
