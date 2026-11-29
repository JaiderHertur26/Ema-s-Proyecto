import {chromium} from 'playwright-core';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
const base=resolve('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),name=resolve(base,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!name.startsWith(base+sep))throw Error();res.setHeader('Content-Type',types[extname(name)]||'application/octet-stream');res.end(await readFile(name))}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run']});
await mkdir('visual-checks',{recursive:true});
try{
const page=await browser.newPage({viewport:{width:1440,height:950}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:'+server.address().port);await page.getByRole('heading',{name:'Hoy caminamos contigo.'}).waitFor();
const entries=[['Hoy','hoy'],['Mi camino','camino'],['Orar','orar'],['Recuerdos','recuerdos'],['Diario','diario'],['Para mí','para-mi']];
async function check(id,width){await page.evaluate(()=>document.fonts.ready);await page.locator('main h1').waitFor();await page.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))});assert.equal(await page.locator('main h1').count(),1,id);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,id+' overflow');assert.equal(await page.evaluate(()=>[...document.images].filter(i=>!i.complete||i.naturalWidth===0).length),0,id+' images');await page.screenshot({path:'visual-checks/'+width+'-'+id+'.png',fullPage:false})}
for(const width of [1440,768,390,320]){
 await page.setViewportSize({width,height:950});
 for(const [title,id] of entries){await page.getByRole('navigation',{name:'Navegación principal'}).getByRole('button',{name:title,exact:true}).click();await check(id,width)}
 await page.getByRole('button',{name:'Necesito apoyo',exact:true}).click();await check('apoyo',width);
 await page.getByRole('navigation').getByRole('button',{name:'Mi camino',exact:true}).click();await page.locator('.stage-grid .feature-card').first().click();await check('etapa',width);
 await page.getByRole('navigation').getByRole('button',{name:'Orar',exact:true}).click();await page.getByRole('button',{name:/Santo Rosario/}).click();await check('rosario',width);
 await page.getByRole('navigation').getByRole('button',{name:'Orar',exact:true}).click();await page.getByRole('button',{name:/Novenario/}).click();await check('novenario',width);
 console.log('VISUAL_10_SCREENS_'+width+'=PASS');
}
assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
