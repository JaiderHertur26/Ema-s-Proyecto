import type { SQLiteDatabase } from 'expo-sqlite';
import { getSupabaseClient } from '@/services/auth/supabase-client';

const KEY = 'emaus_personal_state_v1';
const MAX_VISITS = 240;
const stages = new Set([
  'first_days', 'funeral', 'nine_days', 'first_month',
  'following_months', 'special_dates', 'first_anniversary', 'after_first_year'
]);

export type PersonalPreferences = {
  showTimeSinceLoss: boolean;
  dailyNotifications: boolean;
  specialDateNotifications: boolean;
  dailyHour: number;
  dailyMinute: number;
  showLovedOneName: boolean;
};

export type PersonalVisit = {
  journeyId: string;
  stageId: string;
  firstVisitedAt: string;
  lastVisitedAt: string;
  visitCount: number;
};

export type PersonalState = {
  version: 1;
  preferences: PersonalPreferences;
  preferencesUpdatedAt: string;
  visits: PersonalVisit[];
};

type PreferencesRow = {
  show_time_since_loss: number;
  daily_notifications: number;
  special_date_notifications: number;
  daily_notification_hour: number;
  daily_notification_minute: number;
  notification_show_loved_one_name: number;
  updated_at: string;
};
type StageRow = {
  journey_id: string;
  stage_id: string;
  first_visited_at: string;
  last_visited_at: string;
  visit_count: number;
};

const asDate = (s: unknown) =>
  typeof s === 'string' && Number.isFinite(Date.parse(s))
    ? Date.parse(s) : 0;

const defaults: PersonalPreferences = {
  showTimeSinceLoss: true,
  dailyNotifications: false,
  specialDateNotifications: false,
  dailyHour: 8,
  dailyMinute: 0,
  showLovedOneName: false,
};

function isDefault(prefs: PersonalPreferences) {
  return Object.keys(defaults).every((key) =>
    prefs[key as keyof PersonalPreferences] === defaults[key as keyof PersonalPreferences]
  );
}

function compareVisits(a: PersonalVisit, b: PersonalVisit): PersonalVisit {
  return {
    journeyId: a.journeyId,
    stageId: a.stageId,
    firstVisitedAt: asDate(a.firstVisitedAt) <= asDate(b.firstVisitedAt)
      ? a.firstVisitedAt : b.firstVisitedAt,
    lastVisitedAt: asDate(a.lastVisitedAt) >= asDate(b.lastVisitedAt)
      ? a.lastVisitedAt : b.lastVisitedAt,
    // Evita duplicar visitas cuando dos dispositivos tienen la misma información.
    visitCount: Math.max(a.visitCount, b.visitCount),
  };
}

function mergedVisits(local: PersonalVisit[], remote: PersonalVisit[]) {
  const joined = new Map<string, PersonalVisit>();
  for (const visit of [...remote, ...local]) {
    const key = visit.journeyId + ':' + visit.stageId;
    const previous = joined.get(key);
    joined.set(key, previous ? compareVisits(previous, visit) : visit);
  }
  if (joined.size > MAX_VISITS) {
    throw new Error('Hay demasiados avances personales para sincronizarlos de forma segura.');
  }
  return [...joined.values()].sort((a, b) =>
    (a.journeyId + ':' + a.stageId).localeCompare(b.journeyId + ':' + b.stageId)
  );
}

export function validatePersonalState(input: unknown): PersonalState | null {
  if (input === null || input === undefined) return null;
  if (!input || typeof input !== 'object') throw new Error('Respaldo de avances inválido.');
  const state = input as Partial<PersonalState>;
  if (state.version !== 1 || !state.preferences || !Array.isArray(state.visits) ||
    asDate(state.preferencesUpdatedAt) === 0 || state.visits.length > MAX_VISITS) {
    throw new Error('El respaldo de preferencias tiene un formato incompatible.');
  }
  const p = state.preferences;
  if (
    typeof p.showTimeSinceLoss !== 'boolean' ||
    typeof p.dailyNotifications !== 'boolean' ||
    typeof p.specialDateNotifications !== 'boolean' ||
    typeof p.showLovedOneName !== 'boolean' ||
    !Number.isInteger(p.dailyHour) || p.dailyHour < 0 || p.dailyHour > 23 ||
    !Number.isInteger(p.dailyMinute) || p.dailyMinute < 0 || p.dailyMinute > 59
  ) throw new Error('Las preferencias recuperadas no pasaron la validación.');
  const keys = new Set<string>();
  for (const visit of state.visits) {
    if (!visit || typeof visit.journeyId !== 'string' || visit.journeyId.length > 80 ||
      !stages.has(visit.stageId) || asDate(visit.firstVisitedAt) === 0 ||
      asDate(visit.lastVisitedAt) === 0 || !Number.isSafeInteger(visit.visitCount) ||
      visit.visitCount < 1 || visit.visitCount > 1000000 ||
      asDate(visit.firstVisitedAt) > asDate(visit.lastVisitedAt)) {
      throw new Error('Una etapa del respaldo tiene información inválida.');
    }
    const key = visit.journeyId + ':' + visit.stageId;
    if (keys.has(key)) throw new Error('Se encontraron etapas duplicadas en el respaldo.');
    keys.add(key);
  }
  // JSONB does not preserve key insertion order. Canonicalize validated
  // values before comparing or writing, without changing any preference.
  return {
    version: 1,
    preferences: {
      showTimeSinceLoss: p.showTimeSinceLoss,
      dailyNotifications: p.dailyNotifications,
      specialDateNotifications: p.specialDateNotifications,
      dailyHour: p.dailyHour,
      dailyMinute: p.dailyMinute,
      showLovedOneName: p.showLovedOneName,
    },
    preferencesUpdatedAt: state.preferencesUpdatedAt!,
    visits: state.visits.map(visit => ({
      journeyId: visit.journeyId,
      stageId: visit.stageId,
      firstVisitedAt: visit.firstVisitedAt,
      lastVisitedAt: visit.lastVisitedAt,
      visitCount: visit.visitCount,
    })).sort((a, b) => (a.journeyId + ':' + a.stageId).localeCompare(b.journeyId + ':' + b.stageId)),
  };
}

export async function readLocalPersonalState(
  db: SQLiteDatabase, ownerId: string
): Promise<PersonalState> {
  const pref = await db.getFirstAsync<PreferencesRow>(
    `SELECT show_time_since_loss, daily_notifications, special_date_notifications,
        daily_notification_hour, daily_notification_minute, notification_show_loved_one_name,
        updated_at FROM user_preferences WHERE owner_id = ?`, ownerId
  );
  if (!pref) throw new Error('Las preferencias locales no están disponibles.');
  const rows = await db.getAllAsync<StageRow>(
    `SELECT journey_id, stage_id, first_visited_at, last_visited_at, visit_count
       FROM journey_stage_visits WHERE owner_id = ?
       ORDER BY journey_id, stage_id LIMIT 241`, ownerId
  );
  if (rows.length > MAX_VISITS) {
    throw new Error('No se pudieron incluir todas las visitas en el respaldo.');
  }
  const state: PersonalState = {
    version: 1,
    preferences: {
      showTimeSinceLoss: pref.show_time_since_loss === 1,
      dailyNotifications: pref.daily_notifications === 1,
      specialDateNotifications: pref.special_date_notifications === 1,
      dailyHour: pref.daily_notification_hour,
      dailyMinute: pref.daily_notification_minute,
      showLovedOneName: pref.notification_show_loved_one_name === 1,
    },
    preferencesUpdatedAt: pref.updated_at,
    visits: rows.map((r) => ({
      journeyId: r.journey_id, stageId: r.stage_id,
      firstVisitedAt: r.first_visited_at, lastVisitedAt: r.last_visited_at,
      visitCount: r.visit_count,
    })),
  };
  return validatePersonalState(state)!;
}

export function mergePersonalState(
  local: PersonalState, remote: PersonalState | null,
  untouchedNewInstallation = false
): PersonalState {
  if (!remote) return local;
  // Los valores predeterminados pueden ser una decision reciente del usuario.
  const localIsFresh = untouchedNewInstallation &&
    local.visits.length === 0 && isDefault(local.preferences);
  const lt = asDate(local.preferencesUpdatedAt);
  const rt = asDate(remote.preferencesUpdatedAt);
  if (!localIsFresh && lt === rt &&
    !Object.keys(defaults).every(key => local.preferences[key as keyof PersonalPreferences] === remote.preferences[key as keyof PersonalPreferences])) {
    throw new Error('Hay preferencias simultáneas en conflicto. No se sobrescribieron.');
  }
  const useRemote = localIsFresh || rt > lt;
  return {
    version: 1,
    preferences: useRemote ? remote.preferences : local.preferences,
    preferencesUpdatedAt: useRemote ? remote.preferencesUpdatedAt : local.preferencesUpdatedAt,
    visits: mergedVisits(local.visits, remote.visits),
  };
}

async function applyPersonalState(
  db: SQLiteDatabase, ownerId: string, original: PersonalState, desired: PersonalState
) {
  if (JSON.stringify(original) === JSON.stringify(desired)) return;
  await db.withTransactionAsync(async () => {
    // Nunca restaurar biometric_lock ni protect_screen_capture:
    // son decisiones de seguridad de ESTE dispositivo.
    await db.runAsync(
      `UPDATE user_preferences SET show_time_since_loss = ?,
        daily_notifications = ?, special_date_notifications = ?,
        daily_notification_hour = ?, daily_notification_minute = ?,
        notification_show_loved_one_name = ?, updated_at = ?
        WHERE owner_id = ?`,
      desired.preferences.showTimeSinceLoss ? 1 : 0,
      desired.preferences.dailyNotifications ? 1 : 0,
      desired.preferences.specialDateNotifications ? 1 : 0,
      desired.preferences.dailyHour, desired.preferences.dailyMinute,
      desired.preferences.showLovedOneName ? 1 : 0,
      desired.preferencesUpdatedAt, ownerId
    );
    for (const visit of desired.visits) {
      const journey = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM grief_journeys WHERE id = ? AND owner_id = ?',
        visit.journeyId, ownerId
      );
      if (!journey) throw new Error('Falta una etapa del camino en los registros recuperados.');
      await db.runAsync(
        `INSERT INTO journey_stage_visits (
          id, owner_id, journey_id, stage_id, first_visited_at, last_visited_at, visit_count
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(journey_id, stage_id) DO UPDATE SET
          first_visited_at = excluded.first_visited_at,
          last_visited_at = excluded.last_visited_at,
          visit_count = excluded.visit_count`,
        // El identificador solo necesita ser único en el equipo actual.
        visit.journeyId + ':' + visit.stageId, ownerId, visit.journeyId, visit.stageId,
        visit.firstVisitedAt, visit.lastVisitedAt, visit.visitCount
      );
    }
  });
}

/** Se ejecuta después de reconstruir los caminos y antes de declarar sync exitoso. */
export async function syncPersonalState(
  db: SQLiteDatabase, ownerId: string, remoteUserId: string
) {
  const client = getSupabaseClient();
  if (!client) throw new Error('No existe conexión segura para los avances personales.');
  const { data, error } = await client.auth.getUser();
  if (error || data.user?.id !== remoteUserId) {
    throw new Error('La sesión no corresponde al propietario de los avances.');
  }
  const original = await readLocalPersonalState(db, ownerId);
  const profile = await db.getFirstAsync<{ created_at: string }>(
    'SELECT created_at FROM profiles WHERE id = ?', ownerId
  );
  if (!profile) throw new Error('No existe el perfil propietario del recorrido.');
  // La creacion inicial usa la misma marca de tiempo para perfil y preferencias.
  const untouchedNewInstallation =
    profile.created_at === original.preferencesUpdatedAt;
  const remote = validatePersonalState(data.user.user_metadata?.[KEY]);
  const desired = mergePersonalState(original, remote, untouchedNewInstallation);

  // Guardar antes de aplicar para evitar aparentar avance remoto si el servidor falla.
  if (JSON.stringify(remote) !== JSON.stringify(desired)) {
    const update = await client.auth.updateUser({ data: { [KEY]: desired } });
    if (update.error || update.data.user?.id !== remoteUserId) {
      throw new Error('No se pudo respaldar el avance personal del camino.');
    }
  }
  await applyPersonalState(db, ownerId, original, desired);
  return { visitCount: desired.visits.length, preferencesRestored:
    JSON.stringify(original.preferences) !== JSON.stringify(desired.preferences) };
}
