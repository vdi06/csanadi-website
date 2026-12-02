const KEY='csanadi.document-bookmarks.v1';
const validId=id=>typeof id==='string'&&/^[a-z0-9-]{1,120}$/.test(id);
export function cleanDocumentPosition(raw,item){
 if(!raw||!item||!validId(item.id)||item.status!=='available'||typeof item.file!=='string'||!item.file.trim()||raw.file!==item.file||raw.version!==(item.date||'')||!Number.isSafeInteger(raw.page)||raw.page<1||raw.page>Math.max(1,item.pageCount||item.pages?.length||1)||!Number.isFinite(raw.zoom)||raw.zoom<.65||raw.zoom>2.1)return null;
 const safeScroll=v=>Number.isFinite(v)&&v>=0?Math.min(v,1000000):0;
 return {id:item.id,file:item.file,version:item.date||'',page:raw.page,zoom:raw.zoom,plain:raw.plain===true,top:safeScroll(raw.top),left:safeScroll(raw.left)};
}
function read(store){const text=store.getItem(KEY);const raw=text===null?{}:JSON.parse(text);if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Érvénytelen könyvjelzőtár.');return raw;}
export function readDocumentPosition(item,store){try{const records=read(store??globalThis.localStorage);return cleanDocumentPosition(Object.hasOwn(records,item?.id)?records[item.id]:null,item);}catch{return null;}}
export function saveDocumentPosition(item,state,store){
 if(!validId(item?.id))return false;
 const p=cleanDocumentPosition({...state,file:item.file,version:item.date||''},item);if(!p)return false;
 try{store=store??globalThis.localStorage;const positions=read(store);delete positions[item.id];positions[item.id]=p;store.setItem(KEY,JSON.stringify(Object.fromEntries(Object.entries(positions).filter(([id])=>validId(id)).slice(-100))));return true;}catch{return false;}
}
export function removeDocumentPosition(item,store){if(!validId(item?.id))return false;try{store=store??globalThis.localStorage;const positions=read(store);delete positions[item.id];store.setItem(KEY,JSON.stringify(positions));return true;}catch{return false;}}
