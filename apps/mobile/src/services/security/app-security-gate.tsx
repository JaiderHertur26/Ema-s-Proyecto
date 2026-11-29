import { type PropsWithChildren, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { brandAssets } from '@/design/brand-assets';
import { colors, fonts, radius, shadows, spacing } from '@/design/tokens';

import { useSecurity } from './security-provider';

/**
 * Esta superficie vive DETRÁS de la verificación nativa del dispositivo.
 * Nunca presenta datos personales, nombre del difunto, retratos o recuerdos.
 * No altera la política de biometría ni la protección de capturas.
 */
export function AppSecurityGate({ children }: PropsWithChildren) {
  const security = useSecurity();
  const [message, setMessage] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const { height } = useWindowDimensions();

  async function handleUnlock() {
    if (unlocking) return;

    setUnlocking(true);
    setMessage(null);
    try {
      const result = await security.unlock();
      if (!result.ok) setMessage(result.message);
    } catch {
      setMessage('No se pudo comprobar tu identidad. Puedes volver a intentarlo.');
    } finally {
      setUnlocking(false);
    }
  }

  if (!security.isReady) {
    return <SafeAreaView style={styles.loading}>{security.initializationFailed && <View style={{ padding: spacing.lg, gap: spacing.md }}><Text accessibilityRole='alert' style={{ color: colors.navyDeep, fontFamily: fonts.body }}>No pudimos verificar la protección de tus datos. Tus recuerdos permanecen cerrados.</Text><Pressable accessibilityRole='button' onPress={security.retryInitialization} style={{ padding: spacing.md, backgroundColor: colors.navy, borderRadius: radius.md }}><Text style={{ color: colors.white, fontFamily: fonts.bodySemibold }}>Volver a intentar</Text></Pressable></View>}</SafeAreaView>;
  }

  if (!security.isLocked) {
    return children;
  }

  return (
    <ImageBackground
      source={brandAssets.welcomeBackground}
      resizeMode="cover"
      style={styles.background}
      accessibilityIgnoresInvertColors>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          <View style={styles.brandRow}>
            <Image
              accessibilityIgnoresInvertColors
              accessible={false}
              source={brandAssets.icon}
              style={styles.brandIcon}
            />
            <View style={styles.brandCopy}>
              <Text style={styles.brandName}>EMAÚS</Text>
              <Text style={styles.brandTagline}>ESPERANZA Y MEMORIA</Text>
            </View>
            <View style={styles.brandShield}>
              <Ionicons color={colors.navyDeep} name="shield-checkmark-outline" size={21} />
            </View>
          </View>

          <View style={[styles.landscapeSpace, { minHeight: Math.max(135, Math.min(280, height * 0.285)) }]}>
            <View style={styles.landscapeCaption}>
              <Ionicons color={colors.goldDeep} name="sunny-outline" size={14} />
              <Text style={styles.landscapeCaptionText}>UN CAMINO QUE CONTINÚA</Text>
            </View>
          </View>

          <View style={styles.panel}>
            <View style={styles.panelMark}>
              <Ionicons color={colors.hope} name="lock-closed-outline" size={16} />
              <Text style={styles.panelEyebrow}>TU ESPACIO PRIVADO</Text>
            </View>
            <Text style={styles.title}>Lo que amas merece un lugar seguro.</Text>
            <View style={styles.goldRule} />
            <Text style={styles.body}>
              Tus recuerdos permanecen protegidos. Confirma tu identidad para continuar tu camino.
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={unlocking ? 'Verificando identidad' : 'Desbloquear EMAÚS'}
              accessibilityHint="Utiliza la huella, el rostro o el método autorizado por tu dispositivo"
              accessibilityState={{ disabled: unlocking, busy: unlocking }}
              disabled={unlocking}
              onPress={handleUnlock}
              style={({ pressed }) => [
                styles.button,
                pressed && !unlocking && styles.pressed,
                unlocking && styles.disabled,
              ]}>
              <View style={styles.buttonIcon}>
                <Ionicons color={colors.navyDeep} name="finger-print-outline" size={23} />
              </View>
              <Text style={styles.buttonText}>
                {unlocking ? 'Verificando identidad…' : 'Desbloquear EMAÚS'}
              </Text>
              <Ionicons color={colors.white} name="arrow-forward" size={20} />
            </Pressable>

            {message ? (
              <View accessibilityLiveRegion="polite" style={styles.messageCard}>
                <Ionicons color={colors.danger} name="alert-circle-outline" size={19} />
                <Text style={styles.message}>{message}</Text>
              </View>
            ) : null}

            <View style={styles.privacy}>
              <Ionicons color={colors.hope} name="shield-checkmark-outline" size={20} />
              <Text style={styles.note}>
                Tu huella, rostro y código son verificados por el teléfono. EMAÚS no los conoce ni los almacena.
              </Text>
            </View>
          </View>

          <Text style={styles.footer}>EMAÚS · CAMINO DE ESPERANZA Y MEMORIA</Text>
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.cream },
  background: { flex: 1, backgroundColor: colors.cream },
  safeArea: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,251,243,0.91)',
    borderColor: 'rgba(255,255,255,0.93)',
    borderWidth: 1,
    ...shadows.card,
  },
  brandIcon: { width: 48, height: 48, borderRadius: 13 },
  brandCopy: { flex: 1 },
  brandName: {
    color: colors.navyDeep,
    fontFamily: fonts.display,
    fontSize: 27,
    lineHeight: 28,
    letterSpacing: 1.5,
  },
  brandTagline: {
    color: colors.goldDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 1.4,
    marginTop: 3,
  },
  brandShield: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3E5CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  landscapeSpace: { justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 12 },
  landscapeCaption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255,250,239,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(230,201,143,0.9)',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
  },
  landscapeCaptionText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    letterSpacing: 1.2,
    color: colors.navyDeep,
  },
  panel: {
    backgroundColor: 'rgba(255,251,243,0.98)',
    borderColor: 'rgba(255,255,255,0.98)',
    borderWidth: 1.5,
    borderRadius: 30,
    paddingHorizontal: 24,
    paddingTop: 27,
    paddingBottom: 22,
    ...shadows.soft,
  },
  panelMark: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 11 },
  panelEyebrow: {
    color: colors.hope,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 1.7,
  },
  title: {
    color: colors.navyDeep,
    fontFamily: fonts.display,
    fontSize: 39,
    lineHeight: 42,
    letterSpacing: -0.65,
  },
  goldRule: { width: 58, height: 3, borderRadius: 2, backgroundColor: colors.gold, marginTop: 12 },
  body: {
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 13,
  },
  button: {
    marginTop: 21,
    minHeight: 60,
    backgroundColor: colors.navyDeep,
    borderRadius: 19,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 9,
    ...shadows.card,
  },
  buttonIcon: {
    width: 39, height: 39, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4E7CD',
  },
  buttonText: { color: colors.white, fontFamily: fonts.bodyBold, fontSize: 14, flexShrink: 1 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.995 }] },
  disabled: { opacity: 0.72 },
  messageCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 9,
    backgroundColor: '#FFF2F0', borderColor: '#E7B5AC',
    borderWidth: 1, borderRadius: radius.md, padding: 12, marginTop: 15,
  },
  message: { color: colors.danger, fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 19, flex: 1 },
  privacy: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderTopColor: colors.line,
    borderTopWidth: 1,
    marginTop: 22,
    paddingTop: 16,
  },
  note: { color: colors.inkSoft, fontFamily: fonts.body, fontSize: 13, lineHeight: 18, flex: 1 },
  footer: {
    textAlign: 'center', marginTop: 18,
    color: colors.navyDeep, opacity: 0.85,
    fontFamily: fonts.bodySemibold, fontSize: 12, letterSpacing: 1.4,
  },
});
