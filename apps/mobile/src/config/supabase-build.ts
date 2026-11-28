/**
 * Marcadores públicos para compilaciones sin inyección Expo de EXPO_PUBLIC_*.
 * El compilador local oficial genera una copia CON valores publicados dentro
 * del staging nativo. El repositorio conserva únicamente esta plantilla.
 * Nunca incluir aquí llaves secretas o service_role.
 */
export const supabasePublicBuild = {
  url: '',
  publishableKey: '',
  syncEnabled: false,
} as const;
