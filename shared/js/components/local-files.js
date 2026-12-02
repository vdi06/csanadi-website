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
 if(m.has(key))data=m.get(key);else {let raw;try{raw=store.getItem(key);}catch{raw=null;}try{data=raw===null?fallback:JSON.parse(raw);}catch{data=[];}}
 return Array.isArray(data)?[...new Set(data.filter(x=>typeof x==='string'&&allowed.has(x)))].slice(0,max):[];
}
export function saveLocalList(key,values,store=browserStore()){
 const m=pending(store);try{store.setItem(key,JSON.stringify(values));m.delete(key);return true;}catch{m.set(key,[...values]);return false;}
}
export async function importLocalJSON(file,max=65536){if(!file||!Number.isSafeInteger(file.size)||file.size<0||!Number.isSafeInteger(max)||max<1||file.size>max||(typeof file.arrayBuffer!=='function'&&typeof file.text!=='function'))throw Error('A fájl nem olvasható vagy túl nagy.');let text;if(typeof file.arrayBuffer==='function'){const bytes=await file.arrayBuffer();if(bytes.byteLength>max)throw Error('A fájl túl nagy.');text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}else{text=await file.text();}if(typeof text!=='string'||new TextEncoder().encode(text).length>max)throw Error('A fájl túl nagy.');return JSON.parse(text,(key,value)=>{if(['__proto__','constructor','prototype'].includes(key))throw Error('Tiltott JSON-kulcs.');if(typeof value==='number'&&!Number.isFinite(value))throw Error('Nem véges JSON-szám.');return value;});}
