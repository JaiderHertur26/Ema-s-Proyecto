import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
const base=resolve('dist'),meta=JSON.parse(await readFile('dist/descargas/release.json','utf8'));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.ttf':'font/ttf','.apk':'application/vnd.android.package-archive'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');const path=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;const f=resolve(base,'.'+path);assert.ok(f.startsWith(base+sep));res.setHeader('Content-Type',types[extname(f)]||'application/octet-stream');res.end(await readFile(f))}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run']});
try{const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});await page.goto('http://127.0.0.1:'+server.address().port);await page.getByRole('link',{name:/Descargar aplicación Android/}).click();await page.getByRole('heading',{name:'Descarga el instalador'}).waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const link=page.getByRole('link',{name:/Descargar EMAÚS para Android/});assert.equal(await link.getAttribute('href'),meta.path);const download=page.waitForEvent('download');await link.click();const d=await download;const file=await d.path();const bytes=await readFile(file);assert.equal(bytes.length,meta.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),meta.sha256);await d.delete();console.log('GUEST_ANDROID_DOWNLOAD_BROWSER_SHA256=PASS');}finally{await browser.close();server.close()}
