import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { brandAssets } from '@/design/brand-assets';
import { colors, fonts, radius, shadows } from '@/design/tokens';
import { useAuthIdentity } from '@/services/auth/auth-provider';
import type { CloudIdentityStatus } from '@/services/auth/auth-service';
import { useSyncStatus } from '@/services/sync/sync-provider';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

type MeSection =
  | 'profile'
  | 'account'
  | 'recover'
  | 'network'
  | 'parish'
  | 'professional'
  | 'notifications'
  | 'security'
  | 'export'
  | 'help'
  | 'about';

const rows: {
  section: MeSection;
  icon: IoniconName;
  title: string;
  subtitle: string;
}[] = [
  { section: 'profile', icon: 'person-circle-outline', title: 'Mi perfil', subtitle: 'Mis datos y preferencias' },
  { section: 'account', icon: 'key-outline', title: 'Proteger mi cuenta', subtitle: 'Vincular correo y contraseña' },
  { section: 'recover', icon: 'cloud-download-outline', title: 'Recuperar acceso a mi cuenta', subtitle: 'Volver a entrar sin borrar mis recuerdos' },
  { section: 'network', icon: 'people-outline', title: 'Mi red de apoyo', subtitle: 'Personas que me acompañan' },
  { section: 'parish', icon: 'home-outline', title: 'Mi sacerdote o parroquia', subtitle: 'Acompañamiento espiritual' },
  { section: 'professional', icon: 'medkit-outline', title: 'Profesional de confianza', subtitle: 'Apoyo psicológico' },
  { section: 'notifications', icon: 'notifications-outline', title: 'Notificaciones', subtitle: 'Fechas y recordatorios' },
  { section: 'security', icon: 'lock-closed-outline', title: 'Privacidad y seguridad', subtitle: 'Tu información está protegida' },
  { section: 'export', icon: 'download-outline', title: 'Exportar mis recuerdos', subtitle: 'Guardar una copia de tu historia' },
  { section: 'help', icon: 'help-circle-outline', title: 'Ayuda', subtitle: 'Preguntas frecuentes' },
  { section: 'about', icon: 'information-circle-outline', title: 'Acerca de EMAÚS', subtitle: 'Nuestra misión' },
];

const identityCopy: Record<
  CloudIdentityStatus,
  { title: string; text: string; icon: IoniconName }
> = {
  local_only: {
    title: 'Guardado en este dispositivo',
    text: 'Puedes usar EMAÚS sin crear una cuenta. La conexión segura con la nube todavía no está activa.',
    icon: 'phone-portrait-outline',
  },
  anonymous: {
    title: 'Identidad privada preparada',
    text: 'Tus datos pueden sincronizarse con una identidad anónima. Esta identidad no es recuperable por correo: si pierdes la sesión o el dispositivo, la copia en nube podría quedar inaccesible.',
    icon: 'shield-checkmark-outline',
  },
  permanent: {
    title: 'Cuenta vinculada',
    text: 'Puedes proteger esta identidad con correo confirmado y contraseña. La recuperación completa de fotografías y audios se comprueba por separado.',
    icon: 'checkmark-circle-outline',
  },
  recovery_required: {
    title: 'Tus datos locales están protegidos',
    text: 'La sesión de nube no está disponible. EMAÚS no creará otra identidad automáticamente ni tocará tus datos locales.',
    icon: 'shield-outline',
  },
  identity_conflict: {
    title: 'Protección de identidad activada',
    text: 'Se detectó una identidad distinta y EMAÚS no la vinculó automáticamente a este perfil.',
    icon: 'warning-outline',
  },
};

function formatSyncDate(value: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return null;

  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export default function MeScreen() {
  const insets = useSafeAreaInsets();
  const { status, isReady, refreshCloudIdentity } = useAuthIdentity();
  const sync = useSyncStatus();

  const cloud = identityCopy[status];
  const hasCloudIdentity = status === 'anonymous' || status === 'permanent';
  const lastSuccess = formatSyncDate(sync.state.lastSuccessAt);
  const backupConfirmed = sync.isEnabled && hasCloudIdentity && !!lastSuccess && !sync.state.lastError && sync.state.pendingCount === 0 && sync.unresolvedConflicts === 0;

  const syncTitle = !sync.isEnabled
    ? 'Respaldo a\u00fan no activado'
    : !isReady
      ? 'Comprobando conexi\u00f3n'
      : !hasCloudIdentity
        ? 'Respaldo sin conexi\u00f3n'
        : sync.isSyncing
          ? 'Sincronizando...'
          : sync.unresolvedConflicts > 0
            ? 'Recuerdos por revisar'
            : sync.state.lastError
              ? 'Sincronizaci\u00f3n pendiente'
              : sync.state.pendingCount > 0
                ? 'Cambios pendientes de respaldar'
                : lastSuccess
                  ? 'Registros sincronizados'
                  : 'Preparando respaldo seguro';

  const syncText = !sync.isEnabled
    ? 'Tus datos siguen solamente en este dispositivo hasta que el respaldo seguro esté disponible.'
    : !hasCloudIdentity
      ? 'Los cambios siguen guardados en este dispositivo. No se ha confirmado una copia en la nube. Comprueba la conexión y conserva una copia mediante la exportación de recuerdos.'
      : sync.unresolvedConflicts > 0
      ? 'Hay ' + sync.unresolvedConflicts + ' diferencia(s) entre este teléfono y la nube. Se conservaron ambas versiones. El respaldo no puede considerarse completo hasta revisarlas.'
      : sync.state.lastError
        ? 'Tus datos locales siguen seguros. EMAÚS volverá a intentarlo sin borrar nada.'
      : sync.state.pendingCount > 0
        ? 'Hay ' + sync.state.pendingCount + ' cambio(s) locales pendientes. ' +
          (lastSuccess ? 'Último respaldo confirmado: ' + lastSuccess + '.' : 'Todavía no se ha confirmado un respaldo completo.')
        : lastSuccess
          ? 'Última sincronización de registros: ' + lastSuccess + '. No hay cambios pendientes. La recuperación de fotografías y audios aún requiere una verificación independiente.'
          : 'Preparando la primera sincronización segura.';

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
      <StatusBar style="dark" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ImageBackground
          source={brandAssets.meHero}
          resizeMode="cover"
          style={[styles.hero, { paddingTop: insets.top + 12 }]}
          imageStyle={styles.heroImage}>
          <View style={styles.heroVeil} />
          <Text style={styles.title}>Para mí</Text>
          <Text style={styles.subtitle}>También tú necesitas cuidado.</Text>
        </ImageBackground>

        <View style={styles.body}>
          <View style={styles.list}>
            {rows.filter((item) => item.section !== 'recover' || status === 'recovery_required').map((item) => (
              <Pressable
                key={item.section}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                onPress={() => {
                  if (item.section === 'recover') router.push('/restore' as Href);
                  else if (item.section === 'account') router.push('/settings/account' as Href);
                  else if (item.section === 'security') router.push('/settings/security');
                  else if (item.section === 'notifications') router.push('/settings/notifications');
                  else if (item.section === 'help') router.push('/guidance' as Href);
                  else router.push({ pathname: '/settings/personal', params: { section: item.section } } as unknown as Href);
                }}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <View style={styles.rowIcon}>
                  <Ionicons color={colors.navy} name={item.icon} size={19} />
                </View>
                <View style={styles.copy}>
                  <Text numberOfLines={2} style={styles.rowTitle}>{item.title}</Text>
                  <Text numberOfLines={2} style={styles.rowSubtitle}>{item.subtitle}</Text>
                </View>
                <Ionicons color={colors.navy} name="chevron-forward" size={17} />
              </Pressable>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Estado de tus datos</Text>

          <View style={styles.identityCard}>
            <View style={styles.statusIcon}>
              <Ionicons color={colors.navy} name={isReady ? cloud.icon : 'hourglass-outline'} size={20} />
            </View>

            <View style={styles.statusCopy}>
              <Text style={styles.statusEyebrow}>CUENTA Y RESPALDO</Text>
              <Text style={styles.statusTitle}>
                {isReady ? cloud.title : 'Preparando tu privacidad…'}
              </Text>
              <Text style={styles.statusText}>
                {isReady
                  ? status === 'local_only'
                    ? 'Tus datos siguen en este dispositivo. No se pudo establecer una identidad segura en la nube. Puedes volver a comprobar la conexión sin borrar tus recuerdos.'
                    : cloud.text
                  : 'Tus datos locales siguen disponibles mientras verificamos la identidad segura.'}
              </Text>

              {(status === 'local_only' || status === 'recovery_required') && isReady && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => refreshCloudIdentity()}
                  style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}>
                  <Text style={styles.textButtonText}>Volver a comprobar</Text>
                </Pressable>
              )}
            </View>
          </View>

          <View style={styles.syncCard}>
            <View style={styles.syncTop}>
              <View style={[styles.syncBadge, !backupConfirmed && styles.syncBadgePending]}>
                <Ionicons color={backupConfirmed ? colors.hope : colors.navy} name={backupConfirmed ? 'cloud-done-outline' : 'cloud-offline-outline'} size={16} />
                <Text style={[styles.syncBadgeText, !backupConfirmed && styles.syncBadgeTextPending]}>
                  {sync.unresolvedConflicts > 0
                    ? sync.unresolvedConflicts + ' diferencia(s)'
                    : sync.state.pendingCount > 0
                      ? sync.state.pendingCount + ' pendiente(s)'
                      : !backupConfirmed
                        ? 'Sin respaldo confirmado'
                        : 'Sin pendientes'}
                </Text>
              </View>
              <Text style={styles.syncEyebrow}>SINCRONIZACIÓN DE DATOS</Text>
            </View>

            <Text style={styles.syncTitle}>{syncTitle}</Text>
            <Text style={styles.syncText}>{syncText}</Text>

            {sync.unresolvedConflicts > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Revisar diferencias entre recuerdos de este teléfono y la nube"
                onPress={() => router.push('/settings/conflicts' as Href)}
                style={({ pressed }) => [styles.syncButton, pressed && styles.pressed]}>
                <Ionicons color={colors.white} name="git-compare-outline" size={17} />
                <Text style={styles.syncButtonText}>Comparar y elegir versión</Text>
              </Pressable>
            )}

            {sync.isEnabled && (status === 'anonymous' || status === 'permanent') && (
              <Pressable
                accessibilityRole="button"
                disabled={sync.isSyncing}
                onPress={() => sync.syncNow()}
                style={({ pressed }) => [
                  styles.syncButton,
                  pressed && styles.pressed,
                  sync.isSyncing && styles.syncButtonDisabled,
                ]}>
                <Ionicons color={colors.white} name="sync-outline" size={16} />
                <Text style={styles.syncButtonText}>
                  {sync.isSyncing ? 'Sincronizando…' : 'Sincronizar ahora'}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  content: {
    paddingBottom: 28,
  },
  hero: {
    minHeight: 238,
    paddingHorizontal: 22,
    paddingBottom: 16,
    justifyContent: 'flex-start',
    overflow: 'hidden',
  },
  heroImage: {
    opacity: 0.98,
  },
  heroVeil: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255,248,232,0.20)',
  },
  title: {
    color: colors.navyDeep,
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.2,
  },
  subtitle: {
    color: colors.navyDeep,
    fontFamily: fonts.bodyMedium,
    fontSize: 13.5,
    lineHeight: 20,
    maxWidth: 135,
    marginTop: 2,
  },
  body: {
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  list: {
    gap: 6,
  },
  row: {
    minHeight: 76,
    paddingVertical: 10,
    borderRadius: 15,
    backgroundColor: colors.creamElevated,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    ...shadows.card,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.navySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    color: colors.navyDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    lineHeight: 19,
  },
  rowSubtitle: {
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 19,
    marginTop: 1,
  },
  sectionTitle: {
    color: colors.navyDeep,
    fontFamily: fonts.heading,
    fontSize: 18,
    lineHeight: 22,
    marginTop: 15,
    marginBottom: 9,
  },
  identityCard: {
    borderRadius: 17,
    backgroundColor: '#FFF8E9',
    borderWidth: 1,
    borderColor: colors.goldSoft,
    padding: 12,
    flexDirection: 'row',
    gap: 10,
  },
  statusIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.creamElevated,
    borderWidth: 1,
    borderColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusCopy: {
    flex: 1,
    gap: 3,
  },
  statusEyebrow: {
    color: colors.goldDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.65,
  },
  statusTitle: {
    color: colors.navyDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
  },
  statusText: {
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  textButton: { minHeight: 44,
    alignSelf: 'flex-start',
    marginTop: 2,
    paddingVertical: 3,
  },
  textButtonText: {
    color: colors.navy,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  syncCard: {
    marginTop: 10,
    borderRadius: 17,
    backgroundColor: '#F2F6EF',
    borderWidth: 1,
    borderColor: '#CAD9C4',
    padding: 12,
    gap: 7,
  },
  syncTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: 8,
  },
  syncBadge: {
    maxWidth: '100%',
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E8F0E4',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  syncBadgePending: {
    backgroundColor: colors.creamElevated,
  },
  syncBadgeTextPending: {
    color: colors.navy,
  },
  syncBadgeText: {
    flexShrink: 1,
    color: colors.hope,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  syncEyebrow: {
    flexShrink: 1,
    maxWidth: '100%',
    color: colors.navy,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.55,
  },
  syncTitle: {
    color: colors.navyDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
  },
  syncText: {
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  syncButton: {
    alignSelf: 'flex-start',
    minHeight: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.navy,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  syncButtonDisabled: {
    opacity: 0.55,
  },
  syncButtonText: {
    color: colors.white,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.87,
    transform: [{ scale: 0.995 }],
  },
});
