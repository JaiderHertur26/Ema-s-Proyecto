'use strict';
/** Simula dos propietarios y recuperación interrumpida sin entrar en el HONOR. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'../apps/mobile');
const ts = require(path.join(root,'node_modules/typescript'));
const source = fs.readFileSync(path.join(root,'src/services/auth/recovery-service.ts'),'utf8');

const tables=['loved_ones','grief_journeys','emotional_checkins','memories','letters',
 'prayer_logs','support_contacts','masses','special_dates'];
let owner='anonymous-test-uid';
let localId='local-profile-1';
let current={id:owner,is_anonymous:true,email:null,email_confirmed_at:null};
let contentCount=0;
let journalCount=0;
let remoteAnonRecords=0;
let remoteOwnerRecords=0;
let signIns=0;
let corrupt=false;
let failSync=false;
let totalDownloaded=0;
let mediaRecords=[];
let remoteHash='a'.repeat(64);
let checkpoint=null;
let interruptNext=false;
let missingSession=false;
let networkError=false;
let errors=[];
const progress=[];
const client={
 auth:{
  async getUser(){return networkError
    ? {data:{user:null},error:{name:'AuthRetryableFetchError',message:'fetch failed'}}
    : missingSession
      ? {data:{user:null},error:{name:'AuthSessionMissingError',message:'Auth session missing!'}}
      : {data:{user:current},error:null}}, 
  async signInWithPassword({email,password}){
   signIns++;
   if(password!=='CorrectPassword123!')return {data:{user:null},error:{message:'wrong'}};
   current={id:'restored-owner-uid',is_anonymous:false,email,email_confirmed_at:'2026-10-09T00:00:00Z'};
   missingSession=false;
   return {data:{user:current},error:null};
  }
 },
 from(table){assert.ok(tables.includes(table));return{
  select(){return{eq(_column,uid){return Promise.resolve({count:uid==='anonymous-test-uid'?remoteAnonRecords:remoteOwnerRecords,error:null})}}}
 }},
 storage:{from(){return{
   async info(p){return {data:{metadata:p.includes('audio')?{}:
    {emausSha256:remoteHash,emausBytes:'123'}},error:null}}
 }}}
};
const db={
 async getFirstAsync(query){
  if(query.includes('SELECT COUNT(*) AS total FROM journal_entries_local'))return {total:journalCount};
  if(query.includes('SELECT COUNT(*) AS total'))return {total:contentCount};
  return null;
 },
 async getAllAsync(query,owned){assert.equal(owned,localId);return mediaRecords},
 async withTransactionAsync(fn){if(interruptNext){interruptNext=false;throw Error('simulated power loss')}await fn()}, 
 async runAsync(sql,uid,time,local,previous){
  assert.ok(sql.includes('UPDATE profiles'));
  assert.equal(local,localId);
  assert.equal(previous,owner);
  owner=uid;
  return {changes:1};
 }
};
const dependencies={
 '@/data/repositories/profile-repository':{
  getLocalIdentityProfile:async()=>({id:localId,remoteUserId:owner})
 },
 '@/data/repositories/sync-runtime-repository':{countPendingSync:async()=>0},
 '@/services/auth/supabase-client':{getSupabaseClient:()=>client},
 '@/services/media/cloud-audio-storage':{
   ensureMemoryAudioCached:async(_db,m,u,opt)=>{
    assert.equal(u,'restored-owner-uid');assert.equal(opt.verifyFromCloud,true);
    totalDownloaded++;if(corrupt)throw Error('damaged');
    return 'file:///audio.m4a';
   }
 },
 '@/services/media/cloud-photo-storage':{
   MEMORY_MEDIA_BUCKET:'emaus-private',
   ensureMemoryPhotoCached:async(_db,m,u,opt)=>{
    assert.equal(u,'restored-owner-uid');assert.equal(opt.verifyFromCloud,true);
    totalDownloaded++;if(corrupt)throw Error('damaged');
    return 'file:///photo.jpg';
   }
 },
 '@/services/media/media-sha256':{
   parseMediaIntegrityInfo:info=>info.metadata.emausSha256
     ? {sha256:info.metadata.emausSha256,bytes:123}:null
 },
 '@/data/repositories/memory-repository':{
   getMemoryById:async(_db,m)=>({id:m,type:m.includes('audio')?'audio':'photo'})
 },
 '@/services/sync/sync-engine':{
   syncNow:async()=>{
    if(failSync) return {status:'failed',message:'connection lost'};
    return {status:'success',pulled:7,conflicts:0}
   }
 },
 '@/services/sync/entity-adapter':{supportedSyncTables:tables},
 './recovery-checkpoint':{
  saveRecoveryCheckpoint:async(oldUserId,email)=>{checkpoint={oldUserId,email}},
  hasValidRecoveryCheckpoint:async(oldUserId,email)=>checkpoint?.oldUserId===oldUserId&&checkpoint?.email===email,
  clearRecoveryCheckpoint:async()=>{checkpoint=null},
 },
 './account-protection-policy':{
   normalizeRecoveryEmail:s=>s.toLowerCase().trim()
 }
};
const mod={exports:{}};
const output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,
 target:ts.ScriptTarget.ES2022}}).outputText;
vm.runInNewContext(output,{module:mod,exports:mod.exports,require:n=>{
 if(!dependencies[n])throw Error('Unexpected import: '+n);
 return dependencies[n];
},console},{filename:'recovery-service.ts'});
const svc=mod.exports;
const email='recovery@example.org';const pass='CorrectPassword123!';
(async()=>{
  // Guardar todo local cuando contiene un borrador, registro o un solo recuerdo.
  contentCount=1;
  await assert.rejects(svc.recoverExistingAccount(db,email,pass),/ya contiene/);
  assert.equal(signIns,0);
  contentCount=0;
  journalCount=1;
  await assert.rejects(svc.recoverExistingAccount(db,email,pass),/ya contiene/);
  assert.equal(signIns,0,'private journal must block account replacement');
  journalCount=0;
  remoteAnonRecords=1;
  await assert.rejects(svc.recoverExistingAccount(db,email,pass),/en la nube/);
  assert.equal(signIns,0);
  remoteAnonRecords=0;

  mediaRecords=[
   {id:'photo-1',type:'photo',media_object_path:'restored-owner-uid/memories/photo-1/original.jpg'},
   {id:'audio-2',type:'audio',media_object_path:'restored-owner-uid/memories/audio-2/original.m4a'}
  ];
  interruptNext=true;
  await assert.rejects(svc.recoverExistingAccount(db,email,pass),/simulated power loss/);
  assert.equal(owner,'anonymous-test-uid');
  assert.ok(checkpoint,'resume checkpoint should survive a crash after sign-in');
  const restored=await svc.recoverExistingAccount(db,email,pass,p=>progress.push(p));
  assert.equal(checkpoint,null,'clear checkpoint after owner rebind');
  assert.equal(owner,'restored-owner-uid');
  assert.equal(localId,'local-profile-1');
  assert.equal(restored.records,7);
  assert.equal(restored.unverifiedTables.length,0);
  assert.equal(restored.cloudRecordsExpected,0);
  assert.equal(restored.mediaTotal,2);
  assert.equal(restored.mediaRestored,2);
  assert.equal(restored.sha256Verified,1);
  assert.equal(restored.historicalUnverified,1);
  assert.equal(restored.complete,false, 'legacy without SHA must not claim full certification');
  assert.equal(signIns,2);
  assert.equal(totalDownloaded,2);
  assert.ok(progress.some(p=>p.phase==='media'));
  assert.ok(progress.some(p=>p.phase==='completed'));

  contentCount=1;
  const repeated=await svc.recoverExistingAccount(db,email,pass);
  assert.equal(owner,'restored-owner-uid');
  assert.equal(signIns,3);
  assert.equal(repeated.mediaRestored,2);
  networkError=true;
  const signinsBeforeNetworkError=signIns;
  await assert.rejects(svc.recoverExistingAccount(db,email,pass),/conexion|conexión/);
  assert.equal(signIns,signinsBeforeNetworkError,'must not sign in after network preflight failure');
  networkError=false;
  missingSession=true;
  const relogged=await svc.recoverExistingAccount(db,email,pass);
  assert.equal(relogged.mediaRestored,2);
  assert.equal(owner,'restored-owner-uid');

  corrupt=true;
  const withError=await svc.recoverExistingAccount(db,email,pass);
  assert.equal(withError.mediaRestored,0);
  assert.equal(withError.failedMediaIds.length,2);
  assert.equal(withError.complete,false);
  corrupt=false;
  contentCount=0;
  remoteOwnerRecords=1;
  const withGap=await svc.recoverExistingAccount(db,email,pass);
  assert.ok(withGap.unverifiedTables.length>0,'remote/local row discrepancy must be exposed');
  assert.equal(withGap.complete,false);
  remoteOwnerRecords=0;
  failSync=true;
  await assert.rejects(svc.recoverExistingAccount(db,email,pass),/connection lost/);
  failSync=false;
  assert.equal(owner,'restored-owner-uid','no owner loss on partial sync failure');

  await assert.rejects(svc.recoverExistingAccount(db,'another@example.org',pass),
   /otra cuenta|propietario/);
  console.log('RECOVERY_EMPTY_DESTINATION_ONLY=PASS');
  console.log('REMOTE_ANON_DATA_PROTECTED=PASS');
  console.log('ORIGINAL_OWNER_AND_LOCAL_ID_PRESERVED=PASS');
  console.log('RESTORED_MEDIA_WITH_SHA_REPORT=PASS');
  console.log('LEGACY_HASH_UNVERIFIED_NOT_MARKED_COMPLETE=PASS');
  console.log('RETRY_AND_PARTIAL_ERRORS_PRESERVE_DATA=PASS');
  console.log('FOREIGN_PERMANENT_ACCOUNT_REJECTED=PASS');
  console.log('CRASH_AFTER_SIGNIN_RESUMES_SAME_ACCOUNT=PASS');
  console.log('REMOTE_LOCAL_COUNT_MISMATCH_REJECTED_AS_COMPLETE=PASS');
  console.log('LOST_SESSION_REAUTHENTICATES_ONLY_SAME_UID=PASS');
  console.log('NETWORK_FAILURE_DOES_NOT_AUTHORIZE_RECOVERY=PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
