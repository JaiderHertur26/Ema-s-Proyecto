import {createClient} from '@supabase/supabase-js';
import {journeyStageContent as stages} from './journey-content.ts';
import {escapeHtml as e,ownedMediaPath,hashBytes,validateBytes,requireOwner,asDate} from './secure.mjs';
import {unlockJournal,saveJournal,readJournal} from './journal.mjs';
const app=document.querySelector('#app');
const db=__EMAUS_KEY__?createClient(__EMAUS_URL__,__EMAUS_KEY__,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}}):null;
const icons={today:'<path d="M3 11 12 3l9 8v10H3z"/><path d="M9 21v-7h6v7"/>',journey:'<path d="M5 21c0-5 14-5 14-10S5 6 5 3"/><circle cx="5" cy="3" r="2"/><circle cx="5" cy="21" r="2"/>',pray:'<path d="M12 3v18M7 8h10"/><path d="M4 21h16"/>',memories:'<path d="M20.8 8.6c0 4.6-8.8 10-8.8 10s-8.8-5.4-8.8-10a5 5 0 0 1 8.8-3.2 5 5 0 0 1 8.8 3.2z"/>',journal:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18M12 8h5M12 12h5"/>',me:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',support:'<path d="M3 12h4l3-7 4 14 3-7h4"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',photo:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 18 6-6 4 4 4-5 4 5"/>',audio:'<path d="M3 12h2m2-4v8m4-12v16m4-13v10m4-7v4m2-2h1"/>',date:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',letter:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>'};
const ico=k=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">'+(icons[k]||icons.memories)+'</svg>';
const nav=[['today','Hoy'],['journey','Mi camino'],['pray','Orar'],['memories','Recuerdos'],['journal','Diario'],['me','Para mí']];
let page='today',sub='',user=null,account=null,notice='',tone='',busy=false,epoch=0,mediaURLs=new Set(),journalKey=null;
let journalRows=[];
const allowedTables={loved_ones:'id,name,relationship,death_date,created_at',grief_journeys:'id,loved_one_id,active,started_at,created_at',memories:'id,user_id,loved_one_id,type,title,content,media_object_path,media_mime_type,media_size_bytes,created_at',letters:'id,loved_one_id,body,prayer_body,created_at',prayer_logs:'id,prayer_type,offered_at,created_at',special_dates:'id,type,date,label,created_at',masses:'id,mass_date,parish,intention,created_at',support_contacts:'id,name,relationship,phone,support_type,created_at',emotional_checkins:'id,emotion,intensity,created_at'};
const prayers=[
['daily','Oración para hoy','Un momento sencillo ante Dios','Señor Jesús, camina conmigo en este día. Recibe en tu misericordia a quien amo y ayúdame a conservar la gratitud por su vida. Dame serenidad para lo que no puedo cambiar y esperanza para seguir viviendo. Amén.'],
['psalm','Salmo 23','El Señor es mi pastor','El Señor es mi pastor, nada me falta. Aunque camine por valle oscuro, nada temo, porque tú vas conmigo. Tu bondad y tu misericordia me acompañan todos los días de mi vida.'],
['simple','Cuando no sé qué decir','Una oración desde el silencio','Señor, tú sabes lo que siento. Quédate conmigo. Recibe a quien amo en tu misericordia. Amén.'],
['deceased','Por los difuntos','La oración de la Iglesia','Dales, Señor, el descanso eterno. Y brille para ellos la luz perpetua. Que las almas de los fieles difuntos, por la misericordia de Dios, descansen en paz. Amén.'],
['rosary','Santo Rosario','Caminar con María','Comienza con la señal de la cruz y el Credo. En cada misterio, medita un momento de la vida de Jesús; reza un Padrenuestro, diez Avemarías y un Gloria. Ofrece tu oración por tu ser querido. Termina con la Salve.'],
['novena','Novenario','Nueve días de oración y esperanza','Cada día: haz la señal de la cruz, lee un pasaje del Evangelio, ora por tu ser querido y termina con un Padrenuestro, un Avemaría y el descanso eterno. La oración no mide ni limita el tiempo del duelo.']];
const labels={mother:'Madre',father:'Padre',spouse:'Cónyuge',child:'Hijo o hija',sibling:'Hermano o hermana',grandparent:'Abuelo o abuela',family:'Familiar',friend:'Amigo o amiga',other:'Otra persona'};
const todayDate=()=>new Intl.DateTimeFormat('es-CO',{dateStyle:'full',timeZone:'America/Bogota'}).format(new Date());
const now=()=>new Date().toISOString();
const loved=()=>account?.loved_ones?.find(x=>x.id===account?.grief_journeys?.find(j=>j.active)?.loved_one_id)||account?.loved_ones?.[0];
const name=()=>loved()?.name||'tu ser querido';
const btn=(action,label,kind='')=>'<button type="button" class="btn '+kind+'" data-action="'+e(action)+'">'+e(label)+'</button>';
const heading=(eye,title,description)=>'<div class="page-head"><div class="eyebrow">'+e(eye)+'</div><h1>'+e(title)+'</h1><p>'+e(description)+'</p></div>';
const card=(icon,title,copy,action)=>'<button class="card link" data-action="'+e(action)+'">'+ico(icon)+'<h3>'+e(title)+'</h3><p>'+e(copy)+'</p><span class="arrow">Explorar →</span></button>';
const section=(title,copy='')=>'<div class="section-head"><h2>'+e(title)+'</h2><p>'+e(copy)+'</p></div>';
function report(msg,kind=''){notice=msg;tone=kind;render()}
function clearMedia(){for(const u of mediaURLs)URL.revokeObjectURL(u);mediaURLs.clear()}
function resetPrivate(){epoch++;clearMedia();account=null;journalKey=null;journalRows=[];user=null}
function go(p,s=''){clearMedia();notice='';page=nav.some(x=>x[0]===p)?p:'today';sub=s;render();window.scrollTo(0,0)}
function banner(title,copy,img){return '<div class="banner"><div class="copy"><h2>'+e(title)+'</h2><p>'+e(copy)+'</p></div><img src="/assets/'+e(img)+'" alt=""></div>'}
function today(){
 const hour=Number(new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:'America/Bogota'}).format(new Date()));
 const greeting=hour<12?'Buenos días':hour<18?'Buenas tardes':'Buenas noches';
 const image=hour<12?'today-morning.jpg':hour<18?'today-afternoon.jpg':'today-night.jpg';
 return '<section class="hero"><img src="/assets/'+image+'" alt=""><div class="hero-copy"><div class="eyebrow">'+e(greeting)+' · Caminar en la esperanza</div><h1>Hoy caminamos contigo.</h1><p>No tienes que recorrer todo el camino de una vez. Aquí encontrarás un lugar para recordar, orar y vivir este día a tu propio ritmo.</p>'+btn('go:journey','Continuar mi camino','gold')+'</div></section>'+section('Un lugar para cada momento','Elige lo que necesitas hoy.')+'<div class="grid">'+card('journey','Mi camino','Una palabra de esperanza para cada etapa del duelo.','go:journey')+card('pray','Orar un momento','Pon tu corazón delante de Dios.','go:pray')+card('memories','Guardar un recuerdo','La historia de quien amas tiene un lugar aquí.','go:memories')+card('journal','Mi diario privado','Escribe sin tener que explicar nada a nadie.','go:journal')+card('support','Un momento difícil','Encuentra apoyo y compañía cuando más lo necesitas.','support')+card('me','Cuidar de mí','Tu cuenta, tus preferencias y tus vínculos.','go:me')+'</div><div class="quote"><blockquote>«¿No ardía nuestro corazón mientras nos hablaba por el camino?»<small>Lucas 24,32</small></blockquote><p>EMAÚS nace de la certeza de que Jesús se acerca al corazón que sufre. No pretende apresurar el duelo ni reemplazar la compañía humana, sino ofrecer un camino de fe y memoria.</p></div>'
}
function journey(){
 if(sub&&stages[sub]){const s=stages[sub],replace=t=>String(t).replaceAll('{{name}}',name());return heading(s.eyebrow,replace(s.title),replace(s.intro))+'<article class="card reader"><div class="scripture">'+e(s.scripture)+'<div class="muted">'+e(s.reference)+'</div></div><h2>Una palabra para tu camino</h2><p>'+e(replace(s.reflection))+'</p><h2>Un pequeño paso</h2><p>'+e(replace(s.smallStep))+'</p><h2>Oremos</h2><p>'+e(replace(s.prayer))+'</p>'+btn('go:journey','Volver al camino','secondary')+'</article>'}
 return heading('Mi camino','La esperanza también se aprende caminando','No hay fechas obligatorias para sentirte mejor. Estas etapas son una guía, no una medida de tu duelo.')+banner('Cada historia tiene su ritmo','Puedes recorrer cualquier etapa, regresar a ella y detenerte donde lo necesites.','journey-hero-editorial-banner.jpg')+'<div class="grid two">'+Object.entries(stages).map(([key,s])=>card('journey',s.title,s.eyebrow,'stage:'+key)).join('')+'</div>'
}
function pray(){
 const p=prayers.find(x=>x[0]===sub);
 if(p)return heading('Orar',p[1],p[2])+'<article class="card reader"><div class="scripture">'+e(p[3])+'</div><div class="row section">'+btn('go:pray','Volver a las oraciones','secondary')+(user?btn('log:'+p[0],'Registrar esta oración'):'')+'</div></article>';
 return heading('Orar','La oración nos une','Encomendamos a nuestros seres queridos a la misericordia de Dios.')+banner('Orar por '+name(),'La fe no borra la ausencia; nos enseña a vivirla con esperanza.','pray-hero-editorial-banner.jpg')+'<div class="grid two">'+prayers.map(p=>card('pray',p[1],p[2],'prayer:'+p[0])).join('')+card('date','Santa Misa','Registra una intención y una fecha.','mass')+card('date','Fechas especiales','Conserva tus fechas significativas.','dates')+'</div>'
}
function loginBox(){return '<div class="card form"><h3>Entra en tu espacio personal</h3><p>Utiliza el mismo correo y contraseña que vinculaste en EMAÚS Android, en Para mí → Proteger mi cuenta. No se crea otra identidad ni se mezclan recuerdos.</p>'+(!db?'<div class="notice">El acceso a cuentas aún no está habilitado en esta instalación.</div>':'<form data-form="login"><label for="email">Correo electrónico</label><input id="email" name="email" type="email" autocomplete="username" required maxlength="254"><label for="password">Contraseña</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="200"><button class="btn" type="submit">Entrar de forma segura</button></form>')+'<p class="muted section">Por tu privacidad, la sesión web no queda guardada al cerrar o recargar esta página.</p></div>'}
function gate(){return !user?loginBox():!account?'<div class="card">Comprobando tus registros… '+btn('refresh','Actualizar','secondary')+'</div>':!loved()?'<div class="card"><h3>Comienza tu camino</h3><p>Primero configura tu camino en EMAÚS Android y confirma el respaldo. Luego encontrarás aquí tus recuerdos.</p>'+btn('refresh','Volver a comprobar','secondary')+'</div>':null}
function records(rows,fn,empty='Aún no hay registros.'){return rows?.length?'<div class="list">'+rows.map(fn).join('')+'</div>':'<div class="card empty"><p>'+e(empty)+'</p></div>'}
function rec(title,body,date,extra=''){return '<article class="record"><h3>'+e(title)+'</h3>'+(body?'<p>'+e(body)+'</p>':'')+'<time>'+e(asDate(date))+'</time>'+extra+'</article>'}
function memories(){
 const start=heading('Recuerdos','El amor deja huellas','Conserva la historia, las fotografías, las palabras y las fechas de quienes amas.');
 const blocked=gate();if(blocked)return start+blocked;
 if(sub==='new')return start+'<div class="card form"><h2>Un recuerdo escrito</h2><form data-form="memory"><label for="title">Título</label><input id="title" name="title" maxlength="140" required><label for="body">Lo que deseas recordar</label><textarea id="body" name="body" required maxlength="10000"></textarea><button type="submit" class="btn">Guardar recuerdo</button></form></div>';
 if(sub==='letter')return start+'<div class="card form"><h2>Una carta desde el corazón</h2><p>No necesitas enviarla. Es una manera de expresar lo que conservas en tu interior.</p><form data-form="letter"><label for="body">Tu carta</label><textarea id="body" name="body" required maxlength="10000"></textarea><button type="submit" class="btn">Guardar carta</button></form></div>';
 if(sub==='dates')return start+dates();
 return start+'<div class="row">'+btn('memory:new','Escribir recuerdo')+btn('memory:letter','Escribir una carta','secondary')+btn('dates','Fechas especiales','secondary')+btn('refresh','Actualizar','secondary')+'</div>'+section('Mis recuerdos')+records(account.memories,m=>rec(m.title||({photo:'Fotografía',audio:'Grabación',text:'Recuerdo'}[m.type]||'Recuerdo'),m.content,m.created_at,m.type!=='text'?'<div class="media-slot" data-media-slot="'+e(m.id)+'">'+btn('media:'+m.id,m.type==='photo'?'Ver fotografía':'Escuchar grabación','secondary')+'</div>':''),'Todavía no has guardado recuerdos.')+section('Mis cartas')+records(account.letters,l=>rec('Carta',l.body,l.created_at),'Tus cartas aparecerán aquí.')
}
function dates(){return '<div class="card form"><h3>Registrar una fecha</h3><form data-form="date"><label for="label">Nombre de la fecha</label><input id="label" name="label" required maxlength="100"><label for="date">Fecha</label><input id="date" name="date" type="date" required><label for="type">Tipo</label><select id="type" name="type"><option value="birthday">Cumpleaños</option><option value="anniversary">Aniversario</option><option value="other">Otra fecha</option></select><button class="btn" type="submit">Guardar fecha</button></form><p class="muted">Los avisos del dispositivo se gestionan en Android.</p></div>'+section('Fechas guardadas')+records(account.special_dates,d=>rec(d.label||'Fecha especial','',d.date))}
function mass(){const b=gate();return heading('Orar','Santa Misa','Encomendamos a nuestros difuntos en la celebración de la Eucaristía.')+(b||'<div class="card form"><form data-form="mass"><label for="date">Fecha de la Misa</label><input id="date" name="date" type="date" required><label for="parish">Parroquia (opcional)</label><input id="parish" name="parish" maxlength="140"><label for="intention">Intención</label><input id="intention" name="intention" maxlength="250" required><button class="btn" type="submit">Guardar intención</button></form><p class="muted">Este registro personal no solicita ni reserva una Misa en una parroquia.</p></div>'+section('Mis intenciones')+records(account.masses,m=>rec(m.intention||'Santa Misa',m.parish,m.mass_date)))}
function journal(){
 const h=heading('Diario privado','Un espacio solo para ti','Escribe lo que hoy llevas dentro. Este diario web se cifra en tu navegador; no se envía a EMAÚS ni se mezcla con el diario de Android.');
 if(!journalKey)return h+'<div class="card form"><h3>Abre tu diario de este navegador</h3><p>Elige una frase secreta de al menos 12 caracteres o utiliza la que ya estableciste. Sin ella no se pueden recuperar los escritos.</p><form data-form="unlock-journal"><label for="secret">Frase secreta</label><input id="secret" name="secret" type="password" required minlength="12" maxlength="200" autocomplete="off"><button class="btn" type="submit">Abrir diario</button></form><p class="muted">Si borras los datos del navegador, pierdes este diario. No lo uses en un dispositivo compartido.</p></div>';
 return h+'<div class="row">'+btn('lock-journal','Cerrar diario','secondary')+'</div><div class="card form section"><form data-form="journal"><label for="body">¿Qué quieres expresar hoy?</label><textarea name="body" id="body" required maxlength="20000"></textarea><button class="btn" type="submit">Guardar en mi diario</button></form></div>'+section('Mis escritos')+records(journalRows,r=>rec('Mi diario',r.body,r.date),'Este es el comienzo de tu diario.')
}
function me(){
 const h=heading('Para mí','También tú necesitas cuidado','Un lugar para cuidar tu historia y tu privacidad.');
 if(!user)return h+loginBox()+section('Nuestra misión')+'<div class="card"><p>EMAÚS es un espacio de acompañamiento católico en el duelo. No sustituye la atención médica, psicológica ni el acompañamiento personal de tu comunidad.</p></div>';
 return h+'<div class="grid two"><div class="card">'+ico('lock')+'<h3>Mi cuenta</h3><p>Sesión verificada. Tus recuerdos están vinculados al mismo usuario que en Android.</p><p class="muted">'+e(user.email)+'</p>'+btn('logout','Cerrar sesión','secondary')+'</div><div class="card">'+ico('memories')+'<h3>Cuidado de tus recuerdos</h3><p>'+(account?'Registros consultados de tu cuenta. Los archivos se comprueban al abrirlos.':'Todavía no hemos confirmado la consulta de tus registros.')+'</p>'+btn('refresh','Comprobar conexión','secondary')+'</div><div class="card"><h3>Mi camino</h3><p>'+e(loved()?.name||'Sin camino configurado')+'</p><p class="muted">'+e(labels[loved()?.relationship]||'')+'</p>'+btn('go:journey','Ver mi camino','secondary')+'</div><div class="card"><h3>Mi red de apoyo</h3>'+records(account?.support_contacts,c=>rec(c.name,c.relationship||c.support_type,c.created_at),'Aún no hay contactos guardados.')+'</div></div>'+section('Privacidad')+'<div class="card"><p>El diario privado de Android permanece en el teléfono. El diario web se guarda cifrado únicamente en este navegador. Cierra la sesión cuando termines y evita utilizar ordenadores compartidos.</p><p>EMAÚS no vende tus recuerdos ni publica tu historia. La versión web no puede impedir capturas de pantalla ni sustituir las protecciones del dispositivo.</p></div>'
}
function support(){return heading('Un momento difícil','Hay días que pesan más','Puedes buscar compañía. No tienes que afrontar este momento en soledad.')+'<div class="grid two"><div class="card"><h3>Un pequeño paso</h3><p>Si te ayuda, busca un lugar tranquilo y una persona de confianza con quien hablar. Dile con sencillez cómo te sientes y qué necesitas.</p>'+btn('go:pray','Orar un momento','secondary')+'</div><div class="card"><h3>Busca apoyo personal</h3><p>Habla con un familiar, tu sacerdote o un profesional de salud mental. Si estás en peligro inmediato o piensas hacerte daño, contacta con los servicios de emergencia de tu localidad o acude al servicio de urgencias más cercano.</p></div></div>'}
function render(){
 const view=sub==='support'?support():sub==='mass'?mass():({today,journey,pray,memories,journal,me}[page]||today)();
 app.innerHTML='<div class="shell"><aside class="sidebar"><a href="#" data-action="go:today" class="brand"><img src="/assets/emaus-icon.png" alt=""><span><strong>EMAÚS</strong><small>Caminar en la esperanza</small></span></a><nav aria-label="Navegación principal" class="nav">'+nav.map(([k,l])=>'<button data-action="go:'+k+'" '+(page===k?'aria-current="page"':'')+'>'+ico(k)+e(l)+'</button>').join('')+'</nav><div class="side-note"><p>Quédate con nosotros, Señor.</p><span>Un espacio de fe, memoria y esperanza.</span><br><button data-action="support">Necesito compañía</button></div></aside><div class="workspace"><header class="topbar"><div class="mobile-brand"><img src="/assets/emaus-icon.png" alt="">EMAÚS</div><div><div class="crumb">Tu espacio de acompañamiento</div><div class="date">'+e(todayDate())+'</div></div><div class="top-actions">'+btn('support','Necesito apoyo','secondary')+(user?btn('go:me','Mi cuenta'):btn('go:me','Iniciar sesión'))+'</div></header><main id="main" class="main" tabindex="-1">'+(notice?'<div class="notice '+tone+'" role="status">'+e(notice)+'</div>':'')+view+'<footer class="footer">EMAÚS · Acompañamiento cristiano en el duelo. Tu ritmo, tu historia, tu esperanza.</footer></main></div></div>';
 if(busy)app.querySelectorAll('form button').forEach(b=>b.disabled=true);
}
async function queryAll(table,uid){
 const rows=[];for(let start=0;;start+=100){const result=await db.from(table).select(allowedTables[table]).eq('user_id',uid).is('deleted_at',null).order('id').range(start,start+99);if(result.error)throw result.error;rows.push(...result.data);if(result.data.length<100)break;if(start>=9900)throw Error('No se pudo confirmar el inventario completo')}
 return rows.sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))
}
async function loadAccount(){
 const uid=requireOwner(user),startEpoch=epoch;
 const {data,error}=await db.auth.getUser();if(error||requireOwner(data.user)!==uid)throw Error('No pudimos verificar tu identidad.');
 const result=Object.fromEntries(await Promise.all(Object.keys(allowedTables).map(async t=>[t,await queryAll(t,uid)])));
 if(epoch!==startEpoch||user?.id!==uid)return;account=result;render()
}
async function insert(table,fields){
 const uid=requireOwner(user);const {data,error}=await db.auth.getUser();if(error||requireOwner(data.user)!==uid)throw Error('Cuenta no verificada.');
 const stamp=now();const {error:write}=await db.from(table).insert({id:crypto.randomUUID(),user_id:uid,created_at:stamp,client_updated_at:stamp,...fields});if(write)throw write;
 await loadAccount()
}
async function media(id){
 const row=account?.memories.find(r=>r.id===id),uid=requireOwner(user),startEpoch=epoch;
 if(!row||!ownedMediaPath(row,uid))throw Error('El archivo no pertenece a esta cuenta.');
 const target=app.querySelector('[data-media-slot="'+CSS.escape(id)+'"]');if(!target)return;
 target.textContent='Comprobando archivo…';
 const bucket=db.storage.from('emaus-private');
 const info=await bucket.info(row.media_object_path);if(info.error)throw Error('No se pudo localizar el archivo.');
 const download=await bucket.download(row.media_object_path);if(download.error)throw Error('No se pudo recuperar el archivo.');
 const bytes=await download.data.arrayBuffer(),expected=validateBytes(row,bytes.byteLength,info.data.metadata);if(expected&&await hashBytes(bytes)!==expected)throw Error('El archivo no pasó la comprobación de integridad.');
 if(startEpoch!==epoch||!target.isConnected)return;
 const mime=row.type==='audio'?'audio/mp4':({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',heic:'image/heic',heif:'image/heif'}[row.media_object_path.split('.').pop()]);
 const url=URL.createObjectURL(new Blob([bytes],{type:mime}));mediaURLs.add(url);
 const el=document.createElement(row.type==='photo'?'img':'audio');if(row.type==='photo')el.alt='Fotografía de tu recuerdo';else el.controls=true;el.src=url;target.replaceChildren(el);if(!expected){const note=document.createElement('p');note.className='muted';note.textContent='Archivo histórico: tamaño comprobado; no dispone de huella de integridad.';target.append(note)}
}
app.addEventListener('click',async ev=>{
 const el=ev.target.closest('[data-action]');if(!el)return;ev.preventDefault();const [act,arg]=el.dataset.action.split(':');if(busy)return;
 try{
 if(act==='go')go(arg);
 else if(act==='stage')go('journey',arg);
 else if(act==='prayer')go('pray',arg);
 else if(act==='support')go('today','support');
 else if(act==='memory')go('memories',arg);
 else if(act==='dates')go('memories','dates');
 else if(act==='mass')go('pray','mass');
 else if(act==='logout'){resetPrivate();await db.auth.signOut({scope:'local'});go('today');report('Sesión cerrada.','good')}
 else if(act==='refresh'){if(!user)return go('me');await loadAccount();report('Registros consultados correctamente.','good')}
 else if(act==='media'){await media(arg)}
 else if(act==='log'){await insert('prayer_logs',{loved_one_id:loved()?.id??null,prayer_type:arg,offered_at:now()});report('Tu oración ha quedado registrada.','good')}
 else if(act==='lock-journal'){journalKey=null;journalRows=[];go('journal')}
 }catch{report('No pudimos completar la acción. Revisa tu conexión y vuelve a intentarlo.','error')}
});
app.addEventListener('submit',async ev=>{
 const form=ev.target.closest('[data-form]');if(!form)return;ev.preventDefault();if(busy)return;busy=true;const f=new FormData(form);const val=k=>String(f.get(k)??'').trim();form.querySelector('button').disabled=true;
 try{
 if(form.dataset.form==='login'){
  if(!db)throw Error('Acceso no configurado');
  const {data,error}=await db.auth.signInWithPassword({email:val('email'),password:String(f.get('password')??'')});
  if(error)throw error;requireOwner(data.user);resetPrivate();user=data.user;await loadAccount();go('today');report('Has entrado en tu espacio personal.','good')
 }else if(form.dataset.form==='memory'){if(!loved()||!val('body')||!val('title'))throw Error('Campos obligatorios');await insert('memories',{loved_one_id:loved().id,type:'text',category:'story',title:val('title'),content:val('body')});go('memories');report('Recuerdo guardado.','good')}
 else if(form.dataset.form==='letter'){if(!loved()||!val('body'))throw Error('Campos obligatorios');await insert('letters',{loved_one_id:loved().id,body:val('body')});go('memories');report('Carta guardada.','good')}
 else if(form.dataset.form==='date'){if(!loved())throw Error('No hay camino');await insert('special_dates',{loved_one_id:loved().id,type:val('type'),date:val('date'),label:val('label'),notify:true});report('Fecha guardada.','good')}
 else if(form.dataset.form==='mass'){await insert('masses',{loved_one_id:loved()?.id??null,mass_date:val('date'),parish:val('parish')||null,intention:val('intention')});report('Intención guardada.','good')}
 else if(form.dataset.form==='unlock-journal'){journalKey=await unlockJournal(String(f.get('secret')??''));journalRows=await readJournal(journalKey);go('journal')}
 else if(form.dataset.form==='journal'){if(!journalKey||!val('body'))throw Error('Diario cerrado');journalRows=[{date:now(),body:val('body')},...journalRows];await saveJournal(journalKey,journalRows);report('Escrito cifrado y guardado en este navegador.','good')}
 }catch(err){
 if(form.dataset.form==='login'){resetPrivate();await db?.auth.signOut({scope:'local'});report('No pudimos verificar tu cuenta. Comprueba tu correo, contraseña y que el correo esté confirmado.','error')}
 else if(form.dataset.form==='unlock-journal'){journalKey=null;journalRows=[];report('No se pudo abrir el diario. Comprueba tu frase secreta.','error')}
 else{report('No pudimos guardar el cambio. Comprueba tu conexión o el espacio disponible.','error')}
 }finally{busy=false;app.querySelectorAll('form button').forEach(b=>b.disabled=false)}
});
if(db)db.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'&&user){resetPrivate();go('today')}if(event==='TOKEN_REFRESHED'&&user&&session?.user?.id!==user.id){resetPrivate();go('today')}});
window.addEventListener('pagehide',()=>{resetPrivate();app.replaceChildren()});
window.addEventListener('pageshow',ev=>{if(ev.persisted){resetPrivate();go('today')}});
render();
