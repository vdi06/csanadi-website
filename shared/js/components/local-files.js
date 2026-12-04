export function downloadLocal(name,text,type='application/json;charset=utf-8'){
 const url=URL.createObjectURL(new Blob([text],{type}));let a,started=false;
 try{a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();started=true;}finally{try{a?.remove();}finally{if(started)setTimeout(()=>URL.revokeObjectURL(url),1200);else URL.revokeObjectURL(url);}}
}
function browserStore(){try{return globalThis.localStorage;}catch{return undefined;}}
const memory=new WeakMap(),withoutStore=new Map();
function pending(store){if(!store)return withoutStore;let m=memory.get(store);if(!m){m=new Map();memory.set(store,m);}return m;}
export function clearLocalListMemory(store,keys){const m=pending(store);for(const key of keys)m.delete(key);}
export function readLocalList(key,allowed,max,store=browserStore(),fallback=[]){
 const m=pending(store);let data;
 let raw,readable=false;try{raw=store.getItem(key);readable=true;}catch{}
 const entry=m.get(key);if(entry&&(!readable||(entry.observed?raw===entry.raw:raw===null)))data=entry.values;else {if(entry)m.delete(key);try{data=raw==null?fallback:JSON.parse(raw);}catch{data=[];}}
 return Array.isArray(data)?[...new Set(data.filter(x=>typeof x==='string'&&allowed.has(x)))].slice(0,max):[];
}
export function saveLocalList(key,values,store=browserStore()){
 const m=pending(store);let before,observed=false;try{before=store.getItem(key);observed=true;}catch{}
 try{const raw=JSON.stringify(values);store.setItem(key,raw);if(store.getItem(key)!==raw)throw Error("Storage write not confirmed");m.delete(key);return true;}catch{m.set(key,{values:[...values],raw:before,observed});return false;}
}
export async function importLocalJSON(file,max=65536){if(!file||!Number.isSafeInteger(file.size)||file.size<0||!Number.isSafeInteger(max)||max<1||file.size>max||(typeof file.arrayBuffer!=='function'&&typeof file.text!=='function'))throw Error('A fájl nem olvasható vagy túl nagy.');let text;if(typeof file.arrayBuffer==='function'){const bytes=await file.arrayBuffer();if(bytes.byteLength>max)throw Error('A fájl túl nagy.');text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}else{text=await file.text();}if(typeof text!=='string'||new TextEncoder().encode(text).length>max)throw Error('A fájl túl nagy.');return JSON.parse(text,(key,value)=>{if(['__proto__','constructor','prototype'].includes(key))throw Error('Tiltott JSON-kulcs.');if(typeof value==='number'&&!Number.isFinite(value))throw Error('Nem véges JSON-szám.');return value;});}

// Shared lock for cooperating personal operations, including bulk deletion.
export async function withLocalPersonalLock(operation,{nav=globalThis.navigator,isCurrent=()=>true}={}){
 const run=()=>{if(!isCurrent())throw Error('A személyes művelet megszakadt.');return operation();};
 if(typeof nav?.locks?.request==='function')return nav.locks.request('csanadi-personal-bulk-v1',{mode:'exclusive'},run);
 return run();
}
// Apply an explicit add/remove intent to the latest list, not a stale UI snapshot.
export async function setLocalListMembership(key,id,include,allowed,max,{store=browserStore(),nav=globalThis.navigator,isCurrent=()=>true}={}){
 if(typeof id!=='string'||!allowed.has(id)||typeof include!=='boolean'||!Number.isSafeInteger(max)||max<1)throw Error('Érvénytelen személyes listaelem.');
 return withLocalPersonalLock(()=>{
  if(!allowed.has(id))throw Error('A személyes listaelem már nem elérhető.');let original,observed=false;try{original=store.getItem(key);observed=true;}catch{}const values=readLocalList(key,allowed,max,store);const next=include?(values.includes(id)?values:[...values,id]):values.filter(value=>value!==id);
  if(next.length>max)throw Error('A személyes lista megtelt.');
  if(!isCurrent())throw Error('A személyes művelet megszakadt.');
  if(observed&&store.getItem(key)!==original)throw Error('A személyes lista időközben változott.');
  return {values:next,stored:saveLocalList(key,next,store)};
 },{nav,isCurrent});
}
