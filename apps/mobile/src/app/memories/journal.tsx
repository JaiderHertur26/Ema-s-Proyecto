import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing, typeScale } from '@/design/tokens';
import { PrimaryButton } from '@/components/emaus/primary-button';
type Entry={id:number;body:string;created_at:string};
export default function JournalScreen(){
 const db=useSQLiteContext();
 const [entries,setEntries]=useState<Entry[]>([]);
 const [body,setBody]=useState('');
 const [editing,setEditing]=useState<number|null>(null);
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 useEffect(()=>{let active=true;async function load(){await db.execAsync('CREATE TABLE IF NOT EXISTS local_journal (id INTEGER PRIMARY KEY, body TEXT NOT NULL, created_at TEXT NOT NULL)');const rows=await db.getAllAsync<Entry>('SELECT * FROM local_journal ORDER BY created_at DESC');if(active){setEntries(rows);setReady(true);}}load().catch(()=>{if(active)setError('No pudimos abrir el diario.');});return()=>{active=false;};},[db]);
 async function save(){if(!ready||busy||!body.trim())return;setBusy(true);setError('');try{if(editing===null)await db.runAsync('INSERT INTO local_journal (body,created_at) VALUES (?,?)',body.trim(),new Date().toISOString());else await db.runAsync('UPDATE local_journal SET body=? WHERE id=?',body.trim(),editing);setEntries(await db.getAllAsync<Entry>('SELECT * FROM local_journal ORDER BY created_at DESC'));setBody('');setEditing(null);}catch{setError('No pudimos guardar. Tu texto sigue aquí.');}finally{setBusy(false);}}
 function remove(id:number){Alert.alert('Eliminar entrada','Esta acción no se puede deshacer.',[{text:'Cancelar',style:'cancel'},{text:'Eliminar',style:'destructive',onPress:()=>{db.runAsync('DELETE FROM local_journal WHERE id=?',id).then(()=>{setEntries(old=>old.filter(e=>e.id!==id));if(editing===id){setEditing(null);setBody('');}}).catch(()=>setError('No pudimos eliminar la entrada.'));}}]);}
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
 <Pressable accessibilityRole="button" onPress={()=>router.back()} style={s.action}><Text style={s.body}>‹ Volver</Text></Pressable>
 <Text accessibilityRole="header" style={s.title}>Diario del corazón</Text><Text style={s.body}>¿Qué necesitas expresar hoy? No tienes que encontrar las palabras perfectas. Este diario permanece en este dispositivo y no se sincroniza.</Text>
 <TextInput accessibilityLabel="Entrada del diario" multiline textAlignVertical="top" placeholder="Hoy llevo en mi corazón…" placeholderTextColor={colors.inkSoft} value={body} onChangeText={setBody} style={s.input}/>
 <PrimaryButton label={editing===null?'Guardar entrada':'Guardar cambios'} disabled={!ready||busy||!body.trim()} onPress={save}/>
 {editing!==null&&<PrimaryButton label="Cancelar edición" onPress={()=>{setEditing(null);setBody('');}}/>}
 {!!error&&<Text accessibilityRole="alert" style={s.body}>{error}</Text>}
 {entries.map(e=><View key={e.id} style={s.card}><Text style={s.body}>{new Date(e.created_at).toLocaleDateString('es-CO')}</Text><Text style={s.body}>{e.body}</Text><Pressable accessibilityRole="button" style={s.action} onPress={()=>{setEditing(e.id);setBody(e.body);}}><Text style={s.body}>Editar</Text></Pressable><Pressable accessibilityRole="button" style={s.action} onPress={()=>remove(e.id)}><Text style={s.body}>Eliminar</Text></Pressable></View>)}
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:colors.cream},content:{padding:spacing.lg,gap:spacing.md},title:{fontSize:typeScale.title,fontFamily:'serif',fontWeight:'700',color:colors.navyDeep},body:{fontSize:typeScale.body,lineHeight:26,color:colors.ink},action:{minHeight:48,justifyContent:'center'},card:{padding:spacing.md,borderRadius:radius.lg,backgroundColor:colors.creamElevated,gap:spacing.sm},input:{minHeight:180,padding:spacing.md,borderRadius:radius.lg,borderWidth:1,borderColor:colors.line,backgroundColor:colors.creamElevated,color:colors.ink,fontSize:typeScale.body}});
