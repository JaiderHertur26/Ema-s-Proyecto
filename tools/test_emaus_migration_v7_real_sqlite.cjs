// Prueba SQLite real del codigo TypeScript de migraciones usando Node 24.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {DatabaseSync}=require('node:sqlite');
const mobile=path.resolve(__dirname,'../apps/mobile');
const ts=require(path.join(mobile,'node_modules/typescript'));
function loadTS(rel, moduleProvider) {
  const file=path.join(mobile,'src/data/database',rel);
  const compiled=ts.transpileModule(fs.readFileSync(file,'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText;
  const ctx={exports:{},require:(name)=>moduleProvider?moduleProvider(name):undefined};
  vm.runInNewContext(compiled,ctx,{filename:file});
  return ctx.exports;
}
const {migrations}=loadTS('migrations.ts');
const {migrateDatabase}=loadTS('migrate.ts',name=>{
  assert.equal(name,'./migrations');
  return {migrations};
});
const tables=['support_contacts','masses','special_dates'];
const columns=(db,table)=>db.prepare('PRAGMA table_info('+table+')').all().map(x=>x.name);
function adapter(db) {
  return {
    async getFirstAsync(sql){return db.prepare(sql).get()??null;},
    async getAllAsync(sql){return db.prepare(sql).all();},
    async execAsync(sql){db.exec(sql);},
    async withTransactionAsync(fn){
      db.exec('BEGIN TRANSACTION');
      try {await fn();db.exec('COMMIT');}
      catch(error){db.exec('ROLLBACK');throw error;}
    }
  };
}
function seed(db) {
  const at='2026-10-08T05:00:00Z';
  const owner='p1',loved='l1';
  db.prepare('INSERT INTO profiles(id,display_name,created_at,updated_at) VALUES (?,?,?,?)').run(owner,'NO_BORRAR',at,at);
  db.prepare('INSERT INTO loved_ones(id,owner_id,name,relationship,created_at,updated_at) VALUES (?,?,?,?,?,?)').run(loved,owner,'MEMORIA_A_CONSERVAR','familia',at,at);
  db.prepare('INSERT INTO support_contacts(id,owner_id,name,created_at,updated_at) VALUES (?,?,?,?,?)').run('c1',owner,'CONTACTO_A_CONSERVAR',at,at);
  db.prepare('INSERT INTO masses(id,owner_id,mass_date,created_at,updated_at) VALUES (?,?,?,?,?)').run('m1',owner,'2026-10-08',at,at);
  db.prepare('INSERT INTO special_dates(id,owner_id,loved_one_id,type,date,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run('d1',owner,loved,'anniversary','2026-10-08',at,at);
  db.prepare('INSERT INTO memories(id,owner_id,loved_one_id,type,content,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run('r1',owner,loved,'text','RECUERDO_A_CONSERVAR',at,at);
}
function checkData(db) {
  assert.equal(db.prepare('SELECT display_name FROM profiles').get().display_name,'NO_BORRAR');
  assert.equal(db.prepare('SELECT name FROM loved_ones').get().name,'MEMORIA_A_CONSERVAR');
  assert.equal(db.prepare('SELECT name FROM support_contacts').get().name,'CONTACTO_A_CONSERVAR');
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM masses').get().c,1);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM special_dates').get().c,1);
  assert.equal(db.prepare('SELECT content FROM memories').get().content,'RECUERDO_A_CONSERVAR');
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
}
async function testFixture(label,present,startVersion) {
  const db=new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  const local=adapter(db);
  for(const m of migrations) {
    if(m.version>startVersion) break;
    db.exec(m.sql);
    db.exec('PRAGMA user_version = '+m.version);
  }
  if(startVersion>=6) {
    for(const table of present) {
      if(!columns(db,table).includes('deleted_at')){
        db.exec('ALTER TABLE '+table+' ADD COLUMN deleted_at TEXT;');
      }
    }
  }
  if(startVersion!==7 && startVersion>=6) seed(db);
  await migrateDatabase(local);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version,8);
  tables.forEach(table=>assert.ok(columns(db,table).includes('deleted_at'),table));
  assert.ok(columns(db,'journal_entries_local').includes('owner_id'));
  if(startVersion>=6 && startVersion!==7) checkData(db);
  await migrateDatabase(local);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version,8);
  if(startVersion>=6 && startVersion!==7) checkData(db);
  console.log(label+'=PASS');
  db.close();
}
(async()=>{
  await testFixture('SQLITE_FRESH_INSTALL',[],0);
  await testFixture('SQLITE_V6_STANDARD',[],6);
  await testFixture('SQLITE_V6_LEGACY_ALL',tables,6);
  await testFixture('SQLITE_V6_LEGACY_PARTIAL',['support_contacts','special_dates'],6);
  await testFixture('SQLITE_V7_ALREADY_APPLIED',[],7);
})().catch(e=>{console.error(e);process.exitCode=1;});
