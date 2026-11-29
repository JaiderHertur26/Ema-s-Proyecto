import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { supabaseConfig } from '@/config/supabase';
export type Metric = 'visit'|'today'|'journey'|'pray'|'memories'|'journal'|'me'|'formation';
const consentKey='emaus.metrics.consent.v1', dayKey='emaus.metrics.day.v1';
const listeners=new Set<()=>void>();
let enabled=false,ready=false,queue=Promise.resolve(),init:Promise<void>|undefined;
export function initializeMetrics(){return init??=(async()=>{try{enabled=(await SecureStore.getItemAsync(consentKey))==='yes'}catch{enabled=false}finally{ready=true;listeners.forEach(fn=>fn())}})()}
export function metricsSnapshot(){return ready?enabled:null}
export function subscribeMetrics(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn)}}
export async function changeMetrics(value:boolean){await initializeMetrics();if(!value){enabled=false;listeners.forEach(fn=>fn())}await SecureStore.setItemAsync(consentKey,value?'yes':'no');enabled=value;listeners.forEach(fn=>fn())}
export function routeMetric(path:string):Metric|null{
 const first=path.split('/').filter(Boolean)[0];if(!first)return null;
 if(first==='formation')return 'formation';
 if(path==='/memories/journal'||first==='journal')return 'journal';
 if(first==='prayer'||first==='pray')return 'pray';
 if(first==='settings'||first==='me')return 'me';
 if(first==='today'||first==='journey'||first==='memories')return first;
 return null;
}
function day(){const d=new Date(Date.now()-5*3600000);return d.toISOString().slice(0,10)}
type Ledger={day:string;events:Partial<Record<Metric,{nonce:string;sent:boolean}>>};
export function recordMetric(metric:Metric){
 queue=queue.catch(()=>undefined).then(async()=>{
  await initializeMetrics();if(!enabled||!supabaseConfig.isConfigured||supabaseConfig.url!=='https://xxcxmzawxsgmcdzzrcsh.supabase.co')return;
  const today=day();let ledger:Ledger={day:today,events:{}};
  try{const raw=await SecureStore.getItemAsync(dayKey);if(raw){const v=JSON.parse(raw) as Ledger;if(v.day===today&&v.events)ledger=v}}catch{}
  if(ledger.events[metric]?.sent||!enabled)return;
  const item=ledger.events[metric]??{nonce:Crypto.randomUUID(),sent:false};ledger.events[metric]=item;
  await SecureStore.setItemAsync(dayKey,JSON.stringify(ledger));if(!enabled)return;
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),10000);
  try{const response=await fetch(supabaseConfig.url+'/rest/v1/rpc/emaus_usage_event',{method:'POST',headers:{apikey:supabaseConfig.publishableKey,'Content-Type':'application/json'},body:JSON.stringify({p_platform:'android',p_metric:metric,p_nonce:item.nonce}),signal:controller.signal});if(response.ok){item.sent=true;await SecureStore.setItemAsync(dayKey,JSON.stringify(ledger))}}finally{clearTimeout(timeout)}
 }).catch(()=>undefined);return queue;
}
