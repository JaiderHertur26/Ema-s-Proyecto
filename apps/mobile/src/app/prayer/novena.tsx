import { useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, Text, View, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing, typeScale } from '@/design/tokens';
import { PrimaryButton } from '@/components/emaus/primary-button';

const days = [
 ['Dios conoce nuestras lágrimas','Jn 11,35','Jesús lloró ante la muerte de su amigo. Presentemos al Señor nuestra tristeza sin esconderla.'],
 ['En las manos del Padre','Lc 23,46','Confiemos a nuestro ser querido al Padre, cuya misericordia supera nuestra comprensión.'],
 ['Una esperanza que permanece','Jn 11,25','Cristo es la resurrección y la vida. Nuestra esperanza descansa en Él.'],
 ['La gratitud por lo vivido','Flp 1,3','Demos gracias por los bienes recibidos, incluso cuando recordarlos nos conmueva.'],
 ['La misericordia de Dios','Sal 130','Pidamos perdón y descanso eterno para nuestros difuntos, confiando en la misericordia divina.'],
 ['La comunión de los santos','Rom 14,8','Encomendemos a Dios a quienes han muerto y pidamos fortaleza para quienes seguimos caminando.'],
 ['La compañía en el camino','Lc 24,15','Pidamos al Señor que nos ayude a reconocer y recibir la compañía de otras personas.'],
 ['La paz en medio de la ausencia','Jn 14,27','Pidamos la paz de Cristo sin exigir que desaparezca nuestra tristeza.'],
 ['La vida eterna','1 Cor 15,54–57','Renovemos nuestra esperanza en la victoria de Cristo sobre la muerte.'],
] as const;
export default function NovenaScreen(){
 const [day,setDay]=useState(0);
 const [title,reference,reflection]=days[day];
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.content}>
 <Pressable accessibilityRole="button" onPress={()=>router.back()} style={s.back}><Text style={s.body}>‹ Volver</Text></Pressable>
 <Text accessibilityRole="header" style={s.title}>Novenario por los difuntos</Text>
 <Text style={s.body}>Elige el día que deseas rezar. No hay obligación de completar el recorrido en fechas consecutivas.</Text>
 <View style={s.days}>{days.map((_,i)=><Pressable key={i} accessibilityRole="button" accessibilityLabel={'Día '+(i+1)} accessibilityState={{selected:i===day}} onPress={()=>setDay(i)} style={[s.day,i===day&&s.selected]}><Text style={s.body}>{i+1}</Text></Pressable>)}</View>
 <View style={s.card}><Text style={s.title}>{title}</Text><Text style={s.body}>{reference}</Text><Text style={s.body}>{reflection}</Text><Text style={s.body}>Padre de misericordia, recibe nuestra oración por los fieles difuntos. Perdona sus pecados, concédeles el descanso eterno y sostén nuestra esperanza en Jesucristo. Amén.</Text><Text style={s.body}>Dales, Señor, el descanso eterno. Y brille para ellos la luz perpetua. Que descansen en paz. Amén.</Text></View>
 <PrimaryButton label={day===8?'Volver a Orar':'Siguiente día'} onPress={()=>day===8?router.back():setDay(day+1)}/>
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:colors.cream},content:{padding:spacing.lg,gap:spacing.md},back:{minHeight:48,justifyContent:'center'},title:{fontSize:typeScale.heading,fontFamily:'serif',fontWeight:'700',color:colors.navyDeep},body:{fontSize:typeScale.body,lineHeight:27,color:colors.ink},card:{padding:spacing.lg,borderRadius:radius.lg,backgroundColor:colors.creamElevated,gap:spacing.md},days:{flexDirection:'row',flexWrap:'wrap',gap:spacing.sm},day:{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center',borderRadius:radius.md,borderWidth:1,borderColor:colors.line},selected:{backgroundColor:'#E8F0E4',borderColor:colors.navy}});
