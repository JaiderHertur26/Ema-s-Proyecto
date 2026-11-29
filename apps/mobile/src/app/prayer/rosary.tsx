import { MeditationCard } from '@/components/emaus/formation';
import {mysteries} from '@/content/formation/theology';
import { EditorialHero } from '@/components/emaus/editorial-hero';
import { useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { PrimaryButton } from '@/components/emaus/primary-button';
import { getActiveJourneySummary } from '@/data/repositories/journey-repository';
import { logPrayer } from '@/data/repositories/prayer-repository';
import { colors, fonts, radius } from '@/design/tokens';

const sets = {
  gozosos: ['La Encarnación del Hijo de Dios', 'La Visitación de María a Isabel', 'El Nacimiento de Jesús', 'La Presentación de Jesús en el templo', 'El Niño Jesús hallado en el templo'],
  dolorosos: ['La oración de Jesús en el huerto', 'La flagelación del Señor', 'La coronación de espinas', 'Jesús con la cruz a cuestas', 'La crucifixión y muerte del Señor'],
  gloriosos: ['La Resurrección del Señor', 'La Ascensión de Jesús', 'La venida del Espíritu Santo', 'La Asunción de María', 'La coronación de la Virgen María'],
  luminosos: ['El Bautismo de Jesús en el Jordán', 'Las bodas de Caná', 'El anuncio del Reino y la conversión', 'La Transfiguración', 'La institución de la Eucaristía'],
} as const;

type MysterySet = keyof typeof sets;

const ourFather = 'Padre nuestro, que estás en el cielo, santificado sea tu nombre; venga a nosotros tu reino; hágase tu voluntad en la tierra como en el cielo. Danos hoy nuestro pan de cada día; perdona nuestras ofensas, como también nosotros perdonamos a los que nos ofenden; no nos dejes caer en la tentación y líbranos del mal. Amén.';
const hailMary = 'Dios te salve, María, llena eres de gracia; el Señor es contigo. Bendita tú eres entre todas las mujeres, y bendito es el fruto de tu vientre, Jesús. Santa María, Madre de Dios, ruega por nosotros, pecadores, ahora y en la hora de nuestra muerte. Amén.';
const glory = 'Gloria al Padre, y al Hijo, y al Espíritu Santo. Como era en el principio, ahora y siempre, por los siglos de los siglos. Amén.';
const creed = 'Creo en Dios, Padre todopoderoso, Creador del cielo y de la tierra. Creo en Jesucristo, su único Hijo, nuestro Señor, que fue concebido por obra y gracia del Espíritu Santo; nació de santa María Virgen; padeció bajo el poder de Poncio Pilato; fue crucificado, muerto y sepultado; descendió a los infiernos; al tercer día resucitó de entre los muertos; subió a los cielos y está sentado a la derecha de Dios, Padre todopoderoso. Desde allí ha de venir a juzgar a vivos y muertos. Creo en el Espíritu Santo, la santa Iglesia católica, la comunión de los santos, el perdón de los pecados, la resurrección de la carne y la vida eterna. Amén.';
const salve = 'Dios te salve, Reina y Madre de misericordia, vida, dulzura y esperanza nuestra; Dios te salve. A ti llamamos los desterrados hijos de Eva; a ti suspiramos, gimiendo y llorando en este valle de lágrimas. Ea, pues, Señora, abogada nuestra, vuelve a nosotros esos tus ojos misericordiosos; y después de este destierro, muéstranos a Jesús, fruto bendito de tu vientre. ¡Oh clementísima, oh piadosa, oh dulce Virgen María! Ruega por nosotros, santa Madre de Dios, para que seamos dignos de alcanzar las promesas de nuestro Señor Jesucristo. Amén.';

function currentSet(): MysterySet {
  const day = new Date().getDay();
  if (day === 1 || day === 6) return 'gozosos';
  if (day === 2 || day === 5) return 'dolorosos';
  if (day === 4) return 'luminosos';
  return 'gloriosos';
}

export default function RosaryScreen() {
  const db = useSQLiteContext();
  const [set, setSet] = useState<MysterySet>(currentSet);
  const [decade, setDecade] = useState(0);
  const [bead, setBead] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [closing, setClosing] = useState(false);
  const [openingVisible, setOpeningVisible] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lovedOneId, setLovedOneId] = useState<string | null>(null);

  useEffect(() => {
    getActiveJourneySummary(db).then((journey) => setLovedOneId(journey?.lovedOneId ?? null));
  }, [db]);

  const text = useMemo(() => {
    if (bead === 0) return ourFather;
    if (bead <= 10) return hailMary;
    return glory;
  }, [bead]);

  async function next() {
    if (saving || completed) return;
    if (bead < 11) { setBead((n) => n + 1); return; }
    if (decade < 4) { setDecade((n) => n + 1); setBead(0); return; }
    setClosing(true);
  }

  async function finishRosary() {
    if (saving || completed) return;
    setSaving(true);
    try {
      await logPrayer(db, lovedOneId, 'rosary', 'Misterios ' + set);
      setCompleted(true);
    } finally { setSaving(false); }
  }

  const label = bead === 0 ? 'Padrenuestro' : bead <= 10 ? 'Ave María ' + bead + ' de 10' : 'Gloria';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.page}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={24} color={colors.navy} />
          <Text style={styles.backText}>Orar</Text>
        </Pressable>
        <EditorialHero compact variant="prayer" title="Santo Rosario" subtitle="Con María, confiamos nuestros seres queridos a Jesús." />
        <Text style={styles.label}>MISTERIOS</Text>
        <View style={styles.chips}>
          {(Object.keys(sets) as MysterySet[]).map((key) => (
            <Pressable key={key} accessibilityRole="button"
              onPress={() => {setSet(key); setDecade(0); setBead(0); setClosing(false); setCompleted(false);}}
              style={[styles.chip, set === key && styles.selected]}>
              <Text style={[styles.chipText, set === key && styles.selectedText]}>{key.charAt(0).toUpperCase() + key.slice(1)}</Text>
            </Pressable>
          ))}
        </View>
        {!completed && !closing && (
          <View style={styles.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Oraciones iniciales"
              accessibilityState={{ expanded: openingVisible }}
              onPress={() => setOpeningVisible((value) => !value)}
              style={styles.accordionHeader}>
              <Ionicons name="book-outline" size={21} color={colors.goldDeep} />
              <Text style={styles.accordionText}>Oraciones iniciales</Text>
              <Ionicons name={openingVisible ? 'chevron-up' : 'chevron-down'} size={22} color={colors.navy} />
            </Pressable>
            {openingVisible && <>
              <Text style={styles.prayer}>En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.</Text>
              <Text style={styles.prayer}>{creed}</Text>
              <Text style={styles.prayer}>{ourFather}</Text>
              <Text style={styles.prayer}>Tres Avemarías para pedir aumento de fe, esperanza y caridad.</Text>
              <Text style={styles.prayer}>{hailMary}</Text>
              <Text style={styles.prayer}>{glory}</Text>
            </>}
          </View>
        )}
        {completed ? (
          <View style={styles.card}>
            <Ionicons name="checkmark-circle-outline" color={colors.hope} size={46} />
            <Text style={styles.cardTitle}>Rosario ofrecido</Text>
            <Text style={styles.body}>La oración quedó registrada en tu camino.</Text>
            <PrimaryButton label="Volver a Orar" onPress={() => router.back()} />
          </View>
        ) : closing ? (
          <View style={styles.card}>
            <Text style={styles.label}>ORACIÓN FINAL</Text>
            <Text style={styles.cardTitle}>Salve, Reina y Madre</Text>
            <Text style={styles.prayer}>{salve}</Text>
            <PrimaryButton label="Concluir y ofrecer el Rosario" onPress={finishRosary} disabled={saving} />
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.label}>MISTERIO {decade + 1} DE 5</Text>
            <Text style={styles.cardTitle}>{sets[set][decade]}</Text>
            <MeditationCard reference={mysteries[set][decade][0]} body={mysteries[set][decade][1]} />
            <View style={styles.counter}>
              {Array.from({length: 10}).map((_, i) =>
                <View key={i} style={[styles.bead, bead > i && styles.beadDone]} />
              )}
            </View>
            <Text style={styles.prayerKind}>{label}</Text>
            <Text style={styles.prayer}>{text}</Text>
            <PrimaryButton
              label={bead === 11 && decade === 4 ? 'Ir a la oración final' : 'Continuar'}
              onPress={next} disabled={saving} />
            <Text style={styles.note}>Reza cada oración con calma. No hay límite de tiempo.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex:1,backgroundColor:colors.cream},
  page: {paddingHorizontal:20,paddingTop:10,paddingBottom:48,gap:11},
  back: {flexDirection:'row',alignItems:'center',gap:6,minHeight:42},
  backText: {fontFamily:fonts.bodySemibold,color:colors.navy,fontSize:14},
  title: {fontFamily:fonts.display,fontSize:39,lineHeight:44,color:colors.navyDeep},
  subtitle: {fontFamily:fonts.body,fontSize:14,lineHeight:23,color:colors.inkSoft},
  label: {fontFamily:fonts.bodyBold,color:colors.goldDeep,fontSize:13,letterSpacing:1.1},
  chips: {flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',columnGap:8,rowGap:8},
  chip: {width:'48%',minHeight:44,alignItems:'center',justifyContent:'center',paddingHorizontal:5,paddingVertical:8,borderRadius:radius.pill,borderWidth:1,borderColor:colors.line,backgroundColor:colors.creamElevated},
  selected: {backgroundColor:colors.navy,borderColor:colors.navy},
  chipText: {fontFamily:fonts.bodySemibold,fontSize:12,color:colors.navy},
  selectedText: {color:colors.white},
  card: {backgroundColor:colors.creamElevated,borderRadius:24,padding:20,gap:17,borderColor:colors.line,borderWidth:1,alignItems:'stretch'},
  cardTitle: {fontFamily:fonts.heading,fontSize:29,lineHeight:32,color:colors.navyDeep,textAlign:'center'},
  accordionHeader: {flexDirection:'row',alignItems:'center',minHeight:48,gap:10,
    backgroundColor:colors.cream,borderRadius:16,borderWidth:1,borderColor:colors.line,paddingHorizontal:13},
  accordionText: {flex:1,fontFamily:fonts.bodyBold,fontSize:15,color:colors.navyDeep},
  counter: {flexDirection:'row',justifyContent:'center',gap:7,flexWrap:'wrap',marginTop:4},
  bead: {width:19,height:19,borderRadius:10,backgroundColor:colors.cream,borderColor:colors.goldSoft,borderWidth:2},
  beadDone: {backgroundColor:colors.gold},
  prayerKind: {fontFamily:fonts.bodyBold,color:colors.navy,fontSize:13,textAlign:'center'},
  prayer: {fontFamily:fonts.headingMedium,fontSize:21,lineHeight:29,color:colors.ink,textAlign:'center'},
  body: {fontFamily:fonts.body,fontSize:14,lineHeight:22,color:colors.inkSoft,textAlign:'center'},
  note: {fontFamily:fonts.body,fontSize:12,lineHeight:18,color:colors.inkSoft,textAlign:'center'},
});
