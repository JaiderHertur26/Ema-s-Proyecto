import { FormationEntry } from '@/components/emaus/formation';
import type { ComponentProps } from 'react';
import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSQLiteContext } from 'expo-sqlite';
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  getActiveJourneySummary,
  type ActiveJourneySummary,
} from '@/data/repositories/journey-repository';
import { brandAssets } from '@/design/brand-assets';
import { colors, fonts, shadows, spacing } from '@/design/tokens';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const available: {
  mode: 'daily' | 'psalm' | 'simple';
  icon: IoniconName;
  title: string;
  subtitle: string;
}[] = [
  { mode: 'daily', icon: 'book-outline', title: 'Oración del día', subtitle: 'Para el momento que estás viviendo' },
  { mode: 'psalm', icon: 'musical-notes-outline', title: 'Un salmo', subtitle: 'Palabras de fe y consuelo' },
  { mode: 'simple', icon: 'chatbubble-ellipses-outline', title: 'Cuando no sé qué decir', subtitle: 'Una oración muy breve' },
];

type PrayerFeature = 'rosary' | 'mass' | 'novena' | 'deceased' | 'dates';

const extraOptions: {
  id: PrayerFeature;
  icon: IoniconName;
  title: string;
  subtitle: string;
}[] = [
  { id: 'rosary', icon: 'flower-outline', title: 'Santo Rosario', subtitle: 'Misterios y ofrecimiento' },
  { id: 'mass', icon: 'home-outline', title: 'Santa Misa', subtitle: 'Registrar una intención y fecha' },
  { id: 'novena', icon: 'sparkles-outline', title: 'Novenario', subtitle: 'Nueve días de oración' },
  { id: 'deceased', icon: 'moon-outline', title: 'Por los difuntos', subtitle: 'Oraciones tradicionales' },
  { id: 'dates', icon: 'calendar-outline', title: 'Fechas especiales', subtitle: 'Cumpleaños y aniversarios' },
];

function openPrayerFeature(id: PrayerFeature) {
  if (id === 'rosary') router.push('/prayer/rosary' as Href);
  else if (id === 'mass') router.push('/prayer/mass' as Href);
  else if (id === 'novena') router.push('/prayer/novena' as Href);
  else if (id === 'deceased') router.push({ pathname: '/prayer/now', params: { mode: 'deceased' } });
  else router.push('/memories/dates' as Href);
}

export default function PrayScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [journey, setJourney] = useState<ActiveJourneySummary | null>(null);

  useEffect(() => {
    void getActiveJourneySummary(db).then(setJourney);
  }, [db]);

  const prayerTitle = journey?.name ? 'Orar por ' + journey.name : 'Orar por tu ser querido';

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
      <StatusBar style="dark" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ImageBackground
          source={brandAssets.todayMorning}
          resizeMode="cover"
          style={[styles.hero, { paddingTop: insets.top + 12 }]}
          imageStyle={styles.heroImage}>
          <View style={styles.heroVeil} />

          <View style={styles.heroCopy}>
            <Text style={styles.eyebrow}>ORAR</Text>
            <Text numberOfLines={2} style={styles.title}>{prayerTitle}</Text>
            <Text style={styles.subtitle}>La oración nos une más allá del tiempo y la distancia.</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/prayer/now', params: { mode: 'daily' } })}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
            <View style={styles.primaryIcon}>
              <Ionicons color={colors.white} name="heart-outline" size={20} />
            </View>
            <View style={styles.primaryCopy}>
              <Text style={styles.primaryTitle}>Quiero rezar ahora</Text>
              <Text style={styles.primarySubtitle}>Un momento sencillo ante Dios</Text>
            </View>
            <Ionicons color={colors.white} name="arrow-forward" size={18} />
          </Pressable>
        </ImageBackground>

        <View style={styles.body}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionLine} />
            <Text style={styles.sectionLabel}>PARA HOY</Text>
            <View style={styles.sectionLine} />
          </View>

          <View style={styles.list}>
            {available.map((item) => (
              <Pressable
                key={item.mode}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/prayer/now', params: { mode: item.mode } })}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <View style={styles.rowIcon}>
                  <Ionicons color={colors.navy} name={item.icon} size={19} />
                </View>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text numberOfLines={2} style={styles.rowSubtitle}>{item.subtitle}</Text>
                </View>
                <Ionicons color={colors.navy} name="chevron-forward" size={17} />
              </Pressable>
            ))}
          </View>

          <Text style={styles.sectionTitle}>También puedes encontrar</Text>

          <View style={styles.list}>
            {extraOptions.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                onPress={() => openPrayerFeature(item.id)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <View style={[styles.rowIcon, styles.rowIconGold]}>
                  <Ionicons color={colors.goldDeep} name={item.icon} size={19} />
                </View>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text numberOfLines={2} style={styles.rowSubtitle}>{item.subtitle}</Text>
                </View>
                <Ionicons name="chevron-forward" color={colors.navy} size={17} />
              </Pressable>
            ))}
          </View>

          <View style={styles.noteCard}>
            <Ionicons color={colors.gold} name="sparkles-outline" size={18} />
            <Text style={styles.note}>
              En EMAÚS la oración no se mide en puntos ni rachas. Aquí rezar es permanecer junto a Dios.
            </Text>
          </View>
        </View>

<FormationEntry />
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
    paddingBottom: spacing.xxl + 10,
  },
  hero: {
    minHeight: 280,
    paddingHorizontal: 18,
    paddingBottom: 15,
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
    backgroundColor: 'rgba(255,248,232,0.18)',
  },
  heroCopy: {
    maxWidth: 270,
    gap: 3,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 15,
    backgroundColor: 'rgba(255,251,241,0.83)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
  },
  eyebrow: {
    color: colors.goldDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 1.3,
  },
  title: {
    color: colors.navyDeep,
    fontFamily: fonts.display,
    fontSize: 31,
    lineHeight: 33,
    letterSpacing: -0.35,
  },
  subtitle: {
    maxWidth: 300,
    color: colors.navyDeep,
    fontFamily: fonts.heading,
    fontSize: 14.5,
    lineHeight: 18,
  },
  primary: {
    minHeight: 76,
    borderRadius: 20,
    backgroundColor: colors.navy,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...shadows.soft,
  },
  primaryIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCopy: {
    flex: 1,
  },
  primaryTitle: {
    color: colors.white,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
  },
  primarySubtitle: {
    color: '#DCE8F1',
    fontFamily: fonts.body,
    fontSize: 14,
    marginTop: 1,
  },
  body: {
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  sectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.goldSoft,
  },
  sectionLabel: {
    color: colors.navy,
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    letterSpacing: 1,
  },
  sectionTitle: {
    color: colors.navyDeep,
    fontFamily: fonts.heading,
    fontSize: 18,
    lineHeight: 22,
    marginTop: 15,
    marginBottom: 9,
  },
  list: {
    gap: 7,
  },
  row: {
    minHeight: 82,
    borderRadius: 16,
    backgroundColor: colors.creamElevated,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...shadows.card,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.navySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconGold: {
    backgroundColor: '#FFF5DE',
  },
  rowCopy: {
    flex: 1,
  },
  rowTitle: {
    color: colors.navyDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
    lineHeight: 16,
  },
  rowSubtitle: {
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 19,
    marginTop: 1,
  },
  noteCard: {
    marginTop: 15,
    borderRadius: 17,
    backgroundColor: '#FFF8E9',
    borderWidth: 1,
    borderColor: colors.goldSoft,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
    opacity: 0.88,
    transform: [{ scale: 0.995 }],
  },
});
