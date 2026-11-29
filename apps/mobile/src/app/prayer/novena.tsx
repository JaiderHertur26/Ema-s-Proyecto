import { MeditationCard } from '@/components/emaus/formation';
import {novenaLessons} from '@/content/formation/theology';
import { EditorialHero } from '@/components/emaus/editorial-hero';
import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { PrimaryButton } from '@/components/emaus/primary-button';
import { getActiveJourneySummary } from '@/data/repositories/journey-repository';
import { logPrayer } from '@/data/repositories/prayer-repository';
import { colors, fonts, radius } from '@/design/tokens';

const ourFather='Padre nuestro, que estás en el cielo, santificado sea tu nombre; venga a nosotros tu reino; hágase tu voluntad en la tierra como en el cielo. Danos hoy nuestro pan de cada día; perdona nuestras ofensas, como también nosotros perdonamos a los que nos ofenden; no nos dejes caer en la tentación y líbranos del mal. Amén.';
const hailMary='Dios te salve, María, llena eres de gracia; el Señor es contigo. Bendita tú eres entre todas las mujeres, y bendito es el fruto de tu vientre, Jesús. Santa María, Madre de Dios, ruega por nosotros, pecadores, ahora y en la hora de nuestra muerte. Amén.';
const glory='Gloria al Padre, y al Hijo, y al Espíritu Santo. Como era en el principio, ahora y siempre, por los siglos de los siglos. Amén.';

const dayIntention = [
  'Por la fe y la confianza en la misericordia de Dios.',
  'Por quienes lloran la ausencia de un ser querido.',
  'Por el perdón y la reconciliación.',
  'Por los recuerdos que despiertan gratitud.',
  'Por quienes atraviesan la soledad.',
  'Por los enfermos y los que sufren.',
  'Por la paz en nuestras familias.',
  'Por la esperanza en la resurrección.',
  'Por el eterno descanso de los fieles difuntos.',
] as const;

export default function NovenaScreen() {
  const db = useSQLiteContext();
  const [count, setCount] = useState(0);
  const [lastOfferedAt, setLastOfferedAt] = useState<string | null>(null);
  const [lovedOneId, setLovedOneId] = useState<string | null>(null);
  const [lovedOneName, setLovedOneName] = useState('tu ser querido');
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    const journey = await getActiveJourneySummary(db);
    setLovedOneId(journey?.lovedOneId ?? null);
    setLovedOneName(journey?.name || 'tu ser querido');
    const owner = await db.getFirstAsync<{id:string}>('SELECT id FROM profiles LIMIT 1');
    if (!owner) return;
    if (!journey) return;
    const row = await db.getFirstAsync<{total:number;last_offered_at:string|null}>(
      `SELECT COUNT(*) AS total, MAX(offered_at) AS last_offered_at FROM prayer_logs
        WHERE owner_id = ? AND loved_one_id = ?
          AND prayer_type = 'novena' AND deleted_at IS NULL
          AND created_at > COALESCE((
            SELECT MAX(created_at) FROM prayer_logs
            WHERE owner_id = ? AND loved_one_id = ?
              AND prayer_type = 'novena_start' AND deleted_at IS NULL
          ), '1900-01-01T00:00:00Z')`,
      owner.id, journey.lovedOneId, owner.id, journey.lovedOneId
    );
    setCount(Math.min(9, row?.total ?? 0));
    setLastOfferedAt(row?.last_offered_at ?? null);
  }, [db]);
  useEffect(() => {const timer=setTimeout(()=>{void refresh();},0);return ()=>clearTimeout(timer);}, [refresh]);

  const alreadyPrayedToday = lastOfferedAt !== null &&
    new Date(lastOfferedAt).toDateString() === new Date().toDateString();

  async function completeDay() {
    if (saving || count >= 9 || alreadyPrayedToday) return;
    setSaving(true);
    try {
      await logPrayer(db, lovedOneId, 'novena', 'Día ' + (count + 1));
      await refresh();
    } finally { setSaving(false); }
  }

  async function restart() {
    if (saving) return;
    setSaving(true);
    try {
      await logPrayer(db, lovedOneId, 'novena_start', 'Nuevo novenario');
      setCount(0);
      setLastOfferedAt(null);
    } finally { setSaving(false); }
  }

  const day = Math.min(9, count + 1);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.page}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" color={colors.navy} size={24} /><Text style={styles.backText}>Orar</Text>
        </Pressable>
        <EditorialHero compact dense variant="prayer" title="Novenario" subtitle={"Nueve encuentros de oración por " + lovedOneName + "."} />
        <View style={styles.progress}>
          {dayIntention.map((_, index) => (
            <View key={index} accessibilityLabel={`Día ${index + 1}: ${index < count ? 'completado' : index === count ? 'actual' : 'pendiente'}`} style={[styles.dayDot, index < count && styles.dayDone, index === count && styles.dayCurrent]} />
          ))}
        </View>
        <View style={styles.card}>
          {count >= 9 ? (
            <>
              <Ionicons name="checkmark-circle-outline" color={colors.hope} size={48} />
              <Text style={styles.heading}>Has completado el Novenario</Text>
              <Text style={styles.body}>Queda registrada tu oración. Puedes seguir rezando en cualquier momento desde Orar.</Text>
              <PrimaryButton label="Comenzar otro Novenario" disabled={saving} onPress={restart} />
              <Pressable accessibilityRole="button" onPress={() => router.back()}>
                <Text style={styles.backText}>Volver a Orar</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.eyebrow}>DÍA {day} DE 9</Text>
              <Text style={styles.heading}>{dayIntention[count]}</Text>
              <MeditationCard reference={novenaLessons[count][0]} body={novenaLessons[count][1]} />
              <Text style={styles.prayer}>
                En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.
              </Text>
              <Text style={styles.prayer}>
                Señor Jesús, fuente de consuelo, hoy te encomiendo a {lovedOneName}.
                Conoces nuestro dolor, los recuerdos y el amor que permanece.
                Recibe nuestra oración; danos esperanza, fe y fortaleza para seguir caminando.
                Por tu misericordia, concede el descanso eterno a quienes han partido.
                Amén.
              </Text>
              <Text style={styles.prayer}>{ourFather}</Text>
              <Text style={styles.prayer}>{hailMary}</Text>
              <Text style={styles.prayer}>{glory}</Text>
              <PrimaryButton
                label={alreadyPrayedToday ? 'La oración de hoy ya está guardada' : 'He rezado el día de hoy'}
                onPress={completeDay} disabled={saving || alreadyPrayedToday} />
              <Text style={styles.note}>
                {alreadyPrayedToday
                  ? 'Puedes volver mañana a continuar con la siguiente oración. Si hoy necesitas rezar más, las demás oraciones están disponibles en Orar.'
                  : 'Avanza a tu ritmo. Cada uno de los nueve días se registra una sola vez por fecha, sin castigos por interrumpir el recorrido.'}
              </Text>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.cream},
 page:{paddingHorizontal:20,paddingTop:12,paddingBottom:50,gap:12},
 back:{flexDirection:'row',alignItems:'center',gap:6,minHeight:40},
 backText:{fontFamily:fonts.bodySemibold,fontSize:14,color:colors.navy},
 title:{fontFamily:fonts.display,fontSize:40,lineHeight:46,color:colors.navyDeep},
 subtitle:{fontFamily:fonts.body,fontSize:14,lineHeight:23,color:colors.inkSoft},
 progress:{flexDirection:'row',gap:6},
 dayDot:{flex:1,height:9,borderRadius:6,backgroundColor:"#DAC7A2"},
 dayDone:{backgroundColor:colors.navyDeep},
 dayCurrent:{backgroundColor:colors.goldDeep,borderWidth:1,borderColor:colors.navyDeep},
 card:{borderRadius:radius.lg,backgroundColor:colors.creamElevated,borderColor:colors.line,borderWidth:1,padding:20,gap:18},
 eyebrow:{fontFamily:fonts.bodyBold,color:colors.goldDeep,letterSpacing:1.1,fontSize:12},
 heading:{fontFamily:fonts.heading,fontSize:29,lineHeight:34,color:colors.navyDeep},
 prayer:{fontFamily:fonts.headingMedium,fontSize:20,lineHeight:29,color:colors.ink},
 body:{fontFamily:fonts.body,fontSize:14,lineHeight:23,color:colors.inkSoft},
 note:{fontFamily:fonts.body,fontSize:12,lineHeight:19,color:colors.inkSoft,textAlign:'center'},
});
