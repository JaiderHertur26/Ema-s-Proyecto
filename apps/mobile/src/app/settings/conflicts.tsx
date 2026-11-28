import { EditorialHero } from '@/components/emaus/editorial-hero';
import { useCallback, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts, radius } from '@/design/tokens';
import { useSyncStatus } from '@/services/sync/sync-provider';
import {
  canResolveDifference,
  listPendingDifferences,
  resolvePendingDifference,
  type ConflictChoice,
  type PendingDifference,
} from '@/services/sync/resolve-conflicts';

const names: Record<string, string> = {
  loved_ones: 'Persona recordada',
  emotional_checkins: 'Cómo te has sentido',
  memories: 'Recuerdo',
  letters: 'Carta',
  prayer_logs: 'Oración',
  support_contacts: 'Persona de apoyo',
  masses: 'Eucaristía',
  special_dates: 'Fecha especial',
  grief_journeys: 'Tu camino',
};
const fields: Record<string, string[]> = {
  loved_ones: ['name', 'relationship', 'birth_date', 'death_date', 'notes'],
  emotional_checkins: ['emotion', 'intensity', 'note'],
  memories: ['type', 'title', 'content', 'memory_date'],
  letters: ['body', 'prayer_body'],
  prayer_logs: ['prayer_type', 'note', 'offered_at'],
  support_contacts: ['name', 'relationship', 'phone', 'notes'],
  masses: ['mass_date', 'parish', 'intention', 'note'],
  special_dates: ['type', 'date', 'label'],
  grief_journeys: ['started_at', 'last_checkin_at'],
};

function preview(conflict: PendingDifference, side: 'device' | 'cloud'): string {
  const data = side === 'device' ? conflict.localPayload : conflict.remotePayload;
  if (data.deleted_at) return 'Esta versión se había eliminado.';
  const parts = (fields[conflict.entityTable] ?? [])
    .map(key => typeof data[key] === 'string' ? (data[key] as string).trim() : '')
    .filter(Boolean);
  return parts.join(' · ') || 'Sin descripción adicional';
}

export default function ConflictsScreen() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const refreshSyncState = sync.refreshState;
  const [items, setItems] = useState<PendingDifference[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setItems(await listPendingDifferences(db));
      await refreshSyncState();
    } catch {
      Alert.alert('No se pudo revisar', 'Tus recuerdos siguen guardados. Inténtalo nuevamente.');
    } finally {
      setLoading(false);
    }
  }, [db, refreshSyncState]);

  useFocusEffect(useCallback(() => {
    void refresh();
  }, [refresh]));

  function confirmChoice(item: PendingDifference, choice: ConflictChoice) {
    const destination = choice === 'device' ? 'este teléfono' : 'la nube';
    Alert.alert(
      '¿Conservar la versión de ' + destination + '?',
      'Ambas versiones se conservarán en el historial de revisión. ' +
      'La otra versión dejará de mostrarse como la actual. Esta decisión no puede deshacerse automáticamente.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Confirmar decisión', onPress: () => { void applyChoice(item, choice); } },
      ]
    );
  }

  async function applyChoice(item: PendingDifference, choice: ConflictChoice) {
    if (busyId || sync.isSyncing) return;
    setBusyId(item.id);
    try {
      await resolvePendingDifference(db, item.id, choice);
      await refresh();
      Alert.alert('Diferencia revisada', 'La versión elegida queda como actual. Conservamos el registro de ambas copias.');
    } catch (error) {
      Alert.alert('No se realizó ningún cambio',
        error instanceof Error ? error.message : 'No fue posible comparar las versiones de forma segura.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.page}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={23} color={colors.navy} />
          <Text style={styles.backText}>Para mí</Text>
        </Pressable>
        <EditorialHero compact variant="settings" title="Recuerdos por revisar" subtitle="Compara las versiones que se hayan guardado desde distintos dispositivos antes de elegir." />
        <Text style={styles.info}>No se toma ninguna decisión sin tu confirmación.</Text>
        {loading ? <Text style={styles.description}>Revisando diferencias…</Text> : null}
        {!loading && items.length === 0 ? (
          <View style={styles.card}>
            <Ionicons name="checkmark-circle-outline" color={colors.hope} size={34} />
            <Text style={styles.heading}>No hay diferencias pendientes</Text>
            <Text style={styles.description}>Tus recuerdos no necesitan revisión en este dispositivo.</Text>
          </View>
        ) : null}
        {items.map(item => {
          const canChoose = canResolveDifference(
            item.entityTable, item.localPayload, item.remotePayload);
          const disabled = busyId !== null || sync.isSyncing || !canChoose;
          return (
            <View key={item.id} style={styles.card}>
              <Text style={styles.heading}>{names[item.entityTable] ?? 'Registro'}</Text>
              <Text style={styles.meta}>Dos versiones del mismo registro</Text>
              <View style={styles.version}>
                <Text style={styles.versionTitle}>En este teléfono</Text>
                <Text selectable style={styles.value}>{preview(item, 'device')}</Text>
              </View>
              <View style={styles.version}>
                <Text style={styles.versionTitle}>En la nube</Text>
                <Text selectable style={styles.value}>{preview(item, 'cloud')}</Text>
              </View>
              {canChoose ? (
                <View style={styles.actions}>
                  <Pressable accessibilityRole="button" disabled={disabled}
                    onPress={() => confirmChoice(item, 'device')}
                    style={[styles.action, disabled && styles.disabled]}>
                    <Text style={styles.actionText}>Conservar este teléfono</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" disabled={disabled}
                    onPress={() => confirmChoice(item, 'cloud')}
                    style={[styles.action, styles.secondary, disabled && styles.disabled]}>
                    <Text style={styles.secondaryText}>Usar la copia de la nube</Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={styles.info}>
                  Este registro incluye archivos o información vinculada que requiere
                  una revisión especial. Ambas versiones permanecerán protegidas;
                  EMAÚS no las sustituirá automáticamente.
                </Text>
              )}
            </View>
          );
        })}
        <Pressable accessibilityRole="button" onPress={() => {void refresh();}}
          disabled={busyId !== null} style={styles.refresh}>
          <Ionicons name="refresh" size={17} color={colors.navy} />
          <Text style={styles.refreshText}>Volver a comprobar</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  page: { padding: 20, paddingBottom: 70, gap: 14 },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  backText: { fontFamily: fonts.bodySemibold, color: colors.navy, fontSize: 14 },
  title: { fontFamily: fonts.display, fontSize: 36, lineHeight: 42, color: colors.navyDeep },
  description: { fontFamily: fonts.body, color: colors.ink, fontSize: 14, lineHeight: 22 },
  info: { fontFamily: fonts.bodyMedium, color: colors.goldDeep, fontSize: 13, lineHeight: 20 },
  card: { backgroundColor: colors.creamElevated, padding: 18, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.line, gap: 11 },
  heading: { fontFamily: fonts.bodyBold, color: colors.navyDeep, fontSize: 16 },
  meta: { fontFamily: fonts.body, color: colors.inkSoft, fontSize: 12 },
  version: { backgroundColor: colors.creamSoft, borderRadius: radius.md, padding: 12, gap: 6 },
  versionTitle: { fontFamily: fonts.bodyBold, color: colors.navy, fontSize: 13 },
  value: { fontFamily: fonts.body, color: colors.ink, fontSize: 13, lineHeight: 20 },
  actions: { gap: 8, marginTop: 4 },
  action: { backgroundColor: colors.navy, borderRadius: radius.md, padding: 13,
    minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontFamily: fonts.bodySemibold, color: colors.white, fontSize: 13 },
  secondary: { backgroundColor: colors.navySoft, borderColor: colors.navy,
    borderWidth: 1 },
  secondaryText: { fontFamily: fonts.bodySemibold, color: colors.navy, fontSize: 13 },
  disabled: { opacity: 0.5 },
  refresh: { flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center',
    padding: 15, minHeight: 50 },
  refreshText: { fontFamily: fonts.bodySemibold, color: colors.navy, fontSize: 14 },
});
