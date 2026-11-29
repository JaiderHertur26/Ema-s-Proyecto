import { SectionFormation } from '@/components/emaus/formation';
import type { ComponentProps } from 'react';
import { useCallback, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  getActiveJourneySummary,
  type ActiveJourneySummary,
} from '@/data/repositories/journey-repository';
import { createPhotoMemory } from '@/data/repositories/memory-repository';
import { brandAssets } from '@/design/brand-assets';
import { MAX_PHOTO_BYTES } from '@/services/media/cloud-photo-storage';
import { loadLovedOnePortrait, PORTRAIT_MEMORY_TITLE } from '@/services/media/portrait';
import { persistPhotoLocally } from '@/services/media/photo-storage';
import { useSyncStatus } from '@/services/sync/sync-provider';
import { useSecurity } from '@/services/security/security-provider';
import { colors, fonts, shadows, spacing } from '@/design/tokens';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

type MemorySection = {
  icon: IoniconName;
  title: string;
  subtitle: string;
  onPress?: () => void;
  planned?: boolean;
};

export default function MemoriesScreen() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const security = useSecurity();
  const [journey, setJourney] = useState<ActiveJourneySummary | null>(null);
  const [portraitUri, setPortraitUri] = useState<string | null>(null);
  const [savingPortrait, setSavingPortrait] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    async function refresh() {
      const result = await getActiveJourneySummary(db);
      if (!active) return;
      setJourney(result);
      if (!result) return;
      const uri = await loadLovedOnePortrait(db, result.lovedOneId);
      if (active) setPortraitUri(uri);
    }
    void refresh().catch(() => undefined);
    return () => { active = false; };
  }, [db]));

  async function choosePortrait() {
    if (!journey || savingPortrait) return;
    try {
      const result = await security.runWithPermissionDialog(async () => {

        return ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'], allowsEditing: false, quality: 0.85, selectionLimit: 1,
        });
      });
      if (!result || result.canceled || !result.assets[0]) return;
      const selected = result.assets[0];
      if (selected.fileSize && selected.fileSize > MAX_PHOTO_BYTES) {
        Alert.alert('Fotografía demasiado grande', 'Elige una imagen de menos de 15 MB.');
        return;
      }
      setSavingPortrait(true);
      const uri = await persistPhotoLocally(selected.uri);
      await createPhotoMemory(db, {
        lovedOneId: journey.lovedOneId,
        mediaUri: uri,
        mediaMimeType: selected.mimeType ?? null,
        mediaSizeBytes: selected.fileSize ?? null,
        title: PORTRAIT_MEMORY_TITLE,
      });
      setPortraitUri(uri);
      void sync.syncNow().catch(() => undefined);
    } catch (error) {
      Alert.alert('No se pudo guardar el retrato',
        error instanceof Error ? error.message : 'Intenta seleccionar la fotografía otra vez.');
    } finally {
      setSavingPortrait(false);
    }
  }

  const sections: MemorySection[] = [
    { icon: 'journal-outline', title: 'Diario del corazón', subtitle: 'Un espacio privado para expresar lo que vivo', onPress: () => router.push('/memories/journal' as Href) },
    {
      icon: 'book-outline',
      title: 'Su historia',
      subtitle: 'Su vida, sus huellas',
      onPress: () => router.push({ pathname: '/memories/list', params: { category: 'story' } }),
    },
    {
      icon: 'images-outline',
      title: 'Fotografías',
      subtitle: 'Momentos para conservar',
      onPress: () => router.push('/memories/photos'),
    },
    {
      icon: 'heart-outline',
      title: 'Lo que me enseñó',
      subtitle: 'Su legado en mi vida',
      onPress: () => router.push({ pathname: '/memories/list', params: { category: 'legacy' } }),
    },
    {
      icon: 'star-outline',
      title: 'Momentos que no quiero olvidar',
      subtitle: 'Recuerdos especiales',
      onPress: () =>
        router.push({ pathname: '/memories/list', params: { category: 'special_moment' } }),
    },
    {
      icon: 'create-outline',
      title: 'Hoy quiero escribirle',
      subtitle: 'Una carta desde mi corazón',
      onPress: () => router.push('/memories/write'),
    },
    {
      icon: 'mail-outline',
      title: 'Mis cartas',
      subtitle: 'Volver a lo que he escrito',
      onPress: () => router.push('/memories/letters'),
    },
    {
      icon: 'mic-outline',
      title: 'Audios',
      subtitle: 'Grabar y escuchar recuerdos',
      onPress: () => router.push('/memories/audio' as Href),
    },
    {
      icon: 'calendar-outline',
      title: 'Fechas importantes',
      subtitle: 'Cumpleaños y aniversarios',
      onPress: () => router.push('/memories/dates' as Href),
    },
  ];

  const personInitial = journey?.name?.charAt(0).toUpperCase() || null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <Image source={brandAssets.botanicalCorner} style={styles.botanicalTop} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>RECUERDOS</Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Elegir o cambiar el retrato del ser querido"
            onPress={() => { void choosePortrait(); }}
            disabled={savingPortrait}
            style={styles.avatarRing}>
            <View style={styles.avatar}>
              {portraitUri ? (
                <Image source={{ uri: portraitUri }} style={styles.portraitImage} />
              ) : personInitial ? (
                <Text style={styles.avatarText}>{personInitial}</Text>
              ) : (
                <Ionicons color={colors.navy} name="heart-outline" size={26} />
              )}
            </View>
            <View style={styles.cameraBadge}>
              <Ionicons color={colors.white} name="camera-outline" size={16} />
            </View>
          </Pressable>
          <Text style={styles.portraitHint}>
            {savingPortrait ? 'Guardando retrato…' : 'Toca la imagen para elegir su retrato'}
          </Text>

          <Text style={styles.title}>{journey?.name || 'Tu ser querido'}</Text>
          <Text style={styles.subtitle}>Siempre en nuestra historia.</Text>

          <View style={styles.heroDivider}>
            <View style={styles.heroLine} />
            <Ionicons color={colors.gold} name="heart-outline" size={15} />
            <View style={styles.heroLine} />
          </View>
        </View>

        <View style={styles.list}>
          {sections.map((section) => {
            const rowContent = (
              <>
                <View style={styles.iconWrap}>
                  <Ionicons
                    color={colors.navy}
                    name={section.icon}
                    size={18}
                  />
                </View>

                <View style={styles.copy}>
                  <View style={styles.titleRow}>
                    <Text numberOfLines={2} style={styles.rowTitle}>{section.title}</Text>

                  </View>
                  <Text numberOfLines={1} style={styles.rowSubtitle}>{section.subtitle}</Text>
                </View>

                <Ionicons color={colors.navy} name="chevron-forward" size={17} />
              </>
            );

            if (!section.onPress) {
              return (
                <View key={section.title} style={styles.row}>
                  {rowContent}
                </View>
              );
            }

            return (
              <Pressable
                key={section.title}
                accessibilityRole="button"
                onPress={section.onPress}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                {rowContent}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.memoryPrinciple}>
          <Ionicons color={colors.gold} name="sparkles-outline" size={18} />
          <View style={styles.memoryPrincipleCopy}>
            <Text style={styles.memoryPrincipleTitle}>Recordar sin quedar atrapado.</Text>
            <Text style={styles.memoryPrincipleText}>
              Conservar lo vivido también puede ayudarnos a agradecer e integrar.
            </Text>
          </View>
        </View>

<SectionFormation section="memories" />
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
    paddingHorizontal: 18,
    paddingBottom: spacing.xxl + 10,
  },
  botanicalTop: {
    position: 'absolute',
    top: -120,
    right: -275,
    width: 600,
    height: 600,
    opacity: 0.24,
    transform: [{ rotate: '24deg' }],
  },
  hero: {
    alignItems: 'center',
    paddingTop: 15,
    paddingBottom: 16,
  },
  eyebrow: {
    color: colors.goldDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 1.35,
    marginBottom: 8,
  },
  avatarRing: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255,248,233,0.90)',
    borderWidth: 2,
    borderColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFF4D9',
    borderWidth: 1,
    borderColor: '#F1D79E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.navyDeep,
    fontFamily: fonts.display,
    fontSize: 32,
    lineHeight: 35,
  },
  portraitImage: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  cameraBadge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.navy,
    borderColor: colors.creamElevated,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  portraitHint: {
    marginTop: 6,
    color: colors.inkSoft,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    textAlign: 'center',
  },
  title: {
    color: colors.navyDeep,
    fontFamily: fonts.display,
    fontSize: 31,
    lineHeight: 34,
    letterSpacing: -0.25,
    marginTop: 8,
  },
  subtitle: {
    color: colors.inkSoft,
    fontFamily: fonts.heading,
    fontSize: 14,
    lineHeight: 18,
    marginTop: 1,
  },
  heroDivider: {
    width: 170,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 8,
  },
  heroLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.goldSoft,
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
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...shadows.card,
  },
  rowPlanned: {
    opacity: 0.72,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.navySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapPlanned: {
    backgroundColor: '#F3F0EA',
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowTitle: {
    flexShrink: 1,
    color: colors.navyDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 12.3,
    lineHeight: 15,
  },
  rowSubtitle: {
    color: colors.inkSoft,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 19,
    marginTop: 1,
  },
  plannedTag: {
    color: colors.goldDeep,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.45,
  },
  memoryPrinciple: {
    marginTop: 14,
    borderRadius: 17,
    backgroundColor: '#FFF8E9',
    borderWidth: 1,
    borderColor: colors.goldSoft,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    gap: 8,
  },
  memoryPrincipleCopy: {
    flex: 1,
    gap: 2,
  },
  memoryPrincipleTitle: {
    color: colors.navyDeep,
    fontFamily: fonts.heading,
    fontSize: 16,
    lineHeight: 19,
  },
  memoryPrincipleText: {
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
