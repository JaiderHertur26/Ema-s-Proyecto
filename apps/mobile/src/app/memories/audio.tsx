import { EditorialHero } from '@/components/emaus/editorial-hero';
import { useEffect, useRef, useState } from 'react';
import { AudioPlayer, createAudioPlayer, getRecordingPermissionsAsync, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { PrimaryButton } from '@/components/emaus/primary-button';
import { getActiveJourneySummary } from '@/data/repositories/journey-repository';
import { enqueueSync } from '@/data/repositories/sync-repository';
import { getLocalIdentityProfile } from '@/data/repositories/profile-repository';
import { getMemoryById } from '@/data/repositories/memory-repository';
import { ensureMemoryAudioCached } from '@/services/media/cloud-audio-storage';
import { useSyncStatus } from '@/services/sync/sync-provider';
import { useSecurity } from '@/services/security/security-provider';
import { colors, fonts, radius } from '@/design/tokens';

type AudioRecord = {id:string; title:string|null; media_uri:string|null; media_object_path:string|null; created_at:string};

export default function AudioMemoriesScreen(){
 const db=useSQLiteContext();
 const sync=useSyncStatus();
 const security=useSecurity();
 const recorder=useAudioRecorder(RecordingPresets.HIGH_QUALITY);
 const state=useAudioRecorderState(recorder);
 const player=useRef<AudioPlayer|null>(null);
 const [active,setActive]=useState<string|null>(null);
 const [lovedOneId,setLovedOneId]=useState<string|null>(null);
 const [records,setRecords]=useState<AudioRecord[]>([]);
 const [name,setName]=useState('');
 const [saving,setSaving]=useState(false);
 const [starting,setStarting]=useState(false);
 const startingRef=useRef(false);

 useEffect(()=>{
  let mounted=true;
  async function load(){
   const journey=await getActiveJourneySummary(db);
   if(!mounted)return;
   setLovedOneId(journey?.lovedOneId??null);
   if(journey){
    const all=await db.getAllAsync<AudioRecord>(
     "SELECT id,title,media_uri,media_object_path,created_at FROM memories WHERE loved_one_id=? AND type='audio' AND deleted_at IS NULL ORDER BY created_at DESC",
     journey.lovedOneId);
    if(mounted)setRecords(all);
   }
  }
  void load();
  return ()=>{mounted=false;player.current?.remove();player.current=null;};
 },[db]);

 async function refresh(id:string){
  const all=await db.getAllAsync<AudioRecord>(
   "SELECT id,title,media_uri,media_object_path,created_at FROM memories WHERE loved_one_id=? AND type='audio' AND deleted_at IS NULL ORDER BY created_at DESC",
   id);
  setRecords(all);
 }
 async function start(){
  if(!lovedOneId){Alert.alert('Falta el recorrido','Completa primero el inicio de EMAÚS.');return;}
  if(startingRef.current||saving||state.isRecording)return;
  startingRef.current=true;
  setStarting(true);
  try{
   // No volver a abrir el diálogo del sistema cuando ya existe autorización.
   let permission=await getRecordingPermissionsAsync();
   if(!permission.granted){
    // La pantalla no debe desmontarse mientras Android pide permiso.
    permission=await security.runWithPermissionDialog(requestRecordingPermissionsAsync);
   }
   if(!permission.granted){
    Alert.alert('Micrófono no autorizado','Solo se solicita permiso cuando tú decides grabar. Puedes autorizarlo desde los ajustes de Android.');
    return;
   }
   player.current?.pause();
   setActive(null);
   await setAudioModeAsync({allowsRecording:true,playsInSilentMode:true});
   await recorder.prepareToRecordAsync();
   await recorder.record();
  }catch(e){
   Alert.alert('No se pudo grabar',e instanceof Error?e.message:'Comprueba los permisos.');
  }finally{
   startingRef.current=false;
   setStarting(false);
  }
 }
 async function stop(){
  if(saving||!lovedOneId)return;
  setSaving(true);
  try{
   await recorder.stop();
   // Recuperar la salida normal de audio, especialmente en iOS.
   await setAudioModeAsync({allowsRecording:false,playsInSilentMode:true}).catch((error)=>{
    console.warn('EMAÚS: no se pudo restaurar la salida de audio',error);
   });
   const uri=recorder.uri;
   if(!uri)throw new Error('La grabación no generó un archivo.');
   const owner=await db.getFirstAsync<{id:string}>('SELECT id FROM profiles LIMIT 1');
   if(!owner)throw new Error('No existe perfil local.');
   const id=Crypto.randomUUID();
   const persistent=new File(Paths.document,'emaus-audio-'+id+'.m4a');
   await new File(uri).copy(persistent);
   const now=new Date().toISOString();
   await db.withTransactionAsync(async()=>{
    await db.runAsync(
     "INSERT INTO memories (id,owner_id,loved_one_id,type,title,media_uri,media_mime_type,media_size_bytes,category,created_at,updated_at) VALUES (?,?,?,'audio',?,?,?,?,'audio',?,?)",
     id,owner.id,lovedOneId,name.trim()||'Mi recuerdo en voz',persistent.uri,'audio/mp4',persistent.size,now,now);
    await enqueueSync(db,owner.id,'memories',id,'insert',{id});
   });
   setName('');
   await refresh(lovedOneId);
   void sync.syncNow().catch(()=>undefined);
   Alert.alert('Audio guardado','Se guardó localmente. Se intentará respaldar cuando exista una conexión segura.');
  }catch(e){Alert.alert('No se pudo guardar el audio',e instanceof Error?e.message:'Inténtalo nuevamente.');}
  finally{setSaving(false);}
 }
 async function playback(item:AudioRecord){
  try{
   if(active===item.id){player.current?.pause();setActive(null);return;}
   const identity=await getLocalIdentityProfile(db);
   const memory=await getMemoryById(db,item.id);
   if(!memory)throw new Error('No se encontró este recuerdo.');
   const uri=memory.mediaUri && new File(memory.mediaUri).exists
     ? memory.mediaUri
     : identity.remoteUserId
       ? await ensureMemoryAudioCached(db,memory,identity.remoteUserId)
       : null;
   if(!uri)throw new Error('El archivo no está disponible. Comprueba el respaldo seguro.');
   player.current?.remove();
   await setAudioModeAsync({allowsRecording:false,playsInSilentMode:true});
   const instance=createAudioPlayer({uri});
   instance.addListener('playbackStatusUpdate',(status)=>{
    if(status.didJustFinish){
     setActive(current=>current===item.id?null:current);
    }
   });
   player.current=instance;
   instance.play();
   setActive(item.id);
  }catch(e){
   Alert.alert('No se puede reproducir',e instanceof Error?e.message:'No se encontró el audio.');
  }
 }
 function remove(item:AudioRecord){
  Alert.alert('Eliminar audio','¿Quieres eliminar este audio de tu recuerdo?',[
   {text:'Cancelar',style:'cancel'},
   {text:'Eliminar',style:'destructive',onPress:async()=>{
    player.current?.pause();
    setActive(current=>current===item.id?null:current);
    const owner=await db.getFirstAsync<{id:string}>('SELECT id FROM profiles LIMIT 1');
    if(!owner)return;
    const now=new Date().toISOString();
    await db.withTransactionAsync(async()=>{
      await db.runAsync("UPDATE memories SET deleted_at=?,updated_at=? WHERE id=?",now,now,item.id);
      await enqueueSync(db,owner.id,'memories',item.id,'delete',{id:item.id});
    });
    void sync.syncNow().catch(()=>undefined);
    if(lovedOneId)await refresh(lovedOneId);
   }}
  ]);
 }
 return <SafeAreaView style={styles.safe}>
  <ScrollView contentContainerStyle={styles.page}>
   <Pressable accessibilityRole="button" style={styles.back} onPress={()=>router.back()}>
    <Ionicons name="chevron-back" size={24} color={colors.navy}/><Text style={styles.backText}>Recuerdos</Text>
   </Pressable>
   <EditorialHero compact variant="memory" title="Mis recuerdos en voz" subtitle="Guarda tu voz cuando te sientas preparado. No hay prisa." />
   <View style={styles.card}>
    <Text style={styles.label}>Nombre del audio</Text>
    <TextInput value={name} onChangeText={setName} placeholder="Una historia que quiero contar" style={styles.input} accessibilityLabel="Nombre del audio" />
    <View style={styles.recordState}>
     <Ionicons name={state.isRecording?'radio-button-on':'mic-outline'} color={state.isRecording?colors.danger:colors.navy} size={29}/>
     <Text style={styles.stateText}>{state.isRecording?'Grabando… '+Math.round(state.durationMillis/1000)+' s':'El micrófono se activará únicamente al pulsar Grabar.'}</Text>
    </View>
    {state.isRecording?
     <PrimaryButton label={saving?'Guardando…':'Detener y guardar audio'} onPress={stop} disabled={saving}/>:
     <PrimaryButton label={starting?'Preparando micrófono…':'Grabar mi voz'} onPress={start} disabled={saving||starting}/>}
    <Text style={styles.note}>Se guardan en el dispositivo y entran a la cola de respaldo privado. Consulta Para mí para verificar que el respaldo esté al día.</Text>
   </View>
   <Text style={styles.heading}>Audios guardados</Text>
   {records.length===0?<Text style={styles.intro}>Aún no has grabado recuerdos en voz.</Text>:
    records.map(item=><View key={item.id} style={styles.record}>
      <Pressable accessibilityRole="button" onPress={()=>{void playback(item);}} style={styles.play}>
       <Ionicons name={active===item.id?'pause':'play'} color={colors.white} size={21}/>
      </Pressable>
      <View style={{flex:1}}>
       <Text style={styles.recordName}>{item.title||'Recuerdo en voz'}</Text>
       <Text style={styles.dateText}>{new Date(item.created_at).toLocaleDateString('es-CO')}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Eliminar audio" onPress={()=>remove(item)}>
       <Ionicons name="trash-outline" size={20} color={colors.danger}/>
      </Pressable>
     </View>)}
  </ScrollView>
 </SafeAreaView>;
}
const styles=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.cream},page:{padding:20,paddingBottom:48,gap:16},
 back:{flexDirection:'row',minHeight:42,alignItems:'center',gap:5},
 backText:{fontFamily:fonts.bodySemibold,fontSize:14,color:colors.navy},
 title:{fontFamily:fonts.display,fontSize:38,lineHeight:43,color:colors.navyDeep},
 intro:{fontFamily:fonts.body,fontSize:14,lineHeight:21,color:colors.inkSoft},
 card:{borderRadius:radius.lg,padding:18,backgroundColor:colors.creamElevated,borderColor:colors.line,borderWidth:1,gap:13},
 label:{fontFamily:fonts.bodySemibold,fontSize:13,color:colors.navy},
 input:{height:50,borderWidth:1,borderColor:colors.line,borderRadius:12,paddingHorizontal:12,backgroundColor:colors.white,fontFamily:fonts.body,fontSize:14,color:colors.ink},
 recordState:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10},
 stateText:{flex:1,fontFamily:fonts.bodyMedium,fontSize:13,lineHeight:19,color:colors.inkSoft},
 note:{fontFamily:fonts.body,fontSize:12,lineHeight:19,color:colors.inkSoft},
 heading:{fontFamily:fonts.heading,fontSize:26,color:colors.navyDeep},
 record:{padding:13,flexDirection:'row',alignItems:'center',gap:12,backgroundColor:colors.creamElevated,borderColor:colors.line,borderWidth:1,borderRadius:16},
 play:{width:45,height:45,borderRadius:23,backgroundColor:colors.navy,alignItems:'center',justifyContent:'center'},
 recordName:{fontFamily:fonts.bodyBold,color:colors.navyDeep,fontSize:13},
 dateText:{fontFamily:fonts.body,color:colors.inkSoft,fontSize:12,marginTop:3},
});
