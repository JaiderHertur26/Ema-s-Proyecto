// Verificación estática de rutas explícitas (no sustituye tocar cada pantalla).
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../apps/mobile/src/app');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(path.join(dir,x.name)):[path.join(dir,x.name)]);
const routes=new Set();
walk(root).filter(x=>x.endsWith('.tsx')).filter(x=>!path.basename(x).startsWith('_')).forEach(x=>{
  const rel=path.relative(root,x).replace(/\\/g,'/');
  const original='/'+rel.replace(/\/index\.tsx$/,'').replace(/\.tsx$/,'');
  routes.add(original);
  routes.add(original.replace('/(tabs)/','/'));
});
const files=walk(root).filter(x=>x.endsWith('.tsx'));
let links=0;const missing=[];
for(const f of files){
  const txt=fs.readFileSync(f,'utf8');
  const re=/router\.(?:push|replace|navigate)\s*\(\s*(?:(['"])(\/[^'"]+)\1|\{\s*pathname:\s*(['"])(\/[^'"]+)\3)/g;
  for(const m of txt.matchAll(re)){
    const target=m[2]||m[4]; if(!target)continue;
    links++;
    const cleaned=target.replace(/\?.*$/,'');
    if(!routes.has(cleaned))missing.push(path.relative(root,f)+' -> '+target);
  }
}
assert.equal(files.filter(x=>!path.basename(x).startsWith('_')).length,42,'Unexpected number of screens/routes');
assert(routes.has('/formation')); assert(routes.has('/guidance')); assert(routes.has('/memories/journal'));
if(missing.length){console.error('ROUTES_MISSING:\n'+missing.join('\n'));process.exitCode=1;}
else {
  console.log('ROUTE_FILES='+routes.size);
  console.log('EXPLICIT_ROUTE_REFERENCES='+links);
  console.log('STATIC_EXPLICIT_ROUTES=PASS');
}
