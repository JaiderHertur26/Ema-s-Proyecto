import { router,useLocalSearchParams } from 'expo-router';
import { Pressable,ScrollView,StyleSheet,Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EditorialHero } from '@/components/emaus/editorial-hero';
import { FormationLibrary,FormationLesson } from '@/components/emaus/formation';
import { library } from '@/content/formation/theology';
import { colors,fonts,spacing } from '@/design/tokens';
export default function FormationScreen(){const {lesson}=useLocalSearchParams<{lesson?:string}>();const i=Number(lesson);const selected=lesson!==undefined&&Number.isInteger(i)?library[i]:undefined;return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page}><Pressable accessibilityRole="button" onPress={()=>router.back()} style={s.back}><Text style={s.link}>‹ Volver</Text></Pressable><EditorialHero compact variant="prayer" title={selected?.title||'Escuela de esperanza'} subtitle={selected?'Una catequesis para comprender, orar y vivir.':'La fe ilumina nuestras preguntas. Doce catequesis para caminar en la esperanza.'}/>{selected?<FormationLesson lesson={selected}/>:<FormationLibrary/>}</ScrollView></SafeAreaView>}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:colors.cream},page:{padding:spacing.md,paddingBottom:spacing.xxl,gap:spacing.sm},back:{minHeight:44,justifyContent:'center'},link:{fontFamily:fonts.bodySemibold,color:colors.navy,fontSize:16}});
