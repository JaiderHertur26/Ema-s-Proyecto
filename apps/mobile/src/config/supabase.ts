import { supabasePublicBuild } from './supabase-build';

// Expo inyecta EXPO_PUBLIC_* cuando puede. Las compilaciones locales oficiales
// incluyen además una configuración pública explícita generada antes de Gradle.
// No es una credencial secreta: nunca incluir service_role ni contraseñas.
const envUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const envPublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';
const envSync = process.env.EXPO_PUBLIC_SUPABASE_SYNC_ENABLED?.trim().toLowerCase() ?? '';

const supabaseUrl = (
  /^https:\/\/.+\.supabase\.co\/?$/i.test(envUrl)
    ? envUrl
    : supabasePublicBuild.url
).replace(/\/+$/, '');

const supabasePublishableKey = envPublishableKey.startsWith('sb_publishable_')
  ? envPublishableKey
  : supabasePublicBuild.publishableKey;

const supabaseSyncEnabled = envSync === 'true'
  ? true
  : envSync === 'false'
    ? false
    : supabasePublicBuild.syncEnabled;

export const supabaseConfig = {
  url: supabaseUrl,
  publishableKey: supabasePublishableKey,
  syncEnabled: supabaseSyncEnabled,
  isConfigured:
    /^https:\/\/.+\.supabase\.co$/i.test(supabaseUrl) &&
    supabasePublishableKey.startsWith('sb_publishable_'),
} as const;
