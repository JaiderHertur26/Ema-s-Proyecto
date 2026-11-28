import type { ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { ImageBackground, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { brandAssets } from '@/design/brand-assets';
import { colors, fonts, radius, shadows, spacing } from '@/design/tokens';

type EditorialHeroVariant = 'memory' | 'prayer' | 'care' | 'journey' | 'settings';

type EditorialHeroProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: string;
  variant?: EditorialHeroVariant;
  compact?: boolean;
  dense?: boolean;
};

const variantAssets: Record<EditorialHeroVariant, ImageSourcePropType> = {
  memory: brandAssets.todayEditorialBanner,
  prayer: brandAssets.prayEditorialBanner,
  care: brandAssets.difficultEditorialBanner,
  journey: brandAssets.journeyEditorialBanner,
  settings: brandAssets.meEditorialBanner,
};

const variantEyebrow: Record<EditorialHeroVariant, string> = {
  memory: 'MIS RECUERDOS',
  prayer: 'UN MOMENTO DE ORACIÓN',
  care: 'UN MOMENTO A TU RITMO',
  journey: 'MI CAMINO',
  settings: 'MI ESPACIO',
};

/** Cabecera editorial compartida para evitar pantallas planas e inconsistentes.
 * Los paisajes proceden de la identidad visual aprobada. No muestra datos
 * personales fuera del contenido que ya es visible en cada pantalla.
 */
export function EditorialHero({
  title,
  subtitle,
  eyebrow,
  variant = 'memory',
  compact = false,
  dense = false,
}: EditorialHeroProps) {
  return (
    <View style={[styles.wrapper, compact && styles.wrapperCompact]}>
      <ImageBackground
        accessibilityIgnoresInvertColors
        source={variantAssets[variant]}
        imageStyle={styles.sceneImage}
        resizeMode="cover"
        style={[styles.scene, compact && styles.sceneCompact, dense && styles.sceneDense]}>
        <View style={styles.sceneVeil} />
        {!compact && <View style={styles.sceneTop}>
          <View style={styles.brandPill}>
            <Ionicons name="sparkles-outline" size={13} color={colors.navyDeep} />
            <Text style={styles.brandPillText}>EMAÚS</Text>
          </View>
        </View>}
      </ImageBackground>

      <View style={[styles.copyPanel, compact && styles.copyPanelCompact, dense && styles.copyPanelDense]}>
        {!compact && <View style={styles.eyebrowRow}>
          <View style={styles.goldDot} />
          <Text style={styles.eyebrow}>{eyebrow ?? variantEyebrow[variant]}</Text>
        </View>}
        <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, compact && styles.subtitleCompact]}>{subtitle}</Text> : null}
        {!compact && <View style={styles.rule} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginTop: spacing.xs, marginBottom: spacing.sm },
  wrapperCompact: { marginTop: 0, marginBottom: 3 },
  scene: { minHeight: 130, justifyContent: 'flex-start', overflow: 'hidden', borderRadius: radius.lg },
  sceneImage: { borderRadius: radius.lg },
  sceneCompact: { minHeight: 115 },
  sceneDense: { minHeight: 80 },
  sceneVeil: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    backgroundColor: 'rgba(12,42,65,0.08)',
  },
  sceneTop: { flexDirection: 'row', justifyContent: 'flex-end', padding: 11 },
  brandPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 6,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)',
    backgroundColor: 'rgba(255,250,240,0.88)',
  },
  brandPillText: {
    color: colors.navyDeep, fontFamily: fonts.bodyBold, fontSize: 13, letterSpacing: 1.3,
  },
  copyPanel: {
    marginTop: -23,
    marginHorizontal: 10,
    backgroundColor: colors.creamElevated,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 19,
    paddingTop: 17,
    paddingBottom: 16,
    ...shadows.card,
  },
  copyPanelCompact: { marginTop: -15, paddingTop: 9, paddingBottom: 10 },
  copyPanelDense: { paddingTop: 8, paddingBottom: 8, marginTop: -14 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goldDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.gold },
  eyebrow: { color: colors.goldDeep, fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1.1, flexShrink: 1 },
  title: {
    marginTop: 9, color: colors.navyDeep, fontFamily: fonts.display,
    fontSize: 33, lineHeight: 35, letterSpacing: -0.3,
  },
  titleCompact: { fontSize: 30, lineHeight: 33, marginTop: 0 },
  subtitleCompact: { fontSize: 13, lineHeight: 18, marginTop: 4 },
  subtitle: {
    marginTop: 6, color: colors.inkSoft, fontFamily: fonts.body,
    fontSize: 13, lineHeight: 20,
  },
  rule: { width: 45, height: 2, borderRadius: 1, backgroundColor: colors.goldSoft, marginTop: 13 },
});
