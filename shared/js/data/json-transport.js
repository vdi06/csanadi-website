// Közös, korlátozott UTF-8 szállítás a helyi adatokhoz.
export async function fetchText(url,{timeout=8000,maxBytes=4000000,refresh=false,cache,signal}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||!Number.isFinite(timeout)||timeout<=0)throw Error('Érvénytelen betöltési korlát.');
 const ctl=new AbortController(),start=performance.now(),abort=()=>ctl.abort(signal?.reason);
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(()=>ctl.abort(),timeout);
 let reader;
 try{
  const response=await fetch(url,{signal:ctl.signal,cache:cache??'no-cache'});
  if(!response.ok){const target=new URL(url,globalThis.location?.href??import.meta.url);throw Error('HTTP '+response.status+' – '+target.pathname);}
  const declared=Number(response.headers?.get?.('content-length'));
  if(declared>maxBytes){void response.body?.cancel?.().catch(()=>{});throw Error('Túl nagy JSON vagy szöveg.');}
  let bytes=0,text='';
  if(response.body?.getReader){
   reader=response.body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});const parts=[];
   for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>maxBytes)throw Error('Túl nagy JSON vagy szöveg.');parts.push(decoder.decode(value,{stream:true}));}
   parts.push(decoder.decode());text=parts.join('');
  }else{ // Teszt- és régi környezet: csak utólagos bájthatár lehetséges.
   text=await response.text();bytes=new TextEncoder().encode(text).length;if(bytes>maxBytes)throw Error('Túl nagy JSON vagy szöveg.');
  }
  return {text,bytes,elapsed:performance.now()-start};
 }catch(error){if(reader){void reader.cancel().catch(()=>{});}throw error;}
 finally{reader?.releaseLock();clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
export async function fetchJSON(url,options={}){
 const {text,bytes,elapsed:fetchMs}=await fetchText(url,options),start=performance.now();
 const data=JSON.parse(text,(key,value)=>{if(['__proto__','constructor','prototype'].includes(key))throw Error('Tiltott JSON-kulcs.');if(typeof value==='number'&&!Number.isFinite(value))throw Error('Nem véges JSON-szám.');return value;});
 const parseMs=performance.now()-start;return {data,bytes,fetchMs,parseMs,elapsed:fetchMs+parseMs};
}
