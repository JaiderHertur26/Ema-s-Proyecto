import { SectionFormation } from '@/components/emaus/formation';
import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { brandAssets } from '@/design/brand-assets';
import { colors, fonts, shadows } from '@/design/tokens';
import { difficultMomentOptions, type DifficultMomentType } from '@/domain/difficult-moment';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const iconByType: Record<DifficultMomentType, IoniconName> = {
  crying: 'water-outline',
  anxiety: 'rainy-outline',
  guilt: 'heart-dislike-outline',
  anger: 'flame-outline',
  loneliness: 'person-outline',
  insomnia: 'moon-outline',
  fear: 'alert-circle-outline',
  reminder: 'images-outline',
  need_god: 'heart-outline',
  need_talk: 'chatbubbles-outline',
  unknown: 'help-circle-outline',
  unsafe: 'shield-outline',
};

export default function DifficultMomentScreen() {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
      <StatusBar style="light" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ImageBackground
          source={brandAssets.difficultHero}
          resizeMode="cover"
          style={[styles.hero, { paddingTop: insets.top + 8 }]}
          imageStyle={styles.heroImage}>
          <View style={styles.heroVeil} />

          <View style={styles.topRow}>
            <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
              <Ionicons color={colors.white} name="chevron-back" size={21} />
            </Pressable>
            <Text style={styles.topTitle}>ESTOY AQUÍ CONTIGO</Text>
            <View style={styles.backPlaceholder} />
          </View>

          <View style={styles.heroCopy}>
            <Text style={styles.title}>Hoy me está costando mucho</Text>
            <Text style={styles.subtitle}>No tienes que explicarlo todo. Estoy aquí contigo.</Text>
          </View>
        </ImageBackground>

        <View style={styles.body}>
          <Text style={styles.question}>¿Qué está pasando en este momento?</Text>
          <Text style={styles.helper}>Elige la opción que más se acerque a lo que estás sintiendo.</Text>

          <View style={styles.list}>
            {difficultMomentOptions.map((option) => (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: option.requiresIntensity
                      ? '/difficult-moment/intensity'
                      : '/difficult-moment/support',
                    params: { type: option.value },
                  })
                }
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <View style={styles.iconWrap}>
                  <Ionicons color={colors.navy} name={iconByType[option.value]} size={17} />
                </View>
                <Text numberOfLines={1} style={styles.label}>{option.label}</Text>
                <Ionicons color={colors.navy} name="chevron-forward" size={16} />
              </Pressable>
            ))}
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/difficult-moment/safety')}
            style={({ pressed }) => [styles.safety, pressed && styles.pressed]}>
            <View style={styles.safetyIcon}>
              <Ionicons color={colors.white} name="shield-checkmark-outline" size={19} />
            </View>
            <View style={styles.safetyCopy}>
              <Text style={styles.safetyTitle}>No me siento seguro conmigo mismo</Text>
              <Text style={styles.safetyText}>
                Si temes hacerte daño o no puedes mantenerte seguro, entra aquí.
              </Text>
            </View>
            <Ionicons color={colors.danger} name="chevron-forward" size={17} />
          </Pressable>

          <View style={styles.noteCard}>
            <Ionicons color={colors.gold} name="heart-outline" size={18} />
            <Text style={styles.note}>
              EMAÚS acompaña, pero no reemplaza a una persona de confianza, un profesional o un servicio de emergencia.
            </Text>
          </View>
        </View>

<SectionFormation section="support" />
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
    paddingBottom: 38,
  },
  hero: {
    minHeight: 255,
    paddingHorizontal: 18,
    paddingBottom: 16,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  heroImage: {
    opacity: 0.99,
  },
  heroVeil: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(34,31,42,0.28)',
  },
  topRow: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 18,
    backgroundColor: 'rgba(10,47,79,0.56)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPlaceholder: {
    width: 44,
    height: 44,
  },
  topTitle: {
    color: colors.white,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    letterSpacing: 1.05,
  },
  heroCopy: {
    alignItems: 'center',
    gap: 2,
    paddingBottom: 2,
  },
  title: {
    maxWidth: 330,
    color: colors.white,
    fontFamily: fonts.display,
    fontSize: 32,
    lineHeight: 34,
    letterSpacing: -0.25,
    textAlign: 'center',
  },
  subtitle: {
    maxWidth: 320,
    color: '#FFF8EB',
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 19,
    textAlign: 'center',
  },
  body: {
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  question: {
    color: colors.navyDeep,
    fontFamily: fonts.heading,
    fontSize: 21,
    lineHeight: 25,
  },
  helper: {
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
    marginBottom: 10,
  },
  list: {
    gap: 6,
  },
  row: {
    minHeight: 64,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.creamElevated,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    ...shadows.card,
  },
  iconWrap: {
    width: 33,
    height: 33,
    borderRadius: 11,
    backgroundColor: colors.navySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flex: 1,
    color: colors.navyDeep,
    fontFamily: fonts.bodySemibold,
    fontSize: 13,
    lineHeight: 18,
  },
  safety: {
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#E7B0B0',
    backgroundColor: '#FFF2F2',
    paddingHorizontal: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 12,
  },
  safetyIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyCopy: {
    flex: 1,
    gap: 2,
  },
  safetyTitle: {
    color: colors.danger,
    fontFamily: fonts.bodyBold,
    fontSize: 14,
  },
  safetyText: {
    color: '#7D4E4E',
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  noteCard: {
    marginTop: 9,
    borderRadius: 16,
    backgroundColor: '#FFF8E9',
    borderWidth: 1,
    borderColor: colors.goldSoft,
    paddingHorizontal: 11,
    paddingVertical: 9,
    flexDirection: 'row',
    gap: 8,
  },
  note: {
    flex: 1,
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  pressed: {
    opacity: 0.87,
    transform: [{ scale: 0.995 }],
  },
});
