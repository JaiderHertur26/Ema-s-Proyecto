import { useEffect, useState } from 'react';
import { router, type Href } from 'expo-router';
import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';

import { PrimaryButton } from '@/components/emaus/primary-button';
import { getActiveJourneySummary } from '@/data/repositories/journey-repository';
import { getOnboardingDraft } from '@/data/repositories/onboarding-repository';
import { brandAssets } from '@/design/brand-assets';
import { colors, fonts, radius, shadows, spacing, typeScale } from '@/design/tokens';
import { getOnboardingResumeRoute } from '@/domain/onboarding';

export default function WelcomeScreen() {
  const db = useSQLiteContext();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.all([getActiveJourneySummary(db), getOnboardingDraft(db)])
      .then(([journey, draft]) => {
        if (!active) return;

        if (journey) {
          router.replace('/today');
          return;
        }

        const resumeRoute = getOnboardingResumeRoute(draft?.currentStep ?? 0);
        if (resumeRoute) {
          router.replace(resumeRoute);
          return;
        }

        setReady(true);
      })
      .catch(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, [db]);

  if (!ready) {
    return <View style={styles.loading} />;
  }

  return (
    <ImageBackground
      source={brandAssets.welcomeBackground}
      resizeMode="cover"
      style={styles.background}
      imageStyle={styles.backgroundImage}>
      <View pointerEvents="none" style={styles.warmVeil} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topCopy}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>UN CAMINO DE ESPERANZA</Text>
          </View>
        </View>

        <View style={styles.spacer} />

        <View style={styles.panel}>
          <View style={styles.wordmarkRow}>
            <View style={styles.crossLine} />
            <Text style={styles.cross}>✝</Text>
            <View style={styles.crossLine} />
          </View>

          <Text style={styles.wordmark}>EMAÚS</Text>
          <Text style={styles.tagline}>
            Cuando alguien que amas ha partido, no tienes que recorrer el camino solo.
          </Text>

          <View style={styles.actions}>
            <PrimaryButton label="Comenzar mi camino" onPress={() => router.push('/onboarding')} />
            <Pressable accessibilityRole="button" accessibilityLabel="Ya tengo una cuenta, recuperar mis recuerdos"
              onPress={() => router.push('/restore' as Href)} style={{ paddingVertical: 13, alignItems: 'center' }}>
              <Text style={{ fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.navy, textDecorationLine: 'underline' }}>
                Ya tengo una cuenta · Recuperar mi camino
              </Text>
            </Pressable>
            <Text style={styles.note}>Puedes recorrer EMAÚS a tu propio ritmo.</Text>

            <View style={styles.dots} accessibilityLabel="Inicio del recorrido">
              <View style={[styles.dot, styles.dotActive]} />
              <View style={styles.dot} />
              <View style={styles.dot} />
            </View>
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  background: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  backgroundImage: {
    opacity: 0.98,
  },
  warmVeil: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255,248,234,0.06)',
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  topCopy: {
    alignItems: 'center',
  },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,252,246,0.86)',
    borderWidth: 1,
    borderColor: 'rgba(230,201,140,0.78)',
  },
  pillText: {
    color: colors.navy,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    letterSpacing: 1.25,
  },
  spacer: {
    flex: 1,
  },
  panel: {
    borderRadius: 32,
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 20,
    backgroundColor: 'rgba(255,251,243,0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.82)',
    ...shadows.soft,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginBottom: 4,
  },
  crossLine: {
    width: 42,
    height: 1,
    backgroundColor: colors.goldSoft,
  },
  cross: {
    color: colors.goldDeep,
    fontSize: 24,
    lineHeight: 28,
  },
  wordmark: {
    color: colors.navyDeep,
    fontFamily: fonts.display,
    fontSize: 48,
    lineHeight: 52,
    letterSpacing: 4.2,
    textAlign: 'center',
  },
  tagline: {
    alignSelf: 'center',
    maxWidth: 320,
    marginTop: 6,
    color: colors.navyDeep,
    fontFamily: fonts.heading,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.1,
    textAlign: 'center',
  },
  actions: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  note: {
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: typeScale.bodySmall,
    lineHeight: 20,
    textAlign: 'center',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D9CBB6',
  },
  dotActive: {
    width: 19,
    backgroundColor: colors.navy,
  },
});
