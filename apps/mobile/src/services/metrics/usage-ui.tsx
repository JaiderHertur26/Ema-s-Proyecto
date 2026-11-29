import { useEffect,useSyncExternalStore,useState } from 'react';
import { AppState,StyleSheet,Switch,Text,View } from 'react-native';
import { usePathname } from 'expo-router';
import { colors,fonts,radius,spacing } from '@/design/tokens';
import { initializeMetrics,metricsSnapshot,subscribeMetrics,changeMetrics,recordMetric,routeMetric } from './usage';
export function UsageTracker(){
 const path=usePathname(),enabled=useSyncExternalStore(subscribeMetrics,metricsSnapshot);
 useEffect(()=>{void initializeMetrics()},[]);
 useEffect(()=>{if(!enabled)return;const track=()=>{if(AppState.currentState!=='active')return;const m=routeMetric(path);if(m){void recordMetric('visit');void recordMetric(m)}};track();const listener=AppState.addEventListener('change',s=>{if(s==='active')track()});const tick=setInterval(track,60000);return()=>{listener.remove();clearInterval(tick)}},[path,enabled]);
 return null;
}
export function UsageConsent(){
 const value=useSyncExternalStore(subscribeMetrics,metricsSnapshot),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 useEffect(()=>{void initializeMetrics()},[]);
 async function change(v:boolean){setBusy(true);setError(false);try{await changeMetrics(v)}catch{setError(true)}finally{setBusy(false)}}
 return <View style={s.card}><View style={s.row}><View style={s.copy}><Text style={s.title}>Estadísticas de uso voluntarias</Text><Text style={s.body}>Ayuda a conocer el alcance de EMAÚS. Solo contamos actividad diaria y secciones, sin nombres, cuentas, fotos, escritos ni oraciones. Puedes desactivar esta opción cuando quieras.</Text></View><Switch accessibilityLabel="Estadísticas de uso voluntarias" disabled={busy||value===null} value={value===true} onValueChange={v=>void change(v)}/></View>{error&&<Text accessibilityRole="alert" style={s.body}>No se pudo guardar tu elección. Inténtalo de nuevo.</Text>}</View>
}
const s=StyleSheet.create({card:{backgroundColor:colors.creamElevated,borderWidth:1,borderColor:colors.line,borderRadius:radius.lg,padding:spacing.md,gap:spacing.sm},row:{flexDirection:'row',alignItems:'center',gap:spacing.sm},copy:{flex:1},title:{fontFamily:fonts.bodySemibold,fontSize:15,color:colors.navyDeep,marginBottom:6},body:{fontFamily:fonts.body,fontSize:13,lineHeight:20,color:colors.inkSoft}});
