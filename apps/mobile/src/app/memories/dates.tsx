import { SectionFormation } from '@/components/emaus/formation';
import { EditorialHero } from '@/components/emaus/editorial-hero';
import { useCallback, useEffect, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { PrimaryButton } from '@/components/emaus/primary-button';
import { getActiveJourneySummary } from '@/data/repositories/journey-repository';
import { enqueueSync } from '@/data/repositories/sync-repository';
import { useSyncStatus } from '@/services/sync/sync-provider';
import { useSecurity } from '@/services/security/security-provider';
import { setSpecialDateNotifications } from '@/data/repositories/notification-repository';
import { rebuildNotificationSchedule } from '@/services/notifications/notification-service';
import { colors, fonts, radius } from '@/design/tokens';

type DateEntry = {id:string;type:string;date:string;label:string|null;notify:number};
const options = [
  {value:'birthday',label:'Cumpleaños'},
  {value:'death_anniversary',label:'Aniversario de fallecimiento'},
  {value:'anniversary',label:'Fecha especial'},
] as const;
type Kind = typeof options[number]['value'];

function validDate(value:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T12:00:00');
 return !Number.isNaN(d.getTime()) && d.getFullYear()===Number(value.slice(0,4)) &&
  d.getMonth()+1===Number(value.slice(5,7))&&d.getDate()===Number(value.slice(8,10));
}
export default function ImportantDatesScreen(){
 const db=useSQLiteContext();
 const sync=useSyncStatus();
 const security=useSecurity();
 const [lovedOneId,setLovedOneId]=useState<string|null>(null);
 const [type,setType]=useState<Kind>('birthday');
 const [date,setDate]=useState('');
 const [label,setLabel]=useState('');
 const [notify,setNotify]=useState(false);
 const [rows,setRows]=useState<DateEntry[]>([]);
 const [saving,setSaving]=useState(false);
 const refresh = useCallback(async () => {
  const j=await getActiveJourneySummary(db);
  setLovedOneId(j?.lovedOneId??null);
  if(j){
   const results=await db.getAllAsync<DateEntry>(
    'SELECT id,type,date,label,notify FROM special_dates WHERE loved_one_id = ? AND deleted_at IS NULL ORDER BY date ASC',
    j.lovedOneId);
   setRows(results);
  }
 }, [db]);
 useEffect(()=>{const timer=setTimeout(()=>{void refresh();},0);return ()=>clearTimeout(timer);},[refresh]);
 async function save(){
  if(!lovedOneId){Alert.alert('Sin recorrido','Completa primero el inicio de EMAÚS.');return;}
  if(!validDate(date)){Alert.alert('Fecha incorrecta','Escribe una fecha real como AAAA-MM-DD.');return;}
  setSaving(true);
  try{
   const owner=await db.getFirstAsync<{id:string}>('SELECT id FROM profiles LIMIT 1');
   if(!owner)throw new Error('Perfil inexistente');
   const now=new Date().toISOString();
   const id=Crypto.randomUUID();
   await db.withTransactionAsync(async()=>{
    await db.runAsync('INSERT INTO special_dates (id,owner_id,loved_one_id,type,date,label,notify,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
      id,owner.id,lovedOneId,type,date,label.trim()||null,notify?1:0,now,now);
    await enqueueSync(db,owner.id,'special_dates',id,'insert',{id});
   });
   void sync.syncNow().catch(()=>undefined);
   setDate('');setLabel('');
   await refresh();
   if (notify) {
     await setSpecialDateNotifications(db, true);
   }
   const outcome = notify
     ? await security.runWithPermissionDialog(() => rebuildNotificationSchedule(db, { requestPermission: true }))
     : await rebuildNotificationSchedule(db, { requestPermission: false });
   Alert.alert('Fecha guardada', notify
     ? outcome.permission.granted
       ? 'La fecha quedó registrada y su recordatorio anual fue programado.'
       : 'La fecha quedó registrada, pero Android todavía no autorizó las notificaciones.'
     : 'La fecha quedó guardada en tu dispositivo.');
  }catch{Alert.alert('Error','No se pudo guardar la fecha.');}
  finally{setSaving(false);}
 }
 async function remove(id:string){
  Alert.alert('Eliminar fecha','¿Eliminar esta fecha de tu registro?',[
   {text:'Cancelar',style:'cancel'},
   {text:'Eliminar',style:'destructive',onPress:async()=>{
    const owner=await db.getFirstAsync<{id:string}>('SELECT id FROM profiles LIMIT 1');
    if(!owner)return;
    const now=new Date().toISOString();
    await db.withTransactionAsync(async()=>{
      await db.runAsync('UPDATE special_dates SET deleted_at=?,updated_at=? WHERE id=?',now,now,id);
      await enqueueSync(db,owner.id,'special_dates',id,'delete',{id});
    });
    void sync.syncNow().catch(()=>undefined);
    await refresh();
    await rebuildNotificationSchedule(db,{requestPermission:false});
   }}
  ]);
 }
 return <SafeAreaView style={styles.safe}>
  <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
   <Pressable accessibilityRole="button" style={styles.back} onPress={()=>router.back()}>
    <Ionicons name="chevron-back" size={24} color={colors.navy}/>
    <Text style={styles.backLabel}>Volver</Text>
   </Pressable>
   <EditorialHero compact variant="memory" title="Fechas importantes" subtitle="Conserva los días que tienen un significado especial para ti." />
   <View style={styles.card}>
    <Text style={styles.label}>¿Qué fecha deseas recordar?</Text>
    <View style={styles.options}>
     {options.map(opt=><Pressable key={opt.value} accessibilityRole="button"
       onPress={()=>setType(opt.value)} style={[styles.chip,type===opt.value&&styles.selected]}>
       <Text style={[styles.chipText,type===opt.value&&styles.selectedText]}>{opt.label}</Text>
      </Pressable>)}
    </View>
    <Text style={styles.label}>Fecha · AAAA-MM-DD</Text>
    <TextInput value={date} onChangeText={setDate} placeholder="2026-10-07" keyboardType="numbers-and-punctuation" maxLength={10} style={styles.input} accessibilityLabel="Fecha importante" />
    <Text style={styles.label}>Cómo quieres llamarla (opcional)</Text>
    <TextInput value={label} onChangeText={setLabel} placeholder="Por ejemplo, nuestro aniversario" style={styles.input}/>
    <View style={styles.toggle}>
     <View style={{flex:1}}>
      <Text style={styles.label}>Quiero un recordatorio</Text>
      <Text style={styles.help}>Si lo activas, recibirás un recordatorio discreto una vez al año. Puedes desactivarlo en Notificaciones.</Text>
     </View>
     <Switch value={notify} onValueChange={setNotify} accessibilityLabel="Recordatorio deseado" trackColor={{true:colors.gold}}/>
    </View>
    <PrimaryButton label={saving?'Guardando…':'Guardar fecha'} onPress={save} disabled={saving}/>
   </View>
   <Text style={styles.heading}>Mis fechas guardadas</Text>
   {rows.length===0 ? <Text style={styles.empty}>Todavía no hay fechas guardadas.</Text> :
     rows.map(r=><View key={r.id} style={styles.entry}>
      <Ionicons name="calendar-outline" color={colors.goldDeep} size={23}/>
      <View style={{flex:1}}>
       <Text style={styles.entryTitle}>{r.label||options.find(o=>o.value===r.type)?.label||'Fecha especial'}</Text>
       <Text style={styles.entryDate}>{r.date}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Eliminar fecha" onPress={()=>remove(r.id)}>
       <Ionicons name="trash-outline" color={colors.danger} size={20}/>
      </Pressable>
     </View>)}

<SectionFormation section="dates" />
</ScrollView>
 </SafeAreaView>;
}
const styles=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.cream},page:{padding:20,paddingBottom:48,gap:15},
 back:{flexDirection:'row',gap:5,alignItems:'center',minHeight:40},
 backLabel:{fontFamily:fonts.bodySemibold,color:colors.navy,fontSize:14},
 title:{fontFamily:fonts.display,color:colors.navyDeep,fontSize:37,lineHeight:42},
 intro:{fontFamily:fonts.body,color:colors.inkSoft,fontSize:14,lineHeight:21},
 card:{padding:17,borderRadius:radius.lg,borderWidth:1,borderColor:colors.line,backgroundColor:colors.creamElevated,gap:10},
 label:{fontFamily:fonts.bodySemibold,color:colors.navy,fontSize:13},
 input:{minHeight:49,borderWidth:1,borderColor:colors.line,borderRadius:12,backgroundColor:colors.white,paddingHorizontal:12,fontFamily:fonts.body,fontSize:14,color:colors.ink},
 options:{flexDirection:'row',flexWrap:'wrap',gap:7},
 chip:{borderRadius:radius.pill,borderWidth:1,borderColor:colors.line,paddingVertical:9,paddingHorizontal:11},
 selected:{backgroundColor:colors.navy,borderColor:colors.navy},
 chipText:{fontFamily:fonts.bodySemibold,color:colors.navy,fontSize:12},
 selectedText:{color:colors.white},
 toggle:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:7},
 help:{fontFamily:fonts.body,fontSize:12,lineHeight:17,color:colors.inkSoft},
 heading:{fontFamily:fonts.heading,color:colors.navyDeep,fontSize:26},
 empty:{fontFamily:fonts.body,color:colors.inkSoft,fontSize:13},
 entry:{backgroundColor:colors.creamElevated,borderRadius:16,borderWidth:1,borderColor:colors.line,padding:14,gap:12,flexDirection:'row',alignItems:'center'},
 entryTitle:{fontFamily:fonts.bodyBold,color:colors.navyDeep,fontSize:13},
 entryDate:{fontFamily:fonts.body,color:colors.inkSoft,fontSize:12,marginTop:4},
});
