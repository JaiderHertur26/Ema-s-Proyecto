import { useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, Text, View, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing, typeScale } from '@/design/tokens';
import { PrimaryButton } from '@/components/emaus/primary-button';

const mysteries = {
  gozosos: ['La anunciación', 'La visitación', 'El nacimiento de Jesús', 'La presentación en el templo', 'Jesús hallado en el templo'],
  luminosos: ['El bautismo de Jesús', 'Las bodas de Caná', 'El anuncio del Reino', 'La transfiguración', 'La institución de la Eucaristía'],
  dolorosos: ['La oración en el huerto', 'La flagelación', 'La coronación de espinas', 'Jesús carga la cruz', 'La crucifixión'],
  gloriosos: ['La resurrección', 'La ascensión', 'La venida del Espíritu Santo', 'La asunción de María', 'La coronación de María'],
};
const father = 'Padre nuestro, que estás en el cielo, santificado sea tu nombre; venga a nosotros tu reino; hágase tu voluntad en la tierra como en el cielo. Danos hoy nuestro pan de cada día; perdona nuestras ofensas, como también nosotros perdonamos a los que nos ofenden; no nos dejes caer en la tentación y líbranos del mal. Amén.';
const hail = 'Dios te salve, María, llena eres de gracia; el Señor es contigo. Bendita tú eres entre todas las mujeres, y bendito es el fruto de tu vientre, Jesús. Santa María, Madre de Dios, ruega por nosotros, pecadores, ahora y en la hora de nuestra muerte. Amén.';
const glory = 'Gloria al Padre, y al Hijo, y al Espíritu Santo. Como era en el principio, ahora y siempre, por los siglos de los siglos. Amén.';
type Group = keyof typeof mysteries;
function steps(group: Group) {
  return [
    {title:'Señal de la cruz',body:'En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén. Ofrece este rosario por tus seres queridos difuntos.'},
    {title:'Credo',body:'Creo en Dios, Padre todopoderoso, Creador del cielo y de la tierra. Creo en Jesucristo, su único Hijo, nuestro Señor, que fue concebido por obra y gracia del Espíritu Santo, nació de Santa María Virgen, padeció bajo el poder de Poncio Pilato, fue crucificado, muerto y sepultado, descendió a los infiernos, al tercer día resucitó de entre los muertos, subió a los cielos y está sentado a la derecha de Dios, Padre todopoderoso. Desde allí ha de venir a juzgar a vivos y muertos. Creo en el Espíritu Santo, la santa Iglesia católica, la comunión de los santos, el perdón de los pecados, la resurrección de la carne y la vida eterna. Amén.'},
    {title:'Padre nuestro',body:father},
    ...Array.from({length:3},(_,i)=>({title:'Avemaría '+(i+1),body:hail})),
    {title:'Gloria',body:glory},
    ...mysteries[group].flatMap((title,i)=>[
      {title:'Misterio '+(i+1)+': '+title,body:'Contempla este misterio de la vida de Cristo y María.'},
      {title:'Padre nuestro',body:father},
      ...Array.from({length:10},(_,j)=>({title:'Avemaría '+(j+1)+' de 10',body:hail})),
      {title:'Gloria',body:glory},
    ]),
    {title:'Salve',body:'Dios te salve, Reina y Madre de misericordia, vida, dulzura y esperanza nuestra; Dios te salve. A ti llamamos los desterrados hijos de Eva; a ti suspiramos, gimiendo y llorando en este valle de lágrimas. Ea, pues, Señora, abogada nuestra, vuelve a nosotros esos tus ojos misericordiosos; y después de este destierro muéstranos a Jesús, fruto bendito de tu vientre. ¡Oh clemente, oh piadosa, oh dulce Virgen María! Ruega por nosotros, santa Madre de Dios, para que seamos dignos de alcanzar las promesas de nuestro Señor Jesucristo. Amén.'},
    {title:'Por los difuntos',body:'Dales, Señor, el descanso eterno. Y brille para ellos la luz perpetua. Que descansen en paz. Amén.'},
  ];
}
export default function RosaryScreen(){
 const [group,setGroup]=useState<Group|null>(null);
 const [index,setIndex]=useState(0);
 const sequence=group?steps(group):[];
 const current=sequence[index];
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.content}>
 <Pressable accessibilityRole="button" onPress={()=>router.back()} style={s.back}><Text style={s.body}>‹ Volver</Text></Pressable>
 <Text accessibilityRole="header" style={s.title}>Santo Rosario</Text>
 {!group ? <><Text style={s.body}>Elige los misterios. Puedes rezar a tu ritmo.</Text>{(Object.keys(mysteries) as Group[]).map(g=><PrimaryButton key={g} label={'Misterios '+g} onPress={()=>{setGroup(g);setIndex(0);}}/>)}</> : <>
 <Text style={s.body}>Paso {index+1} de {sequence.length}</Text>
 <View style={s.card}><Text style={s.title}>{current.title}</Text><Text style={s.body}>{current.body}</Text></View>
 <PrimaryButton label={index===sequence.length-1?'Terminar':'Continuar'} onPress={()=>index===sequence.length-1?router.back():setIndex(index+1)}/>
 {index>0&&<PrimaryButton label="Oración anterior" onPress={()=>setIndex(index-1)}/>}
 </>}
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:colors.cream},content:{padding:spacing.lg,gap:spacing.md},back:{minHeight:48,justifyContent:'center'},title:{fontSize:typeScale.heading,fontFamily:'serif',fontWeight:'700',color:colors.navyDeep},body:{fontSize:typeScale.body,lineHeight:27,color:colors.ink},card:{padding:spacing.lg,borderRadius:radius.lg,backgroundColor:colors.creamElevated,gap:spacing.md}});
