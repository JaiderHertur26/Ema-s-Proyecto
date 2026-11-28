import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing, typeScale } from '@/design/tokens';
import { PrimaryButton } from '@/components/emaus/primary-button';

type Contact = { id: number; name: string; phone: string; role: string };
export default function SupportScreen() {
 const db=useSQLiteContext();
 const [contacts,setContacts]=useState<Contact[]>([]);
 const [name,setName]=useState('');
 const [phone,setPhone]=useState('');
 const [role,setRole]=useState('');
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 useEffect(()=>{
  let active=true;
  async function load(){
   await db.execAsync('CREATE TABLE IF NOT EXISTS local_support_contacts (id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, role TEXT NOT NULL)');
   const rows=await db.getAllAsync<Contact>('SELECT * FROM local_support_contacts ORDER BY id DESC');
   if(active){setContacts(rows);setReady(true);}
  }
  load().catch(()=>{if(active)setError('No pudimos abrir tu red de apoyo.');});
  return ()=>{active=false;};
 },[db]);
 async function save(){
  if(!ready||busy||!name.trim()||!/^\+?[0-9]{5,15}$/.test(phone.trim()))return;
  setBusy(true);setError('');
  try{await db.runAsync('INSERT INTO local_support_contacts (name,phone,role) VALUES (?,?,?)',name.trim(),phone.trim(),role.trim());setContacts(await db.getAllAsync<Contact>('SELECT * FROM local_support_contacts ORDER BY id DESC'));setName('');setPhone('');setRole('');}catch{setError('No pudimos guardar el contacto.');}finally{setBusy(false);}
 }
 function remove(id:number){Alert.alert('Eliminar contacto','¿Deseas quitarlo de tu red de apoyo?',[{text:'Cancelar',style:'cancel'},{text:'Eliminar',style:'destructive',onPress:()=>{db.runAsync('DELETE FROM local_support_contacts WHERE id = ?',id).then(()=>setContacts(old=>old.filter(c=>c.id!==id))).catch(()=>setError('No pudimos eliminar el contacto.'));}}]);}
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
 <Pressable accessibilityRole="button" onPress={()=>router.back()} style={s.back}><Text style={s.body}>‹ Volver</Text></Pressable>
 <Text accessibilityRole="header" style={s.title}>Mi red de apoyo</Text>
 <Text style={s.body}>Puedes guardar personas de confianza, familiares, sacerdotes o profesionales. Los contactos se conservan localmente y no se envían mensajes automáticamente.</Text>
 {contacts.map(c=><View key={c.id} style={s.card}><Text style={s.title}>{c.name}</Text><Text style={s.body}>{c.role} · {c.phone}</Text><PrimaryButton label="Llamar" onPress={()=>{Linking.openURL('tel:'+c.phone).catch(()=>setError('No se pudo abrir el teléfono.'));}}/><Pressable accessibilityRole="button" onPress={()=>remove(c.id)} style={s.back}><Text style={s.body}>Eliminar contacto</Text></Pressable></View>)}
 <Text style={s.title}>Agregar persona</Text>
 <TextInput accessibilityLabel="Nombre" placeholder="Nombre" placeholderTextColor={colors.inkSoft} value={name} onChangeText={setName} style={s.input}/>
 <TextInput accessibilityLabel="Teléfono" placeholder="Teléfono con indicativo" placeholderTextColor={colors.inkSoft} keyboardType="phone-pad" value={phone} onChangeText={setPhone} style={s.input}/>
 <TextInput accessibilityLabel="Relación" placeholder="Relación o profesión" placeholderTextColor={colors.inkSoft} value={role} onChangeText={setRole} style={s.input}/>
 <PrimaryButton label="Guardar contacto" disabled={!ready||busy||!name.trim()||!/^\+?[0-9]{5,15}$/.test(phone.trim())} onPress={save}/>
 {!!error&&<Text accessibilityRole="alert" style={s.body}>{error}</Text>}
 <Text style={s.body}>Si estás en peligro inmediato, contacta los servicios de emergencia de tu localidad. EMAÚS no es un servicio de emergencias.</Text>
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:colors.cream},content:{padding:spacing.lg,gap:spacing.md},back:{minHeight:48,justifyContent:'center'},title:{fontSize:typeScale.title,fontFamily:'serif',fontWeight:'700',color:colors.navyDeep},body:{fontSize:typeScale.body,lineHeight:25,color:colors.ink},card:{padding:spacing.md,borderRadius:radius.lg,backgroundColor:colors.creamElevated,gap:spacing.sm},input:{minHeight:48,borderWidth:1,borderColor:colors.line,borderRadius:radius.md,padding:spacing.md,color:colors.ink,backgroundColor:colors.creamElevated}});
