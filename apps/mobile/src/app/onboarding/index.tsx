import type { ComponentProps } from 'react';
import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { setOnboardingRelationship } from '@/data/repositories/onboarding-repository';
import { brandAssets } from '@/design/brand-assets';
import { colors, fonts, radius, shadows, spacing, typeScale } from '@/design/tokens';
import { relationshipOptions } from '@/domain/relationship-options';
import type { Relationship } from '@/domain/types';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const relationshipIconNames: Record<Relationship, IoniconName> = {
  mother: 'heart-outline',
  father: 'person-outline',
  spouse: 'diamond-outline',
  child: 'happy-outline',
  sibling: 'people-outline',
  grandparent: 'rose-outline',
  family: 'home-outline',
  friend: 'people-circle-outline',
  other: 'ellipsis-horizontal',
};

export default function RelationshipScreen() {
  const db = useSQLiteContext();
  const [saving, setSaving] = useState<Relationship | null>(null);

  async function handleSelect(relationship: Relationship) {
    if (saving) return;

    setSaving(relationship);
    try {
      await setOnboardingRelationship(db, relationship);
      router.push('/onboarding/name');
    } finally {
      setSaving(null);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Image source={brandAssets.botanicalCorner} style={styles.botanical} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
            <Ionicons color={colors.navy} name="chevron-back" size={25} />
          </Pressable>

          <View style={styles.progress}>
            <View style={[styles.progressDot, styles.progressDotActive]} />
            {Array.from({ length: 6 }).map((_, index) => (
              <View key={index} style={styles.progressDot} />
            ))}
          </View>

          <View style={styles.backButtonPlaceholder} />
        </View>

        <View style={styles.headingBlock}>
          <Text style={styles.eyebrow}>TU CAMINO COMIENZA AQUÍ</Text>
          <Text style={styles.title}>¿A quién estás extrañando?</Text>
          <Text style={styles.subtitle}>
            Selecciona la opción que mejor describa tu relación. Puedes cambiarla más adelante.
          </Text>
        </View>

        <View style={styles.options}>
          {relationshipOptions.map((option) => {
            const active = saving === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                disabled={saving !== null}
                onPress={() => handleSelect(option.value)}
                style={({ pressed }) => [
                  styles.option,
                  pressed && styles.optionPressed,
                  active && styles.optionSaving,
                ]}>
                <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
                  <Ionicons
                    color={active ? colors.white : colors.gold}
                    name={relationshipIconNames[option.value]}
                    size={21}
                  />
                </View>

                <Text style={styles.optionLabel}>{option.label}</Text>
                <Ionicons color={colors.navy} name="chevron-forward" size={20} />
              </Pressable>
            );
          })}
        </View>

        <View style={styles.privacyCard}>
          <Ionicons color={colors.hope} name="lock-closed-outline" size={18} />
          <Text style={styles.privacy}>No tienes que responder nada que no quieras compartir.</Text>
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
  botanical: {
    position: 'absolute',
    right: -220,
    bottom: -165,
    width: 560,
    height: 560,
    opacity: 0.42,
    transform: [{ rotate: '-4deg' }],
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  topRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 21,
    backgroundColor: 'rgba(255,252,246,0.78)',
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonPlaceholder: {
    width: 42,
    height: 42,
  },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  progressDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#DCCFBF',
  },
  progressDotActive: {
    width: 20,
    backgroundColor: colors.navy,
  },
  headingBlock: {
    alignItems: 'center',
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  eyebrow: {
    color: colors.goldDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 1.2,
  },
  title: {
    maxWidth: 330,
    color: colors.navyDeep,
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 37,
    letterSpacing: -0.35,
    textAlign: 'center',
  },
  subtitle: {
    maxWidth: 315,
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  options: {
    gap: 10,
  },
  option: {
    minHeight: 58,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: 'rgba(255,251,243,0.97)',
    flexDirection: 'row',
    alignItems: 'center',
    ...shadows.card,
  },
  optionPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.995 }],
  },
  optionSaving: {
    borderColor: colors.gold,
    backgroundColor: '#FFF8E9',
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFF4DC',
    borderWidth: 1,
    borderColor: '#F0D7A4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: colors.gold,
  },
  optionLabel: {
    flex: 1,
    marginLeft: 12,
    color: colors.ink,
    fontFamily: fonts.bodySemibold,
    fontSize: 13.5,
  },
  privacyCard: {
    marginTop: spacing.lg,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,252,246,0.78)',
  },
  privacy: {
    maxWidth: 290,
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: typeScale.caption,
    lineHeight: 17,
    textAlign: 'center',
  },
});
