import { UsageConsent } from '@/services/metrics/usage-ui';
import { SectionFormation } from '@/components/emaus/formation';
import { useState, type ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { brandAssets } from '@/design/brand-assets';
import { colors, fonts, radius, shadows } from '@/design/tokens';
import { useAuthIdentity } from '@/services/auth/auth-provider';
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

export default function MeScreen() {
  const insets = useSafeAreaInsets();
  const { status, isReady, refreshCloudIdentity } = useAuthIdentity();
  const sync = useSyncStatus();
  const [checking, setChecking] = useState(false);

  async function checkBackup() {
    if (checking || sync.isSyncing) return;
    setChecking(true);
    try {
      const identity = await refreshCloudIdentity();
      if (identity.status === 'anonymous' || identity.status === 'permanent') {
        await sync.syncNow();
      }
    } catch {
      // Keep local data and the unconfirmed backup state.
    } finally {
      setChecking(false);
    }
  }

  const linked = status === 'anonymous' || status === 'permanent';
  const confirmed = !checking && !sync.isSyncing && isReady && linked && sync.isEnabled && !!sync.state.lastSuccessAt &&
    !sync.state.lastError && sync.state.pendingCount === 0 && sync.unresolvedConflicts === 0;
  const needsReview = sync.unresolvedConflicts > 0;
  const title = needsReview ? 'Recuerdos por revisar'
    : (checking || sync.isSyncing) ? 'Guardando tus recuerdos'
    : confirmed ? 'Tus registros est\u00e1n al d\u00eda'
    : !isReady ? 'Comprobando tu respaldo'
    : 'Tus recuerdos est\u00e1n en este dispositivo';
  const detail = needsReview
    ? 'Conservamos ambas versiones. Puedes elegir con calma.'
    : confirmed
      ? 'Tus registros est\u00e1n sincronizados. El diario privado permanece en el tel\u00e9fono. La recuperaci\u00f3n de fotos y audios se comprueba por separado.'
      : (checking || sync.isSyncing)
        ? 'Puedes seguir usando EMA\u00daS mientras tanto.'
        : 'Todav\u00eda no hemos confirmado una copia completa en la nube.';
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

          <View style={styles.syncCard}>
            <View style={styles.syncTop}>
              <Ionicons name={confirmed ? 'cloud-done-outline' : 'shield-checkmark-outline'} size={24} color={confirmed ? colors.hope : colors.navy} />
              <Text style={styles.syncTitle}>Cuidado de tus recuerdos</Text>
            </View>
            <Text style={styles.statusTitle}>{title}</Text>
            <Text style={styles.syncText}>{detail}</Text>
            {needsReview && (
              <Pressable accessibilityRole="button" onPress={() => router.push('/settings/conflicts' as Href)} style={styles.syncButton}>
                <Text style={styles.syncButtonText}>Revisar recuerdos</Text>
              </Pressable>
            )}
            {!confirmed && !needsReview && !checking && !sync.isSyncing && isReady && sync.isEnabled && (
              <Pressable accessibilityRole="button" onPress={() => void checkBackup()} style={styles.syncButton}>
                <Text style={styles.syncButtonText}>Comprobar respaldo</Text>
              </Pressable>
            )}
          </View>
        </View>

<UsageConsent />
<SectionFormation section="me" />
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
