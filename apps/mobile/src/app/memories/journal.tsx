import { SectionFormation } from '@/components/emaus/formation';
import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, radius, spacing, typeScale } from '@/design/tokens';
import { PrimaryButton } from '@/components/emaus/primary-button';

type Entry = { id: number; body: string; created_at: string };
export default function JournalScreen() {
  const db = useSQLiteContext();
  const [owner, setOwner] = useState<string | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [body, setBody] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const scroll = useRef<ScrollView>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      const profile = await db.getFirstAsync<{id: string}>('SELECT id FROM profiles LIMIT 1');
      if (!profile) throw new Error('Perfil no disponible');
      const rows = await db.getAllAsync<Entry>('SELECT id,body,created_at FROM journal_entries_local WHERE owner_id=? ORDER BY created_at DESC,id DESC', profile.id);
      if (active) { setEntries(rows); setOwner(profile.id); setError(''); }
    }
    load().catch(() => { if (active) setError('No pudimos abrir el diario.'); });
    return () => { active = false; };
  }, [db, attempt]);
  async function save() {
    if (!owner || pending.current || !body.trim()) return;
    pending.current = true; setBusy(true); setError('');
    try {
      if (editing === null) await db.runAsync('INSERT INTO journal_entries_local(owner_id,body,created_at) VALUES (?,?,?)',owner,body.trim(),new Date().toISOString());
      else await db.runAsync('UPDATE journal_entries_local SET body=? WHERE id=? AND owner_id=?',body.trim(),editing,owner);
      setBody(''); setEditing(null);
      setEntries(await db.getAllAsync<Entry>('SELECT id,body,created_at FROM journal_entries_local WHERE owner_id=? ORDER BY created_at DESC,id DESC',owner));
    } catch { setError('No pudimos completar la operación. Revisa el diario antes de volver a guardar.'); }
    finally { pending.current = false; setBusy(false); }
  }
  function remove(id: number) {
    if (!owner || pending.current) return;
    Alert.alert('Eliminar entrada','Esta acción no se puede deshacer.',[
      {text:'Cancelar',style:'cancel'},
      {text:'Eliminar',style:'destructive',onPress:async () => {
        if (pending.current) return;
        pending.current = true; setBusy(true);
        try {
          await db.runAsync('DELETE FROM journal_entries_local WHERE id=? AND owner_id=?',id,owner);
          setEntries(old=>old.filter(e=>e.id!==id));
          if(editing===id){setEditing(null);setBody('');}
        } catch { setError('No pudimos eliminar la entrada.'); }
        finally {pending.current=false;setBusy(false);}
      }}
    ]);
  }
  return <SafeAreaView style={s.safe}><ScrollView ref={scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <Pressable accessibilityRole="button" onPress={()=>router.back()} style={s.action}><Text style={s.body}>‹ Volver</Text></Pressable>
    <Text accessibilityRole="header" style={s.title}>Diario del corazón</Text>
    <Text style={s.body}>¿Qué necesitas expresar hoy? No tienes que encontrar las palabras perfectas. Este diario permanece en este dispositivo y no se sincroniza ni se incluye en la exportación general.</Text>
    {!!error && <Text accessibilityRole="alert" style={s.body}>{error}</Text>}
    {!owner && !!error && <PrimaryButton label="Reintentar" onPress={()=>setAttempt(a=>a+1)}/>}
    <TextInput accessibilityLabel="Entrada del diario" multiline maxLength={20000} editable={!!owner&&!busy} textAlignVertical="top" placeholder="Hoy llevo en mi corazón…" placeholderTextColor={colors.inkSoft} value={body} onChangeText={setBody} style={s.input}/>
    <PrimaryButton label={editing===null?'Guardar entrada':'Guardar cambios'} disabled={!owner||busy||!body.trim()} onPress={save}/>
    {editing!==null&&<PrimaryButton label="Cancelar edición" disabled={busy} onPress={()=>{setEditing(null);setBody('');}}/>}
    {entries.map(e=><View key={e.id} style={s.card}><Text style={s.body}>{new Date(e.created_at).toLocaleDateString('es-CO')}</Text><Text style={s.body}>{e.body}</Text><Pressable disabled={busy} accessibilityRole="button" style={s.action} onPress={()=>{setEditing(e.id);setBody(e.body);scroll.current?.scrollTo({y:0,animated:true});}}><Text style={s.body}>Editar</Text></Pressable><Pressable disabled={busy} accessibilityRole="button" style={s.action} onPress={()=>remove(e.id)}><Text style={s.body}>Eliminar</Text></Pressable></View>)}

<SectionFormation section="journal" />
</ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:colors.cream},content:{padding:spacing.lg,gap:spacing.md},title:{fontSize:typeScale.title,fontFamily:fonts.display,color:colors.navyDeep},body:{fontFamily:fonts.body,fontSize:typeScale.body,lineHeight:26,color:colors.ink},action:{minHeight:48,justifyContent:'center'},card:{padding:spacing.md,borderRadius:radius.lg,backgroundColor:colors.creamElevated,gap:spacing.sm},input:{minHeight:180,padding:spacing.md,borderRadius:radius.lg,borderWidth:1,borderColor:colors.line,backgroundColor:colors.creamElevated,color:colors.ink,fontFamily:fonts.body,fontSize:typeScale.body}});
