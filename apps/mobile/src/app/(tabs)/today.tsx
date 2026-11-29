import { DailyFormation } from '@/components/emaus/formation';
import type { ComponentProps, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSQLiteContext } from 'expo-sqlite';
import {
  ImageBackground,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { getAccompanimentCopy } from '@/content/accompaniment-copy';
import {
  addEmotionalCheckin,
  getLatestEmotionalCheckin,
} from '@/data/repositories/checkin-repository';
import {
  getActiveJourneySummary,
  type ActiveJourneySummary,
} from '@/data/repositories/journey-repository';
import { brandAssets } from '@/design/brand-assets';
import { loadLovedOnePortrait } from '@/services/media/portrait';
import { colors, fonts, radius, shadows, spacing } from '@/design/tokens';
import {
  calculateDaySinceLoss,
  decideAccompaniment,
} from '@/domain/accompaniment-engine';
import type { Emotion } from '@/domain/types';

type IoniconName = ComponentProps<typeof Ionicons>['name'];
type DayPhase = 'morning' | 'afternoon' | 'night';
type DailySection = 'word' | 'walk' | 'step' | 'pray';

const primaryEmotions: {
  value: Emotion;
  label: string;
  icon: IoniconName;
  tone: string;
}[] = [
  { value: 'sadness', label: 'Triste', icon: 'sad-outline', tone: '#F4C76A' },
  { value: 'yearning', label: 'Lo extraño', icon: 'heart-outline', tone: '#E99A9A' },
  { value: 'anxiety', label: 'Ansioso', icon: 'rainy-outline', tone: '#8FC4E3' },
  { value: 'hope', label: 'Con esperanza', icon: 'sunny-outline', tone: '#E7B25B' },
];

const secondaryEmotions: {
  value: Emotion;
  label: string;
  icon: IoniconName;
}[] = [
  { value: 'guilt', label: 'Culpable', icon: 'chatbubble-ellipses-outline' },
  { value: 'anger', label: 'Con rabia', icon: 'flame-outline' },
  { value: 'loneliness', label: 'Solo', icon: 'moon-outline' },
  { value: 'peace', label: 'En paz', icon: 'leaf-outline' },
  { value: 'unknown', label: 'No sé', icon: 'help-circle-outline' },
];

function getDayPhase(date: Date): DayPhase {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 19) return 'afternoon';
  return 'night';
}

const phaseConfig = {
  morning: {
    greeting: 'Buenos días.',
    asset: brandAssets.todayMorning,
    statusBar: 'dark' as const,
    veil: 'rgba(255,248,232,0.12)',
    heroText: colors.navyDeep,
    heroSubtext: '#244A67',
  },
  afternoon: {
    greeting: 'Buenas tardes.',
    asset: brandAssets.todayAfternoon,
    statusBar: 'dark' as const,
    veil: 'rgba(255,244,219,0.13)',
    heroText: colors.navyDeep,
    heroSubtext: '#244A67',
  },
  night: {
    greeting: 'Buenas noches.',
    asset: brandAssets.todayNight,
    statusBar: 'light' as const,
    veil: 'rgba(6,25,48,0.10)',
    heroText: '#FFF9EE',
    heroSubtext: '#F6E9D1',
  },
};

function journeyCardText(journey: ActiveJourneySummary) {
  const days = calculateDaySinceLoss(journey.deathDate, journey.deathDatePrecision);
  const person = journey.name || 'tu ser querido';

  if (days === null) return 'Seguimos caminando contigo y recordando a ' + person + '.';
  if (days === 0) return 'Hoy ha sido la partida de ' + person + '.';
  if (days === 1) return 'Ha pasado 1 día desde la partida de ' + person + '.';
  return 'Han pasado ' + days + ' días desde la partida de ' + person + '.';
}

type DailyMenuCardProps = {
  section: DailySection;
  icon: IoniconName;
  title: string;
  subtitle: string;
  expanded: boolean;
  onPress: () => void;
  children: ReactNode;
};

function DailyMenuCard({
  section,
  icon,
  title,
  subtitle,
  expanded,
  onPress,
  children,
}: DailyMenuCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.dailyCard,
        expanded && styles.dailyCardExpanded,
        pressed && styles.pressed,
      ]}>
      <View style={[styles.dailyIcon, section === 'walk' && styles.dailyIconGreen]}>
        <Ionicons
          color={section === 'walk' ? colors.hope : colors.navy}
          name={icon}
          size={23}
        />
      </View>

      <View style={styles.dailyCopy}>
        <Text style={styles.dailyTitle}>{title}</Text>
        <Text style={styles.dailySubtitle}>{subtitle}</Text>
        {expanded && <View style={styles.expandedBody}>{children}</View>}
      </View>

      <Ionicons
        color={colors.navy}
        name={expanded ? 'chevron-up' : 'chevron-forward'}
        size={19}
      />
    </Pressable>
  );
}

export default function TodayScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [journey, setJourney] = useState<ActiveJourneySummary | null>(null);
  const [myName, setMyName] = useState<string | null>(null);
  const [portraitUri, setPortraitUri] = useState<string | null>(null);
  const [emotion, setEmotion] = useState<Emotion | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingEmotion, setSavingEmotion] = useState<Emotion | null>(null);
  const [phase, setPhase] = useState<DayPhase>(() => getDayPhase(new Date()));
  const [expandedSection, setExpandedSection] = useState<DailySection | null>(null);
  const [showMoreEmotions, setShowMoreEmotions] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      const result = await getActiveJourneySummary(db);
      if (!active) return;

      if (!result) {
        router.replace('/');
        return;
      }

      setJourney(result);

      const latest = await getLatestEmotionalCheckin(db, result.journeyId, { todayOnly: true });
      if (!active) return;

      setEmotion(latest?.emotion ?? null);
      setLoading(false);
    }

    load().catch(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [db]);

  useEffect(() => {
    let calendarDay = new Date().toDateString();
    const updatePhase = () => {
      const now = new Date();
      setPhase(getDayPhase(now));
      if (now.toDateString() !== calendarDay) {
        calendarDay = now.toDateString();
        if (journey?.journeyId) {
          void getLatestEmotionalCheckin(db, journey.journeyId, { todayOnly: true })
            .then((latest) => setEmotion(latest?.emotion ?? null))
            .catch(() => undefined);
        }
      }
    };
    updatePhase();
    const timer = setInterval(updatePhase, 60_000);
    return () => clearInterval(timer);
  }, [db, journey?.journeyId]);

  useFocusEffect(useCallback(() => {
    let mounted = true;
    void db.getFirstAsync<{display_name:string|null}>(
      'SELECT display_name FROM profiles LIMIT 1'
    ).then((profile) => {
      if (mounted) setMyName(profile?.display_name?.trim().split(' ')[0] || null);
    }).catch(() => undefined);
    if (journey?.lovedOneId) {
      void loadLovedOnePortrait(db, journey.lovedOneId)
        .then((uri) => { if (mounted) setPortraitUri(uri); })
        .catch(() => undefined);
    }
    if (journey?.journeyId) {
      // La emoción de ayer no debe imponerse cuando el usuario vuelve hoy.
      void getLatestEmotionalCheckin(db, journey.journeyId, { todayOnly: true })
        .then((latest) => { if (mounted) setEmotion(latest?.emotion ?? null); })
        .catch(() => undefined);
    }
    return () => { mounted = false; };
  }, [db, journey]));

  const decision = useMemo(() => {
    if (!journey) return null;

    return decideAccompaniment({
      deathDate: journey.deathDate,
      deathDatePrecision: journey.deathDatePrecision,
      relationship: journey.relationship,
      emotion,
    });
  }, [emotion, journey]);

  const copy = useMemo(() => {
    if (!decision || !journey) return null;
    return getAccompanimentCopy(decision, journey.name || 'tu ser querido');
  }, [decision, journey]);

  const secondaryVisible = showMoreEmotions;

  async function handleEmotion(nextEmotion: Emotion) {
    if (!journey || savingEmotion) return;

    setSavingEmotion(nextEmotion);
    try {
      await addEmotionalCheckin(db, journey.journeyId, nextEmotion);
      setEmotion(nextEmotion);
    } finally {
      setSavingEmotion(null);
    }
  }

  if (loading || !journey || !copy) {
    return <View style={styles.loading} />;
  }

  const theme = phaseConfig[phase];
  const userGreeting = myName
    ? theme.greeting.slice(0, -1) + ', ' + myName + '.'
    : theme.greeting;
  const personInitial = journey.name?.charAt(0).toUpperCase() || null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
      <StatusBar style={theme.statusBar} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ImageBackground
          source={theme.asset}
          resizeMode="cover"
          style={[styles.hero, { paddingTop: insets.top + 14 }]}
          imageStyle={styles.heroImage}>
          <View style={[styles.heroShade, { backgroundColor: theme.veil }]} />

          <View style={styles.header}>
            <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85}
              style={[styles.greeting, { color: theme.heroText }]}>{userGreeting}</Text>
            <Text style={[styles.title, { color: theme.heroSubtext }]}>Hoy caminamos contigo.</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir los recuerdos de tu ser querido"
            accessibilityHint="Muestra su retrato y los recuerdos conservados"
            onPress={() => router.navigate('/(tabs)/memories')}
            style={({ pressed }) => [styles.personCard, pressed && styles.pressed]}>
            <View style={styles.avatar}>
              {portraitUri ? (
                <Image source={{ uri: portraitUri }} style={styles.portraitImage} />
              ) : personInitial ? (
                <Text style={styles.avatarText}>{personInitial}</Text>
              ) : (
                <Ionicons color={colors.navy} name="heart-outline" size={27} />
              )}
            </View>

            <Text style={styles.personSentence}>{journeyCardText(journey)}</Text>
            <Ionicons color={colors.navy} name="chevron-forward" size={19} />
          </Pressable>
        </ImageBackground>

        <View style={styles.body}>
          <DailyFormation />
          <View style={styles.heartSection}>
            <Text style={styles.sectionTitle}>¿Cómo está tu corazón hoy?</Text>

            <View style={styles.primaryEmotionRow}>
              {primaryEmotions.map((item) => {
                const selected = emotion === item.value;
                return (
                  <Pressable
                    key={item.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    disabled={savingEmotion !== null}
                    onPress={() => handleEmotion(item.value)}
                    style={styles.primaryEmotion}>
                    <View
                      style={[
                        styles.primaryEmotionIcon,
                        { backgroundColor: item.tone },
                        selected && styles.primaryEmotionIconSelected,
                      ]}>
                      <Ionicons
                        color={selected ? colors.white : colors.navyDeep}
                        name={item.icon}
                        size={27}
                      />
                    </View>
                    <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.primaryEmotionLabel, selected && styles.primaryEmotionLabelSelected]}>
                      {item.value === 'hope' ? 'Con\nesperanza' : item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => setShowMoreEmotions((current) => !current)}
              style={styles.moreEmotionButton}>
              <Text style={styles.moreEmotionText}>
                {secondaryVisible ? 'Ver menos' : 'Otras emociones'}
              </Text>
              <Ionicons
                color={colors.navy}
                name={secondaryVisible ? 'chevron-up' : 'chevron-down'}
                size={16}
              />
            </Pressable>

            {secondaryVisible && (
              <View style={styles.secondaryEmotionWrap}>
                {secondaryEmotions.map((item) => {
                  const selected = emotion === item.value;
                  return (
                    <Pressable
                      key={item.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      disabled={savingEmotion !== null}
                      onPress={() => handleEmotion(item.value)}
                      style={[styles.secondaryChip, selected && styles.secondaryChipSelected]}>
                      <Ionicons
                        color={selected ? colors.white : colors.navy}
                        name={item.icon}
                        size={17}
                      />
                      <Text style={[styles.secondaryChipText, selected && styles.secondaryChipTextSelected]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionEyebrow}>PARA HOY</Text>
            <View style={styles.sectionRule} />
          </View>

          <View style={styles.dailyList}>
            <DailyMenuCard
              section="word"
              icon="book-outline"
              title="Una Palabra"
              subtitle={copy.reference || 'Palabra para este día'}
              expanded={expandedSection === 'word'}
              onPress={() => setExpandedSection((current) => (current === 'word' ? null : 'word'))}>
              <Text style={styles.scripture}>{copy.scripture}</Text>
              <Text style={styles.reference}>{copy.reference}</Text>
            </DailyMenuCard>

            <DailyMenuCard
              section="walk"
              icon="leaf-outline"
              title="Caminemos"
              subtitle="Reflexión del día"
              expanded={expandedSection === 'walk'}
              onPress={() => setExpandedSection((current) => (current === 'walk' ? null : 'walk'))}>
              <Text style={styles.expandedText}>{copy.walking}</Text>
            </DailyMenuCard>

            <DailyMenuCard
              section="step"
              icon="footsteps-outline"
              title="Un pequeño paso"
              subtitle="Algo sencillo para hoy"
              expanded={expandedSection === 'step'}
              onPress={() => setExpandedSection((current) => (current === 'step' ? null : 'step'))}>
              <Text style={styles.expandedText}>{copy.smallStep}</Text>
            </DailyMenuCard>

            <DailyMenuCard
              section="pray"
              icon="heart-outline"
              title="Oremos"
              subtitle="Oración del día"
              expanded={expandedSection === 'pray'}
              onPress={() => setExpandedSection((current) => (current === 'pray' ? null : 'pray'))}>
              <Text style={styles.expandedText}>{copy.prayer}</Text>
            </DailyMenuCard>
          </View>

          <Text style={styles.intro}>{copy.intro}</Text>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/difficult-moment')}
            style={({ pressed }) => [styles.difficultButton, pressed && styles.pressed]}>
            <Ionicons color={colors.white} name="heart-circle-outline" size={21} />
            <Text style={styles.difficultText}>Hoy me está costando mucho</Text>
            <Ionicons color={colors.white} name="chevron-forward" size={17} />
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.cream },
  safeArea: { flex: 1, backgroundColor: colors.cream },
  content: { paddingBottom: spacing.xxl + 8 },
  hero: {
    minHeight: 315,
    paddingHorizontal: 18,
    paddingBottom: 16,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  heroImage: { opacity: 0.99 },
  heroShade: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  header: { paddingTop: 4 },
  greeting: {
    maxWidth: 350,
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.45,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 18,
    lineHeight: 23,
    marginTop: -1,
  },
  personCard: {
    minHeight: 72,
    borderRadius: 20,
    backgroundColor: 'rgba(255,251,243,0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.82)',
    paddingHorizontal: 13,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...shadows.soft,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFF1D2',
    borderWidth: 2,
    borderColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.navyDeep,
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 31,
  },
  portraitImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  personSentence: {
    flex: 1,
    color: colors.navyDeep,
    fontFamily: fonts.bodySemibold,
    fontSize: 13.5,
    lineHeight: 19,
  },
  body: {
    paddingHorizontal: 18,
    paddingTop: 16,
    gap: 14,
    backgroundColor: colors.cream,
  },
  heartSection: { gap: 10 },
  sectionTitle: {
    color: colors.navyDeep,
    fontFamily: fonts.heading,
    fontSize: 25,
    lineHeight: 29,
    letterSpacing: -0.2,
  },
  primaryEmotionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  primaryEmotion: {
    flex: 1,
    alignItems: 'center',
    gap: 7,
  },
  primaryEmotionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.92)',
    ...shadows.card,
  },
  primaryEmotionIconSelected: {
    borderColor: colors.navy,
    transform: [{ scale: 1.04 }],
  },
  primaryEmotionLabel: {
    minHeight: 30,
    color: colors.inkSoft,
    fontFamily: fonts.bodySemibold,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  primaryEmotionLabelSelected: { color: colors.navyDeep },
  moreEmotionButton: {
    alignSelf: 'center',
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.creamSoft,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  moreEmotionText: {
    color: colors.navy,
    fontFamily: fonts.bodySemibold,
    fontSize: 13,
  },
  secondaryEmotionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    justifyContent: 'center',
  },
  secondaryChip: {
    minHeight: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.creamElevated,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  secondaryChipSelected: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  secondaryChipText: {
    color: colors.inkSoft,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
  },
  secondaryChipTextSelected: { color: colors.white },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionEyebrow: {
    color: colors.navy,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.9,
  },
  sectionRule: {
    flex: 1,
    height: 1,
    backgroundColor: colors.goldSoft,
  },
  dailyList: { gap: 8 },
  dailyCard: {
    minHeight: 62,
    borderRadius: 18,
    backgroundColor: colors.creamElevated,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...shadows.card,
  },
  dailyCardExpanded: {
    alignItems: 'flex-start',
    borderColor: colors.goldSoft,
    backgroundColor: '#FFFCF5',
  },
  dailyIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: colors.navySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dailyIconGreen: { backgroundColor: colors.hopeSoft },
  dailyCopy: { flex: 1 },
  dailyTitle: {
    color: colors.navyDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
    lineHeight: 18,
  },
  dailySubtitle: {
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 19,
    marginTop: 1,
  },
  expandedBody: {
    paddingTop: 10,
    marginTop: 9,
    borderTopWidth: 1,
    borderTopColor: colors.lineSoft,
  },
  scripture: {
    color: colors.navyDeep,
    fontFamily: fonts.headingMedium,
    fontSize: 19,
    lineHeight: 25,
  },
  reference: {
    color: colors.goldDeep,
    fontFamily: fonts.bodySemibold,
    fontSize: 12,
    marginTop: 5,
  },
  expandedText: {
    color: colors.ink,
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 21,
  },
  intro: {
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 21,
    paddingHorizontal: 2,
  },
  difficultButton: {
    minHeight: 54,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    backgroundColor: colors.navy,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    ...shadows.soft,
  },
  difficultText: {
    flex: 1,
    color: colors.white,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.995 }],
  },
});
