import {chromium} from 'playwright-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const base=resolve('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),name=resolve(base,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!name.startsWith(base+sep))throw Error();res.setHeader('Content-Type',types[extname(name)]||'application/octet-stream');res.end(await readFile(name))}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run']});
const uid='550e8400-e29b-41d4-a716-446655440000',stamp=new Date().toISOString();
const fakeUser={id:uid,email:'qa@example.invalid',email_confirmed_at:stamp,created_at:stamp,aud:'authenticated',role:'authenticated',is_anonymous:false,app_metadata:{},user_metadata:{}};
const jwt=[{alg:'HS256',typ:'JWT'},{sub:uid,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'}].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.')+'.fake-signature';
const session={access_token:jwt,refresh_token:'qa-only-token',token_type:'bearer',expires_in:3600,user:fakeUser};
const tables=Object.fromEntries(['loved_ones','grief_journeys','memories','letters','prayer_logs','special_dates','masses','support_contacts','emotional_checkins'].map(t=>[t,[]]));
const files=new Map(),errors=[];let signup=0,recoveryRequests=0,passwordUpdates=0;
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',err=>errors.push(err.message));
 await page.route('https://xxcxmzawxsgmcdzzrcsh.supabase.co/**',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method(),path=u.pathname;
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS','access-control-allow-headers':'*'};
  const json=(body,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(body)});
  if(method==='OPTIONS')return route.fulfill({status:204,headers});
  if(path==='/auth/v1/signup'){signup++;return json({...fakeUser,email_confirmed_at:null})}
  if(path==='/auth/v1/token')return json(session);
  if(path==='/auth/v1/recover'){recoveryRequests++;assert.equal(u.searchParams.get('redirect_to'),'https://emaus-proyecto.vercel.app/');return json({})}
  if(path==='/auth/v1/user'){if(method==='PUT'){passwordUpdates++;assert.equal(JSON.parse(req.postData()).password,'Synthetic new password 2026')}return json(fakeUser)}
  if(path==='/auth/v1/logout')return route.fulfill({status:204,headers});
  if(path.startsWith('/rest/v1/')){
   const table=path.split('/').pop();assert.ok(tables[table],table);
   if(method==='GET'){assert.equal(u.searchParams.get('user_id'),'eq.'+uid);return json(tables[table])}
   if(method==='POST'){const row=JSON.parse(req.postData());assert.equal(row.user_id,uid);tables[table].push(row);return route.fulfill({status:201,headers})}
   if(method==='PATCH'){assert.equal(u.searchParams.get('user_id'),'eq.'+uid);const row=tables[table].find(r=>'eq.'+r.id===u.searchParams.get('id'));assert.ok(row);Object.assign(row,JSON.parse(req.postData()));return json({id:row.id})}
  }
  if(path.startsWith('/storage/v1/object/')){
   const key=path.slice(path.indexOf('/emaus-private/')+'/emaus-private/'.length);
   assert.ok(key.startsWith(uid+'/memories/'));
   if(method==='POST'){const bytes=req.postDataBuffer();files.set(key,bytes);return json({Key:'emaus-private/'+key},200)}
   const bytes=files.get(key);if(!bytes)return json({message:'missing'},404);
   if(path.includes('/info/'))return json({id:'qa',name:key,bucket_id:'emaus-private',metadata:{size:bytes.length,userMetadata:{emausSha256:createHash('sha256').update(bytes).digest('hex'),emausBytes:String(bytes.length)}}});
   return route.fulfill({status:200,headers,contentType:'application/octet-stream',body:bytes})
  }
  errors.push('Unhandled mock: '+method+' '+path);return json({message:'unhandled'},400);
 });
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.getByRole('button',{name:'Iniciar sesión'}).click();await page.getByRole('button',{name:'Soy nuevo en EMAÚS'}).click();
 await page.getByLabel('Correo electrónico').fill(fakeUser.email);await page.getByLabel('Contraseña',{exact:true}).fill('Synthetic QA 2026 password');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Crear mi cuenta'}).click();await page.getByText(/recibirás un mensaje de confirmación/).waitFor();assert.equal(signup,1);
 await page.getByLabel('Correo electrónico').fill(fakeUser.email);await page.getByLabel('Contraseña',{exact:true}).fill('Synthetic QA 2026 password');await page.getByRole('button',{name:'Entrar de forma segura'}).click();await page.getByText('Has entrado en tu espacio personal.').waitFor();
 await page.getByRole('button',{name:'Para mí',exact:true}).click();await page.getByLabel('Nombre de tu ser querido (opcional)').fill('Recuerdo de ensayo');await page.getByLabel('¿Quién era para ti?').selectOption('family');await page.getByRole('button',{name:'Comenzar mi camino'}).click();await page.getByText('Tu camino ha comenzado.').waitFor();assert.equal(tables.loved_ones.length,1);assert.equal(tables.grief_journeys.length,1);
 await page.getByRole('button',{name:'Registrar cómo me siento'}).click();await page.getByLabel('Lo que siento').selectOption('hope');await page.getByRole('button',{name:'Guardar mi momento'}).click();await page.getByText('Tu momento quedó guardado.').waitFor();assert.equal(tables.emotional_checkins.length,1);
 await page.getByRole('button',{name:'Recuerdos',exact:true}).click();await page.getByRole('button',{name:'Escribir recuerdo'}).click();await page.getByLabel('Título').fill('Historia sintética');await page.getByLabel('Lo que deseas recordar').fill('Texto de ensayo');await page.getByRole('button',{name:'Guardar recuerdo'}).click();await page.getByRole('heading',{name:'Historia sintética'}).waitFor();
 const photo=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL8HgAAAABJRU5ErkJggg==','base64');
 await page.getByRole('navigation').getByRole('button',{name:'Hoy',exact:true}).click();
 await page.getByRole('button',{name:'Añadir foto',exact:true}).click();
 await page.getByLabel('Seleccionar fotografía').setInputFiles({name:'qa.png',mimeType:'image/png',buffer:photo});
 await page.getByAltText('Vista previa de la nueva fotografía').waitFor();
 await page.getByRole('button',{name:'Guardar foto principal'}).click();await page.getByText('Foto principal guardada y verificada.').waitFor();
 await page.getByAltText('Retrato de tu ser querido').waitFor();assert.equal(tables.memories.length,2);assert.equal(files.size,1);await page.reload();await page.getByAltText('Retrato de tu ser querido').waitFor();assert.equal(await page.getByRole('button',{name:'Mi cuenta',exact:true}).count(),1);console.log('SESSION_AND_PORTRAIT_SURVIVE_RELOAD=PASS');await page.getByRole('button',{name:'Editar datos',exact:true}).click();await page.getByLabel('Nombre de tu ser querido').fill('Nombre de ensayo actualizado');await page.getByRole('button',{name:'Guardar datos'}).click();await page.getByText('Datos de tu ser querido guardados.').waitFor();await page.getByRole('heading',{name:'Nombre de ensayo actualizado'}).waitFor();assert.equal(tables.loved_ones[0].name,'Nombre de ensayo actualizado');console.log('EDIT_LOVED_ONE_OWNED_RECORD=PASS');
 const first=tables.memories.find(m=>m.type==='photo').id;
 await page.getByRole('navigation').getByRole('button',{name:'Recuerdos',exact:true}).click();
 await page.getByAltText('Retrato de tu ser querido').waitFor();
 await page.getByRole('button',{name:'Cambiar foto',exact:true}).click();
 await page.getByLabel('Seleccionar fotografía').setInputFiles({name:'qa2.png',mimeType:'image/png',buffer:photo});
 await page.getByAltText('Vista previa de la nueva fotografía').waitFor();
 await page.getByRole('button',{name:'Guardar foto principal'}).click();await page.getByText('Foto principal guardada y verificada.').waitFor();
 await page.getByAltText('Retrato de tu ser querido').waitFor();assert.equal(tables.memories.length,3);assert.equal(files.size,2);assert.ok(tables.memories.some(m=>m.id===first));
 const newId=tables.memories.at(-1).id;assert.equal(await page.locator('[data-portrait-slot]').getAttribute('data-portrait-slot'),newId);
 await page.getByRole('navigation').getByRole('button',{name:'Hoy',exact:true}).click();await page.getByAltText('Retrato de tu ser querido').waitFor();assert.equal(await page.locator('[data-portrait-slot]').getAttribute('data-portrait-slot'),newId);
 await page.getByRole('button',{name:'Cambiar foto del familiar'}).click();await page.getByRole('button',{name:'Cancelar',exact:true}).click();await page.getByAltText('Retrato de tu ser querido').waitFor();assert.equal(tables.memories.length,3);
 await page.getByRole('navigation').getByRole('button',{name:'Recuerdos',exact:true}).click();
 await page.getByRole('button',{name:'Ver fotografía'}).first().click();await page.getByAltText('Fotografía de tu recuerdo').waitFor();
 await page.getByRole('button',{name:'Escritos',exact:true}).click();assert.equal(await page.getByRole('heading',{name:'Retrato principal de mi ser querido'}).count(),0);await page.getByLabel('Buscar recuerdos').fill('inexistente');await page.getByText('No hay recuerdos para mostrar.').waitFor();
 console.log('ADD_CHANGE_CANCEL_PORTRAIT_PREVIEW_KEEP_OLD_PHOTOS=PASS');
 await page.getByRole('button',{name:'Orar',exact:true}).click();await page.getByRole('button',{name:/Santo Rosario/}).click();await page.getByRole('heading',{name:'Oraciones iniciales'}).waitFor();await page.getByRole('button',{name:'Continuar',exact:true}).click();await page.getByRole('heading',{name:'La Encarnación del Hijo de Dios'}).waitFor();await page.getByRole('button',{name:'Continuar',exact:true}).click();await page.getByText(/Avemaría 1 de 10/).waitFor();
 await page.getByRole('button',{name:'Para mí',exact:true}).click();await page.getByRole('button',{name:'Cerrar sesión'}).click();await page.getByText('Sesión cerrada.').waitFor();await page.reload();await page.getByRole('button',{name:'Iniciar sesión',exact:true}).waitFor();assert.equal(await page.getByAltText('Retrato de tu ser querido').count(),0);await page.getByRole('button',{name:'Recuerdos',exact:true}).click();await page.getByLabel('Correo electrónico').waitFor();assert.equal(await page.getByText('Historia sintética').count(),0);
 await page.getByRole('button',{name:'Olvidé mi contraseña'}).click();await page.getByLabel('Correo electrónico').fill(fakeUser.email);await page.getByRole('button',{name:'Solicitar enlace'}).click();await page.getByText(/te llegará un enlace de recuperación/).waitFor();assert.equal(recoveryRequests,1);
 await page.goto('http://127.0.0.1:'+server.address().port+'/#access_token='+encodeURIComponent(jwt)+'&refresh_token=qa-only-token&type=recovery');await page.reload();await page.getByRole('heading',{name:'Nueva contraseña'}).waitFor();assert.equal(await page.evaluate(()=>location.hash),'');await page.reload();await page.getByRole('heading',{name:'Nueva contraseña'}).waitFor();await page.getByLabel('Nueva contraseña',{exact:true}).fill('Synthetic new password 2026');await page.getByLabel('Repite la contraseña').fill('Synthetic new password 2026');await page.getByRole('button',{name:'Actualizar contraseña'}).click();await page.getByText('Contraseña actualizada. Inicia sesión con tu nueva contraseña.').waitFor();assert.equal(passwordUpdates,1);await page.getByLabel('Correo electrónico').fill(fakeUser.email);await page.getByLabel('Contraseña',{exact:true}).fill('Synthetic new password 2026');await page.getByRole('button',{name:'Entrar de forma segura'}).click();await page.getByAltText('Retrato de tu ser querido').waitFor();await page.evaluate(()=>sessionStorage.setItem('emaus.web.activity.v1',String(Date.now()-11*60*1000)));await page.reload();await page.getByRole('button',{name:'Iniciar sesión',exact:true}).waitFor();assert.equal(await page.getByAltText('Retrato de tu ser querido').count(),0);console.log('IDLE_EXPIRATION_SURVIVES_RELOAD=PASS');console.log('RECOVERY_LINK_PASSWORD_CHANGE_AND_SESSION_CLOSURE=PASS (mock transport)');
 for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow '+width)}
 assert.deepEqual(errors,[]);console.log('ACCOUNT_SIGNUP_LOGIN_ONBOARDING=PASS (mock transport)');console.log('CHECKIN_MEMORY_UPLOAD_DOWNLOAD_SEARCH=PASS (mock transport)');console.log('GUIDED_ROSARY_AND_SESSION_LOGOUT=PASS');console.log('320_390_768_1440_NO_OVERFLOW=PASS');
}finally{await browser.close();server.close()}
