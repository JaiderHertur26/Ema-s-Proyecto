import { SectionFormation } from '@/components/emaus/formation';
import { EditorialHero } from '@/components/emaus/editorial-hero';
import { useCallback, useEffect, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { PrimaryButton } from '@/components/emaus/primary-button';
import { getActiveJourneySummary } from '@/data/repositories/journey-repository';
import { enqueueSync } from '@/data/repositories/sync-repository';
import { useSyncStatus } from '@/services/sync/sync-provider';
import { colors, fonts, radius } from '@/design/tokens';

type MassRecord = { id: string; mass_date: string; parish: string | null; intention: string | null; note: string | null };
const validDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T12:00:00');
  return !Number.isNaN(parsed.getTime()) && parsed.getFullYear() === Number(value.slice(0,4)) &&
    parsed.getMonth() + 1 === Number(value.slice(5,7)) && parsed.getDate() === Number(value.slice(8,10));
};
const today = () => {
  const d = new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
};

export default function MassScreen() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const [date, setDate] = useState(today);
  const [parish, setParish] = useState('');
  const [intention, setIntention] = useState('');
  const [note, setNote] = useState('');
  const [entries, setEntries] = useState<MassRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [lovedOneId, setLovedOneId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const journey = await getActiveJourneySummary(db);
    setLovedOneId(journey?.lovedOneId ?? null);
    const owner = await db.getFirstAsync<{id:string}>('SELECT id FROM profiles LIMIT 1');
    if (!owner) return;
    const rows = await db.getAllAsync<MassRecord>(
      'SELECT id, mass_date, parish, intention, note FROM masses WHERE owner_id = ? AND deleted_at IS NULL ORDER BY mass_date DESC LIMIT 40',
      owner.id
    );
    setEntries(rows);
  }, [db]);

  useEffect(() => {const timer=setTimeout(()=>{void refresh();},0);return ()=>clearTimeout(timer);}, [refresh]);

  async function save() {
    if (saving) return;
    if (!validDate(date.trim())) {
      Alert.alert('Fecha no válida', 'Escribe la fecha real en formato AAAA-MM-DD.'); return;
    }
    if (!intention.trim()) {
      Alert.alert('Falta la intención', 'Escribe por quién o por qué ofreces la Misa.'); return;
    }
    const owner = await db.getFirstAsync<{id:string}>('SELECT id FROM profiles LIMIT 1');
    if (!owner) { Alert.alert('No se encontró el perfil local.'); return; }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const id = Crypto.randomUUID();
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          'INSERT INTO masses (id, owner_id, loved_one_id, mass_date, parish, intention, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          id, owner.id, lovedOneId, date.trim(), parish.trim() || null,
          intention.trim(), note.trim() || null, now, now
        );
        await enqueueSync(db,owner.id,'masses',id,'insert',{id});
      });
      void sync.syncNow().catch(() => undefined);
      setIntention(''); setNote('');
      await refresh();
      Alert.alert('Intención guardada', 'La fecha y la intención quedaron registradas en tu dispositivo. Este registro personal no solicita una Misa a ninguna parroquia.');
    } catch {
      Alert.alert('No se pudo guardar', 'Inténtalo otra vez. Tus datos anteriores siguen intactos.');
    } finally {setSaving(false);}
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={23} color={colors.navy} />
          <Text style={styles.backLabel}>Orar</Text>
        </Pressable>
        <EditorialHero compact dense variant="prayer" title="Santa Misa" />
        <Text style={styles.disclaimer}>Anota una intención personal. No es una reserva parroquial.</Text>
        <View style={styles.card}>
          <Text style={styles.label}>Fecha · AAAA-MM-DD</Text>
          <TextInput value={date} onChangeText={setDate} placeholder="2026-10-07" keyboardType="numbers-and-punctuation" maxLength={10} style={styles.input} accessibilityLabel="Fecha de la Misa" />
          <Text style={styles.label}>Parroquia o lugar</Text>
          <TextInput value={parish} onChangeText={setParish} placeholder="Nombre de la parroquia (opcional)" style={styles.input} accessibilityLabel="Parroquia" />
          <Text style={styles.label}>Intención</Text>
          <TextInput value={intention} onChangeText={setIntention} placeholder="Por el eterno descanso de…" multiline style={[styles.input,styles.multi]} accessibilityLabel="Intención de Misa" />
          <Text style={styles.label}>Observaciones</Text>
          <TextInput value={note} onChangeText={setNote} placeholder="Opcional" multiline style={[styles.input,styles.multi]} accessibilityLabel="Observaciones" />
          <PrimaryButton label={saving ? 'Guardando…' : 'Guardar intención'} onPress={save} disabled={saving} />
        </View>
        <Text style={styles.heading}>Intenciones registradas</Text>
        {entries.length === 0 ? <Text style={styles.empty}>Aún no tienes intenciones registradas.</Text> :
          entries.map((item) =>
            <View key={item.id} style={styles.record}>
              <Ionicons name="calendar-outline" size={23} color={colors.goldDeep} />
              <View style={{flex:1}}>
                <Text style={styles.recordTitle}>{item.mass_date} · {item.parish || 'Lugar por definir'}</Text>
                <Text style={styles.recordBody}>{item.intention}</Text>
                {item.note ? <Text style={styles.recordBody}>{item.note}</Text> : null}
              </View>
            </View>
          )}

<SectionFormation section="mass" />
</ScrollView>
    </SafeAreaView>
  );
}
const styles=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.cream}, page:{paddingHorizontal:20,paddingTop:12,paddingBottom:60,gap:10},
 back:{flexDirection:'row',alignItems:'center',minHeight:43,gap:6},
 backLabel:{fontFamily:fonts.bodySemibold,fontSize:14,color:colors.navy},
 title:{fontFamily:fonts.display,fontSize:40,lineHeight:45,color:colors.navyDeep},
 intro:{fontFamily:fonts.body,fontSize:14,lineHeight:22,color:colors.inkSoft},
 disclaimer:{fontFamily:fonts.body,fontSize:12,lineHeight:18,color:colors.inkSoft,paddingHorizontal:3},
 card:{padding:16,gap:8,borderRadius:radius.lg,borderColor:colors.line,borderWidth:1,backgroundColor:colors.creamElevated},
 label:{fontFamily:fonts.bodySemibold,fontSize:12,color:colors.navy},
 input:{minHeight:48,borderWidth:1,borderColor:colors.line,borderRadius:12,paddingHorizontal:13,paddingVertical:12,fontSize:14,fontFamily:fonts.body,color:colors.ink,backgroundColor:colors.white},
 multi:{minHeight:66,textAlignVertical:'top'},
 heading:{fontFamily:fonts.heading,fontSize:27,color:colors.navyDeep},
 empty:{fontFamily:fonts.body,color:colors.inkSoft,fontSize:13,lineHeight:20},
 record:{flexDirection:'row',gap:12,padding:14,borderRadius:15,borderWidth:1,borderColor:colors.line,backgroundColor:colors.creamElevated},
 recordTitle:{fontFamily:fonts.bodyBold,color:colors.navyDeep,fontSize:12},
 recordBody:{fontFamily:fonts.body,color:colors.inkSoft,fontSize:13,lineHeight:19,marginTop:4},
});
