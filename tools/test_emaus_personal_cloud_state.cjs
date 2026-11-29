'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const mobile=path.resolve(__dirname,'../apps/mobile');
const ts=require(path.join(mobile,'node_modules/typescript'));
const src=fs.readFileSync(path.join(mobile,'src/services/sync/personal-cloud-state.ts'),'utf8');
const output=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const exported={};
vm.runInNewContext(output,{exports:exported,require:n=>{
 assert.equal(n,'@/services/auth/supabase-client');return{getSupabaseClient:()=>null};
}}, {filename:'personal-cloud-state.ts'});
const {mergePersonalState,validatePersonalState}=exported;
const prefs={showTimeSinceLoss:true,dailyNotifications:false,specialDateNotifications:false,
 dailyHour:8,dailyMinute:0,showLovedOneName:false};
const revised={...prefs,dailyNotifications:true,dailyHour:19,showLovedOneName:true};
const visit=(n,last)=>({journeyId:'11-22',stageId:'first_days',firstVisitedAt:'2026-08-01T11:00:00Z',
 lastVisitedAt:last,visitCount:n});
const stage2={journeyId:'11-22',stageId:'nine_days',
 firstVisitedAt:'2026-08-05T11:00:00Z',lastVisitedAt:'2026-08-05T11:00:00Z',visitCount:1};
const state=(preferences,preferencesUpdatedAt,visits)=>({version:1,preferences,preferencesUpdatedAt,visits});
const old='2026-08-01T11:00:00Z',recent='2026-10-01T11:00:00Z';
const fresh=state(prefs,recent,[]);
const cloud=state(revised,old,[visit(3,'2026-08-09T11:00:00Z'),stage2]);
const actual=mergePersonalState(fresh,cloud,true);
assert.equal(actual.preferences.dailyNotifications,true,'new phone must restore configured preferences');
const deliberateReset=state(prefs,'2026-10-09T20:00:00Z',[]);
const noOverride=mergePersonalState(deliberateReset,cloud,false);
assert.equal(noOverride.preferences.dailyNotifications,false,'explicit reset to defaults must not be reverted');
assert.equal(noOverride.preferencesUpdatedAt,deliberateReset.preferencesUpdatedAt);
assert.equal(actual.preferences.showLovedOneName,true);
assert.equal(actual.visits.length,2);
assert.equal(actual.visits[0].visitCount,3);
assert.equal(actual.visits[0].lastVisitedAt,'2026-08-09T11:00:00Z');

const local=state({...revised,dailyHour:20},recent,
 [visit(2,'2026-08-07T11:00:00Z')]);
const merged=mergePersonalState(local,cloud);
assert.equal(merged.preferences.dailyHour,20,'latest local preference must win');
assert.equal(merged.visits[0].visitCount,3,'max visit count must survive');
assert.equal(merged.visits.length,2,'remote stage may not disappear');
assert.equal(merged.visits[0].lastVisitedAt,'2026-08-09T11:00:00Z');
assert.equal(mergePersonalState(cloud,cloud).visits.length,2);

for(const broken of [
 {version:42,preferences:prefs,preferencesUpdatedAt:old,visits:[]},
 state({...prefs,dailyMinute:99},old,[]),
 state(prefs,old,[{...visit(1,old),stageId:'evil'}]),
 state(prefs,old,[{...visit(1,old),visitCount:-1}]),
 state(prefs,old,[visit(1,old),visit(1,old)]),
 state(prefs,'invalid',[]),
 state(prefs,old,[{...visit(1,old),firstVisitedAt:recent}]),
 state(prefs,old,Array(241).fill(stage2))
]) assert.throws(()=>validatePersonalState(broken));

assert.equal(validatePersonalState(null),null);
assert.equal(validatePersonalState(cloud).visits.length,2);
const sameTime=state({...prefs,showTimeSinceLoss:false},old,[visit(1,old)]);
const sameButOther=state(prefs,old,[visit(1,old)]);
assert.throws(()=>mergePersonalState(sameTime,sameButOther),/conflicto/);

const script=fs.readFileSync(path.join(mobile,'src/services/sync/sync-engine.ts'),'utf8');
assert.ok(script.includes('await syncPersonalState(db, localProfile.id, session.user.id)'));
const code=src.replace(/\/\/.*$/gm,'');
assert.ok(!code.includes('biometric_lock'));
assert.ok(!code.includes('protect_screen_capture'));
assert.ok(!code.includes('service_role'));
console.log('RESTORE_PERSONAL_PREFS_ON_FRESH_PHONE=PASS');
console.log('INTENTIONAL_RESET_TO_DEFAULTS_PRESERVED=PASS');
console.log('MERGE_JOURNEY_STAGES_NO_DUPLICATES=PASS');
console.log('LOCAL_FRESHER_PREFERENCE_WINS=PASS');
console.log('MALFORMED_AND_DUPLICATE_STATE_REJECTED=PASS');
console.log('DEVICE_SECURITY_FLAGS_ARE_NEVER_RESTORED=PASS');
console.log('SYNC_ENGINE_INTEGRATION=PASS');

// PostgreSQL jsonb serializes object keys in a different order from JS literals.
const jsonbOrder = value => Array.isArray(value) ? value.map(jsonbOrder)
  : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort((a,b)=>a.length-b.length||a.localeCompare(b)).map(k=>[k,jsonbOrder(value[k])]))
    : value;
const persisted = state(revised, recent, [stage2,visit(3,'2026-08-09T11:00:00Z')]);
const returned = jsonbOrder(persisted);
assert.notEqual(JSON.stringify(persisted.preferences),JSON.stringify(returned.preferences));
assert.doesNotThrow(()=>mergePersonalState(persisted,returned), 'equal values at equal timestamps must not be a conflict');
assert.equal(JSON.stringify(validatePersonalState(persisted)),JSON.stringify(validatePersonalState(returned)), 'canonical JSON must be stable after cloud roundtrip');
assert.throws(()=>mergePersonalState(persisted,jsonbOrder(state({...revised,dailyHour:22},recent,persisted.visits))),/conflicto/);
console.log('JSONB_ROUNDTRIP_DOES_NOT_CREATE_FALSE_CONFLICT=PASS');
