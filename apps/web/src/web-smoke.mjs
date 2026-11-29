import {chromium} from 'playwright-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const base=resolve('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');const name=resolve(base,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!name.startsWith(base+'\\')&&name!==resolve(base,'index.html'))throw Error();res.setHeader('Content-Type',types[extname(name)]||'application/octet-stream');res.end(await readFile(name))}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run']});
const url='http://127.0.0.1:'+server.address().port;
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});const failures=[];page.on('pageerror',e=>failures.push(e.message));await page.goto(url);await page.getByRole('heading',{name:'Hoy caminamos contigo.'}).waitFor();await page.screenshot({path:'web-desktop.png',fullPage:true});assert.equal(await page.locator('nav button').count(),6);
 await page.getByRole('button',{name:'Mi camino',exact:true}).click();await page.getByRole('heading',{name:'La esperanza también se aprende caminando'}).waitFor();assert.equal(await page.locator('.grid .card').count(),8);await page.locator('.grid .card').first().click();await page.getByRole('heading',{name:'Un pequeño paso'}).waitFor();
 await page.getByRole('button',{name:'Orar',exact:true}).click();await page.getByRole('button',{name:/Oración para hoy/}).click();await page.getByRole('heading',{name:'Oración para hoy'}).waitFor();
 await page.getByRole('button',{name:'Recuerdos',exact:true}).click();await page.getByLabel('Correo electrónico').waitFor();
 await page.getByRole('button',{name:'Diario',exact:true}).click();await page.getByLabel('Frase secreta').fill('synthetic test diary password 2026');await page.getByRole('button',{name:'Abrir diario'}).click();await page.getByLabel('¿Qué quieres expresar hoy?').fill('Contenido sintético QA');await page.getByRole('button',{name:'Guardar en mi diario'}).click();await page.getByText('Contenido sintético QA',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('emaus.web.journal.v1').includes('Contenido sintético QA')),false);await page.getByRole('button',{name:'Cerrar diario'}).click();assert.equal(await page.getByText('Contenido sintético QA',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Para mí',exact:true}).click();await page.getByLabel('Correo electrónico').waitFor();
 await page.getByRole('button',{name:'Necesito apoyo'}).click();await page.getByRole('heading',{name:'Hay días que pesan más'}).waitFor();
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Hoy',exact:true}).click();await page.getByRole('heading',{name:'Hoy caminamos contigo.'}).waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:'web-mobile.png',fullPage:true});
 assert.deepEqual(failures,[]);console.log('WEB_DESKTOP_MOBILE_SIX_SECTIONS=PASS');console.log('JOURNEY_PRAYERS_SUPPORT_GUEST=PASS');console.log('JOURNAL_BROWSER_ENCRYPTION_AND_LOCK=PASS');console.log('NO_HORIZONTAL_OVERFLOW_OR_JS_ERRORS=PASS');
}finally{await browser.close();server.close()}
