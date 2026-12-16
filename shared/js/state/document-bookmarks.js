import {withLocalPersonalLock} from '../components/local-files.js?v=5.9.130';
const KEY='csanadi.document-bookmarks.v1';
const validId=id=>typeof id==='string'&&/^[a-z0-9-]{1,120}$/.test(id);
export function cleanDocumentPosition(raw,item){
 if(!raw||!item||!validId(item.id)||item.status!=='available'||typeof item.file!=='string'||!item.file.trim()||raw.file!==item.file||raw.version!==(item.date||'')||!Number.isSafeInteger(raw.page)||raw.page<1||raw.page>Math.max(1,item.pageCount||item.pages?.length||1)||!Number.isFinite(raw.zoom)||raw.zoom<.65||raw.zoom>2.1)return null;
 const safeScroll=v=>Number.isFinite(v)&&v>=0?Math.min(v,1000000):0;
 return {id:item.id,file:item.file,version:item.date||'',page:raw.page,zoom:raw.zoom,plain:raw.plain===true,top:safeScroll(raw.top),left:safeScroll(raw.left)};
}
function parseRecords(text){const raw=text===null?{}:JSON.parse(text);if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Érvénytelen könyvjelzőtár.');return raw;}
function read(store){return parseRecords(store.getItem(KEY));}
export function readDocumentPosition(item,store){try{const records=read(store??globalThis.localStorage);return cleanDocumentPosition(Object.hasOwn(records,item?.id)?records[item.id]:null,item);}catch{return null;}}
export function saveDocumentPosition(item,state,store){
 if(!validId(item?.id))return false;
 const p=cleanDocumentPosition({...state,file:item.file,version:item.date||''},item);if(!p)return false;
 try{store=store??globalThis.localStorage;const original=store.getItem(KEY),positions=parseRecords(original);delete positions[item.id];positions[item.id]=p;const next=JSON.stringify(Object.fromEntries(Object.entries(positions).filter(([id])=>validId(id)).slice(-100)));if(store.getItem(KEY)!==original)return false;store.setItem(KEY,next);return store.getItem(KEY)===next;}catch{return false;}
}
export function removeDocumentPosition(item,store){if(!validId(item?.id))return false;try{store=store??globalThis.localStorage;const original=store.getItem(KEY),positions=parseRecords(original);delete positions[item.id];const next=JSON.stringify(positions);if(store.getItem(KEY)!==original)return false;store.setItem(KEY,next);return store.getItem(KEY)===next;}catch{return false;}}

/** Read-only recovery proposal for structurally damaged but parseable stores.
 * Invalid raw JSON is preserved; never guess missing document positions. */
export function inspectBookmarkRecovery(items,store=globalThis.localStorage){
 const original=store.getItem(KEY);if(original===null)return {original:null,records:{},kept:0,rejected:0,recoverable:true};
 if(typeof original!=='string'||new TextEncoder().encode(original).length>1000000)throw Error('A könyvjelzőtár túl nagy vagy olvashatatlan.');
 let raw;try{raw=JSON.parse(original);}catch{return {original,records:null,kept:0,rejected:null,recoverable:false};}
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {original,records:null,kept:0,rejected:null,recoverable:false};
 const index=new Map(items.map(item=>[item.id,item])),entries=Object.entries(raw),valid=[];
 for(const [id,value] of entries){const pos=cleanDocumentPosition(value,index.get(id));if(pos)valid.push([id,pos]);}
 const kept=valid.slice(-100);return {original,records:Object.fromEntries(kept),kept:kept.length,rejected:entries.length-kept.length,recoverable:true};
}
export function applyBookmarkRecovery(items,expectedOriginal,store=globalThis.localStorage,{approved=false}={}){
 if(approved!==true)throw Error('A helyreállítást külön jóvá kell hagyni.');
 const plan=inspectBookmarkRecovery(items,store);if(plan.original!==expectedOriginal)throw Error('A könyvjelzőtár időközben változott.');
 if(!plan.recoverable||plan.original===null)throw Error('Nem helyreállítható könyvjelzőtár.');
 if(plan.rejected===0)return plan;const next=JSON.stringify(plan.records);if(store.getItem(KEY)!==expectedOriginal)throw Error('A könyvjelzőtár időközben változott.');
 try{store.setItem(KEY,next);if(store.getItem(KEY)!==next)throw Error('A tároló nem igazolta vissza a könyvjelző-helyreállítást.');}catch(error){let restored=false;try{if(store.getItem(KEY)===next)store.setItem(KEY,expectedOriginal);restored=store.getItem(KEY)===expectedOriginal;}catch{}throw Error(restored?'A könyvjelző-helyreállítás megszakadt; az eredeti adat megmaradt.':'A könyvjelző-helyreállítás megszakadt; ellenőrizd a nyers adatot.',{cause:error});}return plan;
}

/** Explicit recovery under the shared lock; no additional public UI. */
export async function applyBookmarkRecoveryLocked(items,expectedOriginal,{store=globalThis.localStorage,approved=false,nav=globalThis.navigator,isCurrent=()=>true}={}){
 const snapshot=structuredClone(items);
 return withLocalPersonalLock(()=>applyBookmarkRecovery(snapshot,expectedOriginal,store,{approved}),{nav,isCurrent});
}
