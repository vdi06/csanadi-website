import {ASSET_REVISION} from "./release-check.js?v=5.9.113";
// Közös, korlátozott UTF-8 szállítás a helyi adatokhoz.
// A takarítás nem írhatja felül az eredeti betöltési hibát.
export function cancelBody(target){try{void Promise.resolve(target?.cancel?.()).catch(()=>{});}catch{/* Best effort. */}}
// A fetch-adapter vagy olvasó megszakítás után is függőben maradhat.
// Minden várakozás saját, azonnal eltávolított figyelőt kap; késői hiba nem lesz kezeletlen.
export function awaitAbortable(operation,signal,onLate){
 return new Promise((resolve,reject)=>{
  let done=false;const finish=(fn,value)=>{if(done)return;done=true;signal.removeEventListener('abort',abort);fn(value);};
  const abort=()=>finish(reject,signal.reason??new DOMException('Aborted','AbortError'));
  signal.addEventListener('abort',abort,{once:true});
  if(signal.aborted){abort();return;}
  let result;try{result=operation();}catch(error){finish(reject,error);return;}
  Promise.resolve(result).then(value=>{if(done){try{onLate?.(value);}catch{}return;}finish(resolve,value);},error=>finish(reject,error));
 });
}
export async function fetchText(url,{timeout=8000,maxBytes=4000000,refresh=false,cache,signal}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||!Number.isFinite(timeout)||timeout<=0)throw Error('Érvénytelen betöltési korlát.');
 const ctl=new AbortController(),start=performance.now(),abort=()=>ctl.abort(signal?.reason);
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(()=>ctl.abort(),timeout);
 let reader,response;
 try{
  ctl.signal.throwIfAborted();
  response=await awaitAbortable(()=>fetch(url,{signal:ctl.signal,cache:cache??(refresh?'no-store':'no-cache')}),ctl.signal,late=>cancelBody(late?.body));
  ctl.signal.throwIfAborted();
  if(!response.ok){const target=new URL(url,globalThis.location?.href??import.meta.url);throw Error('HTTP '+response.status+' – '+target.pathname);}
  const declared=Number(response.headers?.get?.('content-length'));
  if(declared>maxBytes)throw Error('Túl nagy JSON vagy szöveg.');
  let bytes=0,text='';
  if(response.body?.getReader){
   reader=response.body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});const parts=[];
   for(;;){ctl.signal.throwIfAborted();const {done,value}=await awaitAbortable(()=>reader.read(),ctl.signal);ctl.signal.throwIfAborted();if(done)break;bytes+=value.byteLength;if(bytes>maxBytes)throw Error('Túl nagy JSON vagy szöveg.');parts.push(decoder.decode(value,{stream:true}));}
   parts.push(decoder.decode());text=parts.join('');
  }else{ // Teszt- és régi környezet: csak utólagos bájthatár lehetséges.
   text=await awaitAbortable(()=>response.text(),ctl.signal);ctl.signal.throwIfAborted();bytes=new TextEncoder().encode(text).length;if(bytes>maxBytes)throw Error('Túl nagy JSON vagy szöveg.');
  }
  ctl.signal.throwIfAborted();
  return {text,bytes,elapsed:performance.now()-start,offlineDomain:response.headers?.get?.('x-csanadi-offline')==='domain'};
 }catch(error){cancelBody(reader??response?.body);throw error;}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);try{reader?.releaseLock();}catch{/* Az eredeti eredmény vagy hiba megmarad. */}}
}
const FORBIDDEN_JSON_KEYS=new Set(['__proto__','constructor','prototype']);
export function parseSafeJSON(text){return JSON.parse(text,(key,value)=>{if(FORBIDDEN_JSON_KEYS.has(key))throw Error('Tiltott JSON-kulcs.');if(typeof value==='number'&&!Number.isFinite(value))throw Error('Nem véges JSON-szám.');return value;});}
export async function fetchJSON(url,options={}){
 const {text,bytes,elapsed:fetchMs,offlineDomain}=await fetchText(url,options),start=performance.now();
 options.signal?.throwIfAborted();
 const data=parseSafeJSON(text);
 const parseMs=performance.now()-start;return {data,bytes,fetchMs,parseMs,elapsed:fetchMs+parseMs,offlineDomain};
}

// A nyilvános indulási konfiguráció lekérése különbözik a no-store élő frissítéstől.
export function fetchStartupConfig(url,{signal}={}){
 const target=new URL(url,import.meta.url);target.search='';target.hash='';target.searchParams.set('v',ASSET_REVISION);target.searchParams.set('startup','1');
 return fetchJSON(target,{cache:'reload',signal});
}
