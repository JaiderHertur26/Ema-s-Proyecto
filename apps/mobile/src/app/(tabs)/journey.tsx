import { FormationEntry } from '@/components/emaus/formation';
import type { ComponentProps } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSQLiteContext } from 'expo-sqlite';
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  getActiveJourneySummary,
  type ActiveJourneySummary,
} from '@/data/repositories/journey-repository';
import {
  listJourneyStageVisits,
  type JourneyStageVisit,
} from '@/data/repositories/journey-stage-repository';
import { brandAssets } from '@/design/brand-assets';
import { colors, fonts, radius, shadows, spacing } from '@/design/tokens';
import { calculateDaySinceLoss } from '@/domain/accompaniment-engine';
import {
  getCurrentJourneyStage,
  getStageStatus,
  journeyStages,
} from '@/domain/journey-path';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const stageIcons: IoniconName[] = [
  'heart-outline',
  'rose-outline',
  'sparkles-outline',
  'calendar-outline',
  'leaf-outline',
  'sunny-outline',
  'star-outline',
  'trail-sign-outline',
];

function formatCurrentMoment(journey: ActiveJourneySummary) {
  const day = calculateDaySinceLoss(journey.deathDate, journey.deathDatePrecision);

  if (day === null) {
    return 'Puedes recorrer cada etapa a tu propio ritmo.';
  }

  if (day === 0) return 'Hoy ocurrió su partida.';
  if (day === 1) return 'Ha pasado 1 día desde su partida.';
  if (day < 30) return 'Han pasado ' + day + ' días desde su partida.';

  if (day < 365) {
    const months = Math.max(1, Math.floor(day / 30));
    return 'Han pasado aproximadamente ' + months + ' ' + (months === 1 ? 'mes' : 'meses') + '.';
  }

  const years = Math.floor(day / 365);
  return 'Ha pasado aproximadamente ' + years + ' ' + (years === 1 ? 'año' : 'años') + '.';
}

export default function JourneyScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [journey, setJourney] = useState<ActiveJourneySummary | null>(null);
  const [visits, setVisits] = useState<JourneyStageVisit[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function load() {
        const currentJourney = await getActiveJourneySummary(db);
        if (!active) return;

        setJourney(currentJourney);

        if (!currentJourney) {
          setVisits([]);
          return;
        }

        const result = await listJourneyStageVisits(db, currentJourney.journeyId);
        if (!active) return;
        setVisits(result);
      }

      void load();

      return () => {
        active = false;
      };
    }, [db])
  );

  const currentStageId = useMemo(() => {
    if (!journey) return null;

    return getCurrentJourneyStage({
      deathDate: journey.deathDate,
      precision: journey.deathDatePrecision,
    });
  }, [journey]);

  return (
    <ImageBackground source={brandAssets.journeyHero} resizeMode="cover" style={styles.background}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.backgroundVeil} />

      <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
          showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Text style={styles.eyebrow}>MI CAMINO</Text>
            <Text style={styles.title}>Mi Camino</Text>
            <Text style={styles.subtitle}>No estás solo. Cada etapa tiene su propio sentido.</Text>

            {journey && (
              <View style={styles.momentPill}>
                <Ionicons color={colors.goldDeep} name="trail-sign-outline" size={17} />
                <Text style={styles.momentText}>{formatCurrentMoment(journey)}</Text>
              </View>
            )}
          </View>

          <View style={styles.path}>
            {journeyStages.map((stage, index) => {
              const status = getStageStatus(stage.id, currentStageId);
              const isCurrent = status === 'current';
              const hasVisited = visits.some((visit) => visit.stageId === stage.id);
              const icon = stageIcons[index % stageIcons.length];

              return (
                <View key={stage.id} style={styles.milestone}>
                  <View style={styles.markerColumn}>
                    <View style={[styles.marker, isCurrent && styles.markerActive]}>
                      <View style={[styles.markerInner, isCurrent && styles.markerInnerActive]} />
                    </View>
                    {index < journeyStages.length - 1 && (
                      <View style={[styles.line, isCurrent && styles.lineActive]} />
                    )}
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={stage.title}
                    onPress={() =>
                      router.push({
                        pathname: '/journey/stage',
                        params: { stage: stage.id },
                      })
                    }
                    style={({ pressed }) => [
                      styles.milestoneCard,
                      isCurrent && styles.milestoneCardActive,
                      pressed && styles.pressed,
                    ]}>
                    <View style={[styles.stageIcon, isCurrent && styles.stageIconActive]}>
                      <Ionicons
                        color={isCurrent ? colors.white : colors.navy}
                        name={icon}
                        size={18}
                      />
                    </View>

                    <View style={styles.milestoneCopy}>
                      <Text style={styles.milestoneTitle}>{stage.title}</Text>
                      <Text numberOfLines={2} style={styles.milestoneSubtitle}>
                        {stage.subtitle}
                      </Text>
                      {isCurrent && <Text style={styles.currentTag}>ESTÁS AQUÍ AHORA</Text>}
                      {!isCurrent && hasVisited && (
                        <Text style={styles.visitedTag}>PUEDES VOLVER CUANDO QUIERAS</Text>
                      )}
                      {!isCurrent && !stage.timeBased && !hasVisited && (
                        <Text style={styles.availableTag}>DISPONIBLE SIEMPRE</Text>
                      )}
                    </View>

                    <Ionicons color={colors.navy} name="chevron-forward" size={17} />
                  </Pressable>
                </View>
              );
            })}
          </View>

          <View style={styles.principleCard}>
            <Ionicons color={colors.hope} name="leaf-outline" size={19} />
            <View style={styles.principleCopy}>
              <Text style={styles.principleTitle}>No existe un porcentaje de duelo.</Text>
              <Text style={styles.principleText}>
                El tiempo orienta, pero no mide cuánto has avanzado.
              </Text>
            </View>
          </View>

<FormationEntry />
</ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  backgroundVeil: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255,246,225,0.28)',
  },
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: spacing.xxl + 12,
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  eyebrow: {
    color: colors.goldDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 1.4,
  },
  title: {
    color: colors.navyDeep,
    fontFamily: fonts.display,
    fontSize: 35,
    lineHeight: 38,
    letterSpacing: -0.35,
    marginTop: 1,
  },
  subtitle: {
    maxWidth: 330,
    color: colors.navyDeep,
    fontFamily: fonts.heading,
    fontSize: 15.5,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 1,
  },
  momentPill: {
    maxWidth: 340,
    minHeight: 34,
    marginTop: 9,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: 'rgba(255,251,243,0.90)',
    borderWidth: 1,
    borderColor: 'rgba(231,201,143,0.86)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    ...shadows.card,
  },
  momentText: {
    flexShrink: 1,
    color: colors.navyDeep,
    fontFamily: fonts.bodySemibold,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  path: {
    gap: 0,
    marginTop: 2,
  },
  milestone: {
    minHeight: 100,
    flexDirection: 'row',
  },
  markerColumn: {
    width: 25,
    alignItems: 'center',
  },
  marker: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.goldSoft,
    backgroundColor: '#FFF9EC',
    marginTop: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerActive: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderColor: colors.goldDeep,
    backgroundColor: '#FFF0C7',
    marginTop: 20,
  },
  markerInner: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D8C398',
  },
  markerInnerActive: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.goldDeep,
  },
  line: {
    width: 2,
    flex: 1,
    backgroundColor: 'rgba(201,147,61,0.55)',
  },
  lineActive: {
    backgroundColor: colors.goldDeep,
  },
  milestoneCard: {
    flex: 1,
    minHeight: 92,
    marginLeft: 6,
    marginBottom: 7,
    borderRadius: 16,
    backgroundColor: 'rgba(255,251,243,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(230,218,200,0.92)',
    paddingHorizontal: 11,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    ...shadows.card,
  },
  milestoneCardActive: {
    borderColor: colors.goldDeep,
    backgroundColor: 'rgba(255,247,229,0.96)',
  },
  stageIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: 'rgba(234,242,247,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageIconActive: {
    backgroundColor: colors.navy,
  },
  milestoneCopy: {
    flex: 1,
    justifyContent: 'center',
  },
  milestoneTitle: {
    color: colors.navyDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
    lineHeight: 16,
  },
  milestoneSubtitle: {
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 19,
    marginTop: 1,
  },
  currentTag: {
    color: colors.goldDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.45,
    marginTop: 3,
  },
  visitedTag: {
    color: colors.hope,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.35,
    marginTop: 3,
  },
  availableTag: {
    color: colors.inkSoft,
    fontFamily: fonts.bodySemibold,
    fontSize: 12,
    letterSpacing: 0.3,
    marginTop: 3,
  },
  principleCard: {
    marginTop: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(242,246,239,0.94)',
    borderWidth: 1,
    borderColor: '#CAD9C4',
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    gap: 10,
  },
  principleCopy: {
    flex: 1,
    gap: 2,
  },
  principleTitle: {
    color: colors.navyDeep,
    fontFamily: fonts.heading,
    fontSize: 16,
    lineHeight: 19,
  },
  principleText: {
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
