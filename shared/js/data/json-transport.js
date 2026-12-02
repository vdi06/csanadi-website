// Közös, korlátozott UTF-8 szállítás a helyi adatokhoz.
// A takarítás nem írhatja felül az eredeti betöltési hibát.
function cancelBody(target){try{void Promise.resolve(target?.cancel?.()).catch(()=>{});}catch{/* Best effort. */}}
export async function fetchText(url,{timeout=8000,maxBytes=4000000,refresh=false,cache,signal}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||!Number.isFinite(timeout)||timeout<=0)throw Error('Érvénytelen betöltési korlát.');
 const ctl=new AbortController(),start=performance.now(),abort=()=>ctl.abort(signal?.reason);
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(()=>ctl.abort(),timeout);
 let reader,response;
 try{
  ctl.signal.throwIfAborted();
  response=await fetch(url,{signal:ctl.signal,cache:cache??'no-cache'});
  ctl.signal.throwIfAborted();
  if(!response.ok){const target=new URL(url,globalThis.location?.href??import.meta.url);throw Error('HTTP '+response.status+' – '+target.pathname);}
  const declared=Number(response.headers?.get?.('content-length'));
  if(declared>maxBytes)throw Error('Túl nagy JSON vagy szöveg.');
  let bytes=0,text='';
  if(response.body?.getReader){
   reader=response.body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});const parts=[];
   for(;;){ctl.signal.throwIfAborted();const {done,value}=await reader.read();ctl.signal.throwIfAborted();if(done)break;bytes+=value.byteLength;if(bytes>maxBytes)throw Error('Túl nagy JSON vagy szöveg.');parts.push(decoder.decode(value,{stream:true}));}
   parts.push(decoder.decode());text=parts.join('');
  }else{ // Teszt- és régi környezet: csak utólagos bájthatár lehetséges.
   text=await response.text();ctl.signal.throwIfAborted();bytes=new TextEncoder().encode(text).length;if(bytes>maxBytes)throw Error('Túl nagy JSON vagy szöveg.');
  }
  ctl.signal.throwIfAborted();
  return {text,bytes,elapsed:performance.now()-start};
 }catch(error){cancelBody(reader??response?.body);throw error;}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);try{reader?.releaseLock();}catch{/* Az eredeti eredmény vagy hiba megmarad. */}}
}
export async function fetchJSON(url,options={}){
 const {text,bytes,elapsed:fetchMs}=await fetchText(url,options),start=performance.now();
 options.signal?.throwIfAborted();
 const data=JSON.parse(text,(key,value)=>{if(['__proto__','constructor','prototype'].includes(key))throw Error('Tiltott JSON-kulcs.');if(typeof value==='number'&&!Number.isFinite(value))throw Error('Nem véges JSON-szám.');return value;});
 const parseMs=performance.now()-start;return {data,bytes,fetchMs,parseMs,elapsed:fetchMs+parseMs};
}
