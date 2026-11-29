import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing, typeScale } from '@/design/tokens';

const topics = [
  { title: 'Los primeros días', body: 'No tienes que resolverlo todo hoy. Procura beber agua, comer algo y descansar cuando puedas. Pide a una persona de confianza que te ayude con llamadas y gestiones. Si deseas celebrar las exequias, contacta con tu parroquia. Puedes pedir compañía incluso cuando no tengas palabras.' },
  { title: 'Acompañar a los niños', body: 'Explica la muerte con palabras sencillas y verdaderas, adecuadas a su edad. Evita decir que la persona simplemente se durmió. Permite preguntas y momentos de juego. Mantén rutinas conocidas y busca orientación profesional si las dificultades son intensas o persistentes.' },
  { title: 'Acompañar a alguien que sufre', body: 'Escucha sin exigir explicaciones ni buscar una frase que resuelva el dolor. Ofrece ayuda concreta: llevar comida, acompañar una gestión o estar presente. Pregunta qué necesita y respeta su respuesta.' },
  { title: 'Cuando la fe se llena de preguntas', body: 'Jesús lloró ante la muerte de Lázaro (Jn 11,35). La tristeza no contradice necesariamente la fe. La esperanza cristiana se funda en la resurrección de Cristo, no en la obligación de sentirse bien. Puedes llevar tus preguntas a la oración y conversar con un sacerdote de confianza.' },
  { title: '¿Qué esperamos después de la muerte?', body: 'La Iglesia confiesa la resurrección de los muertos y la vida eterna. Encomendamos a los difuntos a la misericordia de Dios, sin pretender conocer el juicio particular de una persona. Puedes consultar el Catecismo de la Iglesia Católica, números 988–1060 y 1032.' },
  { title: 'Cuando necesito ayuda profesional', body: 'No necesitas esperar a que el sufrimiento sea insoportable para buscar apoyo. Si te cuesta atender tus necesidades básicas, dormir o realizar actividades cotidianas, puedes consultar a un profesional de salud. Si temes hacerte daño o no puedes mantenerte a salvo, busca compañía inmediata y contacta los servicios de emergencia de tu localidad. EMAÚS no es un servicio de emergencia.' },
] as const;

export default function GuidanceScreen() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Text style={styles.label}>‹ Volver</Text></Pressable>
        <View style={styles.hero}>
          <Text accessibilityRole="header" style={styles.title}>Orientaciones para el camino</Text>
          <Text style={styles.body}>Encuentra palabras y pasos concretos para distintos momentos de tu vida.</Text>
        </View>
        {topics.map((topic, index) => (
          <View key={topic.title} style={styles.card}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === index }} onPress={() => setOpen(open === index ? null : index)} style={styles.trigger}>
              <Text style={styles.label}>{topic.title}</Text>
              <Text style={styles.label}>{open === index ? '−' : '+'}</Text>
            </Pressable>
            {open === index && <Text style={styles.body}>{topic.body}</Text>}
          </View>
        ))}
        <Text style={styles.body}>Orientación general, no diagnóstico ni sustituto de atención profesional o pastoral personal.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.lg, gap: spacing.md },
  back: { minHeight: 48, justifyContent: 'center' },
  hero: { backgroundColor: '#E8F0E4', borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  title: { fontFamily: 'serif', fontSize: typeScale.title, color: colors.navyDeep, fontWeight: '700' },
  card: { backgroundColor: colors.creamElevated, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: spacing.md, gap: spacing.sm },
  trigger: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, minHeight: 48 },
  label: { color: colors.navyDeep, fontSize: typeScale.body, fontWeight: '700', flexShrink: 1 },
  body: { color: colors.ink, fontSize: typeScale.body, lineHeight: 26 },
});
