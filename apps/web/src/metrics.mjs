import {createClient} from '@supabase/supabase-js';
const key='emaus.metrics.consent.v1',prefix='emaus.metrics.once.';
const client=__EMAUS_KEY__?createClient(__EMAUS_URL__,__EMAUS_KEY__,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'emaus.metrics.no-session'}}):null;
const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function optedIn(){try{return localStorage.getItem(key)==='yes'}catch{return false}}
const running=new Set();
export async function metric(name){if(!client||!optedIn()||!['visit','download','today','journey','pray','memories','journal','me','formation'].includes(name))return;
 try{const k=prefix+day()+'.'+name;if(running.has(k))return;let state=JSON.parse(sessionStorage.getItem(k)||'null');if(state?.sent)return;if(!state){state={id:crypto.randomUUID(),sent:false};sessionStorage.setItem(k,JSON.stringify(state))}running.add(k);try{const {error}=await client.rpc('emaus_usage_event',{p_platform:'web',p_metric:name,p_nonce:state.id});if(!error&&optedIn())sessionStorage.setItem(k,JSON.stringify({...state,sent:true}))}finally{running.delete(k)}}catch{}
}
export function metricsControl(container,onAllow){if(!container)return;container.replaceChildren();const p=document.createElement('p');p.className='muted';p.textContent='Estadísticas opcionales: solo contamos visitas y secciones de forma agregada, sin nombres, cuentas, textos, fotos ni oraciones. Puedes cambiar tu elección en cualquier momento.';const b=document.createElement('button');b.type='button';b.className='btn secondary';b.textContent=optedIn()?'Desactivar estadísticas':'Permitir estadísticas anónimas';b.addEventListener('click',()=>{try{const yes=!optedIn();localStorage.setItem(key,yes?'yes':'no');if(!yes){for(const k of Object.keys(sessionStorage))if(k.startsWith(prefix))sessionStorage.removeItem(k)}metricsControl(container,onAllow);if(yes)onAllow?.()}catch{}});container.append(p,b)}
export function trackView(page,sub){void metric('visit');void metric(sub?.startsWith('faith')?'formation':page)}
