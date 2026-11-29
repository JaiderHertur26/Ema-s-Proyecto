'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../apps/mobile');
const ts = require(path.join(root, 'node_modules/typescript'));
const source = fs.readFileSync(path.join(root, 'src/services/media/media-restore-validation.ts'),'utf8');
const output = ts.transpileModule(source, {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const moduleExports = {};
vm.runInNewContext(output, {exports:moduleExports});
const {assertOwnedMemoryMediaPath,assertPrivateMediaLength,usableLocalMediaLength}=moduleExports;
const owner = '550e8400-e29b-41d4-a716-446655440000';
const memory = '550e8400-e29b-41d4-a716-446655440001';
const otherMemory = '550e8400-e29b-41d4-a716-446655440002';
const prefix = owner + '/memories/' + memory + '/';
const otherPrefix = owner + '/memories/' + otherMemory + '/';

for (const ext of ['jpg','jpeg','png','webp','heic','heif']) {
  assert.doesNotThrow(()=>assertOwnedMemoryMediaPath(prefix+'original.'+ext,owner,memory,'photo'));
}
assert.doesNotThrow(()=>assertOwnedMemoryMediaPath(prefix+'original.m4a',owner,memory,'audio'));
for (const bad of [
  otherPrefix+'original.jpg','another-user/memories/'+memory+'/original.jpg',
  owner+'/secret/original.jpg',prefix+'../original.jpg',
  prefix+'original.exe',prefix+'original.jpg/../other.jpg',
  prefix+'original.m4a',prefix+'original.JPG',
]) {
  assert.throws(()=>assertOwnedMemoryMediaPath(bad,owner,memory,'photo'), /no corresponde/);
}
assert.throws(()=>assertOwnedMemoryMediaPath(prefix+'original.jpg',owner,memory,'audio'), /no corresponde/);
assert.throws(()=>assertOwnedMemoryMediaPath(prefix+'original.jpg','../evil',memory,'photo'), /propietario/);

assert.doesNotThrow(()=>assertPrivateMediaLength('photo',4000,4000));
assert.doesNotThrow(()=>assertPrivateMediaLength('photo',4000,null));
assert.doesNotThrow(()=>assertPrivateMediaLength('audio',10000,10000));
for (const [actual,expected] of [[0,null],[-1,null],[Infinity,null],[NaN,null],[10,0],[10,9],[1.5,null],[15*1024*1024+1,null]]) {
  assert.throws(()=>assertPrivateMediaLength('photo',actual,expected));
}
assert.throws(()=>assertPrivateMediaLength('audio',31*1024*1024,null));
assert.equal(usableLocalMediaLength('photo',1024,1024),true);
assert.equal(usableLocalMediaLength('photo',1023,1024),false);
assert.equal(usableLocalMediaLength('photo',0,null),false);

for (const [file,type] of [['cloud-photo-storage.ts','photo'],['cloud-audio-storage.ts','audio']]) {
 const txt = fs.readFileSync(path.join(root,'src/services/media',file),'utf8');
 const count = (txt.match(/assertOwnedMemoryMediaPath\(/g)||[]).length;
 assert.ok(count>=2, file+' does not validate both remote paths');
 assert.ok(txt.includes("assertPrivateMediaLength('"+type+"',"), file+' missing download/upload byte checks');
 assert.ok(txt.includes("usableLocalMediaLength('"+type+"',"), file+' missing local cache check');
}
const ui=fs.readFileSync(path.join(root,'src/app/(tabs)/me.tsx'),'utf8');
assert.ok(ui.includes('Cuidado de tus recuerdos'));
assert.ok(ui.includes('de fotos y audios se comprueba por separado'));
console.log('MEMORY_PATH_RESTRICTED_TO_ORIGINAL_OWNER_AND_ID=PASS');
console.log('PHOTO_AND_AUDIO_LENGTH_BOUNDS=PASS');
console.log('CORRUPT_CACHE_AND_TRUNCATED_DOWNLOAD_REJECTED=PASS');
console.log('UI_DOES_NOT_CLAIM_INTEGRAL_RECOVERY=PASS');
