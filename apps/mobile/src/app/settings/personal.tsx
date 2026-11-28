import { EditorialHero } from '@/components/emaus/editorial-hero';
import { useCallback, useEffect, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { PrimaryButton } from '@/components/emaus/primary-button';
import { colors, fonts, radius } from '@/design/tokens';
import { enqueueSync } from '@/data/repositories/sync-repository';
import { useSyncStatus } from '@/services/sync/sync-provider';

type Section = 'profile' | 'network' | 'parish' | 'professional' | 'export' | 'help' | 'about';
type Contact = {id:string;name:string;relationship:string|null;phone:string|null;notes:string|null};
const sectionTitles: Record<Section,string> = {
 profile:'Mi perfil',network:'Mi red de apoyo',parish:'Mi sacerdote o parroquia',
 professional:'Profesional de confianza',export:'Exportar mis recuerdos',help:'Ayuda',about:'Acerca de EMAÚS'
};
function sectionOf(value:string|undefined):Section {
 return value && value in sectionTitles?value as Section:'profile';
}
function contactType(section:Section){
 if(section==='parish')return 'parish';
 if(section==='professional')return 'professional';
 return 'network';
}
const exportTables=['loved_ones','grief_journeys','emotional_checkins','memories','letters','support_contacts','masses','special_dates','prayer_logs'] as const;

export default function PersonalSectionScreen(){
 const db=useSQLiteContext();
 const sync=useSyncStatus();
 const params=useLocalSearchParams<{section?:string}>();
 const section=sectionOf(params.section);
 const [profileName,setProfileName]=useState('');
 const [name,setName]=useState('');
 const [relationship,setRelationship]=useState('');
 const [phone,setPhone]=useState('');
 const [notes,setNotes]=useState('');
 const [contacts,setContacts]=useState<Contact[]>([]);
 const [busy,setBusy]=useState(false);

 const refresh = useCallback(async () => {
  const profile=await db.getFirstAsync<{id:string;display_name:string|null}>('SELECT id,display_name FROM profiles LIMIT 1');
  setProfileName(profile?.display_name||'');
  if(profile && ['network','parish','professional'].includes(section)){
   const data=await db.getAllAsync<Contact>(
    'SELECT id,name,relationship,phone,notes FROM support_contacts WHERE owner_id=? AND support_type=? AND deleted_at IS NULL ORDER BY name',
    profile.id,contactType(section));
   setContacts(data);
  }
 }, [db, section]);
 useEffect(()=>{const timer=setTimeout(()=>{void refresh();},0);return ()=>clearTimeout(timer);},[refresh]);

 async function saveProfile(){
  const profile=await db.getFirstAsync<{id:string}>('SELECT id FROM profiles LIMIT 1');
  if(!profile){Alert.alert('No existe perfil local');return;}
  setBusy(true);
  try{
   await db.runAsync('UPDATE profiles SET display_name=?, updated_at=? WHERE id=?',
    profileName.trim()||null,new Date().toISOString(),profile.id);
   const outcome = await sync.syncNow();
   Alert.alert('Perfil guardado', outcome.status === 'success'
    ? 'Tu nombre quedó guardado y respaldado de forma segura.'
    : 'Tu nombre quedó guardado en este dispositivo. El respaldo se completará cuando vuelva a estar disponible.');
  }catch{Alert.alert('Error','No se pudo guardar tu perfil.');}
  finally{setBusy(false);}
 }
 async function saveContact(){
  if(!name.trim()){Alert.alert('Escribe un nombre','Indica a quién deseas registrar.');return;}
  const profile=await db.getFirstAsync<{id:string}>('SELECT id FROM profiles LIMIT 1');
  if(!profile){Alert.alert('No existe perfil local');return;}
  setBusy(true);
  try{
   const now=new Date().toISOString();
   const id=Crypto.randomUUID();
   await db.withTransactionAsync(async()=>{
    await db.runAsync(
     'INSERT INTO support_contacts (id,owner_id,name,relationship,phone,support_type,notes,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
     id,profile.id,name.trim(),relationship.trim()||null,phone.trim()||null,
     contactType(section),notes.trim()||null,now,now);
    await enqueueSync(db,profile.id,'support_contacts',id,'insert',{id});
   });
   void sync.syncNow().catch(()=>undefined);
   setName('');setRelationship('');setPhone('');setNotes('');
   await refresh();
   Alert.alert('Contacto guardado','Se guardó en el dispositivo para que puedas encontrarlo cuando lo necesites.');
  }catch{Alert.alert('Error','No se pudo guardar el contacto.');}
  finally{setBusy(false);}
 }
 function deleteContact(id:string){
  Alert.alert('Eliminar contacto','¿Quieres quitar este contacto?',[
   {text:'Cancelar',style:'cancel'},
   {text:'Eliminar',style:'destructive',onPress:async()=>{
     const profile=await db.getFirstAsync<{id:string}>('SELECT id FROM profiles LIMIT 1');
     if(!profile)return;
     const now=new Date().toISOString();
     await db.withTransactionAsync(async()=>{
      await db.runAsync('UPDATE support_contacts SET deleted_at=?,updated_at=? WHERE id=?',now,now,id);
      await enqueueSync(db,profile.id,'support_contacts',id,'delete',{id});
     });
     void sync.syncNow().catch(()=>undefined);
     await refresh();
   }},
  ]);
 }
 async function exportData(){
  if(busy)return;
  setBusy(true);
  let temporaryExport: File | null = null;
  try {
   const owner=await db.getFirstAsync<{id:string}>('SELECT id FROM profiles LIMIT 1');
   if(!owner)throw new Error('No se encontró tu perfil.');
   const backup: Record<string,unknown>={
    application:'EMAÚS',version:1,exportedAt:new Date().toISOString(),
    warning:'Copia sin cifrar. Contiene información privada: guárdala únicamente en un lugar seguro.',
   };
   for(const table of exportTables) {
    backup[table]=await db.getAllAsync('SELECT * FROM '+table+' WHERE owner_id=?',owner.id);
   }
   temporaryExport=new File(Paths.cache,'emaus-recuerdos-'+Date.now()+'.json');
   temporaryExport.write(JSON.stringify(backup,null,2));
   if(!await Sharing.isAvailableAsync())throw new Error('No hay un mecanismo compatible para compartir archivos en este dispositivo.');
   await Sharing.shareAsync(temporaryExport.uri,{mimeType:'application/json',dialogTitle:'Guardar copia privada de EMAÚS'});
  }catch(e){Alert.alert('No se pudo exportar',e instanceof Error?e.message:'Inténtalo más tarde.');}
  finally{
   // La copia de trabajo sin cifrar no debe quedarse en la caché privada.
   // El usuario conserva únicamente la copia que haya guardado con Compartir.
   try {
    if (temporaryExport?.exists) temporaryExport.delete();
   } catch (error) {
    console.warn('EMAÚS: no se pudo limpiar el archivo de exportación temporal.',error);
   }
   setBusy(false);
  }
 }

 const isContacts=['network','parish','professional'].includes(section);
 return <SafeAreaView style={styles.safe}>
  <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
   <Pressable accessibilityRole="button" onPress={()=>router.back()} style={styles.back}>
    <Ionicons name="chevron-back" color={colors.navy} size={24}/><Text style={styles.backText}>Para mí</Text>
   </Pressable>
   <EditorialHero compact variant="settings" title={sectionTitles[section]} />
   {section==='profile' && <View style={styles.card}>
    <Text style={styles.intro}>Un nombre para personalizar los saludos, si deseas compartirlo.</Text>
    <Text style={styles.label}>Cómo quieres que te llamemos</Text>
    <TextInput accessibilityLabel="Mi nombre" value={profileName} onChangeText={setProfileName}
     placeholder="Tu nombre (opcional)" style={styles.input} maxLength={80}/>
    <PrimaryButton label={busy?'Guardando…':'Guardar mi perfil'} onPress={saveProfile} disabled={busy}/>
   </View>}
   {isContacts && <>
    <Text style={styles.intro}>{section==='parish'?
       'Conserva los datos de tu sacerdote o parroquia de confianza.':
       section==='professional'?'Ten cerca el contacto de un profesional que te acompañe.':
       'Escribe las personas de confianza con quienes puedes hablar cuando lo necesites.'}</Text>
    <View style={styles.card}>
     <Text style={styles.label}>{section==='parish'?'Nombre de la parroquia o sacerdote':'Nombre'}</Text>
     <TextInput accessibilityLabel="Nombre del contacto" value={name} onChangeText={setName} placeholder="Nombre" style={styles.input}/>
     <Text style={styles.label}>Relación o especialidad</Text>
     <TextInput value={relationship} onChangeText={setRelationship} placeholder="Opcional" style={styles.input}/>
     <Text style={styles.label}>Teléfono</Text>
     <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Opcional" style={styles.input}/>
     <Text style={styles.label}>Notas</Text>
     <TextInput value={notes} onChangeText={setNotes} multiline placeholder="Opcional" style={[styles.input,styles.notes]}/>
     <PrimaryButton label={busy?'Guardando…':'Guardar contacto'} onPress={saveContact} disabled={busy}/>
    </View>
    <Text style={styles.heading}>Contactos guardados</Text>
    {contacts.length===0?<Text style={styles.intro}>Todavía no hay contactos guardados.</Text>:
     contacts.map(contact=><View key={contact.id} style={styles.contact}>
      <Ionicons color={colors.goldDeep} name="person-circle-outline" size={26}/>
      <View style={{flex:1,gap:4}}>
       <Text style={styles.contactName}>{contact.name}</Text>
       {contact.relationship?<Text style={styles.small}>{contact.relationship}</Text>:null}
       {contact.phone?<Pressable accessibilityRole="button" onPress={()=>Linking.openURL('tel:'+contact.phone)}>
        <Text style={styles.phone}>{contact.phone} · Llamar</Text>
       </Pressable>:null}
       {contact.notes?<Text style={styles.small}>{contact.notes}</Text>:null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Eliminar contacto" onPress={()=>deleteContact(contact.id)}>
       <Ionicons color={colors.danger} name="trash-outline" size={21}/>
      </Pressable>
     </View>)}
   </>}
   {section==='export' && <View style={styles.card}>
    <Ionicons name="shield-checkmark-outline" size={36} color={colors.navy}/>
    <Text style={styles.heading}>Tu historia te pertenece</Text>
    <Text style={styles.intro}>Exportaremos los datos de tu recorrido, oraciones, recuerdos escritos, contactos y fechas registrados en la base local. Las fotografías y audios almacenados como archivos separados no se incluyen como archivos binarios en este JSON.</Text>
    <Text style={styles.warning}>Importante: la copia resultante NO está cifrada. Solo compártela o guárdala en un destino privado que controles.</Text>
    <PrimaryButton label="Elegir dónde guardar la copia" disabled={busy} onPress={()=>
      Alert.alert('Copia privada','Este archivo contiene información personal sin cifrar. ¿Quieres continuar?',[
       {text:'Cancelar',style:'cancel'},
       {text:'Continuar',onPress:()=>{void exportData();}},
      ])}/>
   </View>}
   {section==='help' && <View style={styles.card}>
    <Text style={styles.heading}>¿Cómo funciona EMAÚS?</Text>
    <Text style={styles.intro}>EMAÚS acompaña el duelo con oración, memoria y pequeños pasos. No exige un calendario para sanar ni mide tu avance con puntuaciones.</Text>
    <Text style={styles.label}>¿Puedo utilizarlo sin conexión?</Text>
    <Text style={styles.intro}>Sí. Los registros se guardan primero en el dispositivo. El respaldo en Supabase requiere conexión y una identidad válida.</Text>
    <Text style={styles.label}>¿Cómo protejo mis recuerdos?</Text>
    <Text style={styles.intro}>En Para mí → Privacidad y seguridad puedes activar bloqueo biométrico y protección de capturas.</Text>
    <Text style={styles.label}>¿Qué hago si estoy en peligro?</Text>
    <Text style={styles.intro}>Busca ayuda inmediata de una persona cercana o un servicio de emergencia. EMAÚS no sustituye la asistencia profesional.</Text>
    <PrimaryButton label="Ver recursos de ayuda" onPress={()=>router.push('/difficult-moment/safety')}/>
   </View>}
   {section==='about' && <View style={styles.card}>
    <Ionicons name="heart-outline" size={36} color={colors.goldDeep}/>
    <Text style={styles.heading}>Un camino de esperanza</Text>
    <Text style={styles.intro}>EMAÚS es una aplicación de acompañamiento humano y espiritual de inspiración católica para quienes atraviesan la muerte de un ser querido.</Text>
    <Text style={styles.intro}>La memoria y la oración pueden ayudarnos a integrar la ausencia, sin negar el dolor. Cada persona camina a su propio ritmo.</Text>
    <Text style={styles.warning}>EMAÚS no ofrece terapia, diagnósticos ni intervención de crisis. Ante una emergencia busca ayuda inmediata.</Text>
   </View>}
  </ScrollView>
 </SafeAreaView>;
}
const styles=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.cream},page:{padding:20,paddingBottom:52,gap:15},
 back:{flexDirection:'row',gap:6,alignItems:'center',minHeight:42},
 backText:{fontFamily:fonts.bodySemibold,color:colors.navy,fontSize:14},
 title:{fontFamily:fonts.display,fontSize:38,lineHeight:43,color:colors.navyDeep},
 card:{padding:18,gap:12,borderRadius:radius.lg,borderWidth:1,borderColor:colors.line,backgroundColor:colors.creamElevated},
 intro:{fontFamily:fonts.body,fontSize:14,lineHeight:22,color:colors.inkSoft},
 label:{fontFamily:fonts.bodySemibold,fontSize:13,color:colors.navy},
 input:{minHeight:49,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:colors.line,backgroundColor:colors.white,fontFamily:fonts.body,fontSize:14,color:colors.ink},
 notes:{minHeight:75,paddingTop:12,textAlignVertical:'top'},
 heading:{fontFamily:fonts.heading,fontSize:27,lineHeight:31,color:colors.navyDeep},
 contact:{padding:14,gap:12,flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:colors.line,borderRadius:16,backgroundColor:colors.creamElevated},
 contactName:{fontFamily:fonts.bodyBold,fontSize:14,color:colors.navyDeep},
 small:{fontFamily:fonts.body,fontSize:12,lineHeight:17,color:colors.inkSoft},
 phone:{fontFamily:fonts.bodySemibold,fontSize:13,color:colors.navy,textDecorationLine:'underline'},
 warning:{fontFamily:fonts.bodySemibold,fontSize:12,lineHeight:20,color:colors.danger},
});
