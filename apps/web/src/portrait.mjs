import {ownedMediaPath} from './secure.mjs';
export const PORTRAIT_MEMORY_TITLE='Retrato principal de mi ser querido';
export function selectPortrait(rows,lovedOneId,uid){
 if(!lovedOneId||!uid)return null;
 return (rows??[]).filter(r=>r.loved_one_id===lovedOneId&&r.type==='photo'&&r.title===PORTRAIT_MEMORY_TITLE&&r.user_id===uid&&!r.deleted_at).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0]??null;
}
