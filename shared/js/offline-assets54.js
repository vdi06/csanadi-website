import {CONTENT_RELEASE} from './data/release-check.js?v=5.9';
const base=new URL('../../',import.meta.url),limit=4000000;
export function offlineAssetUrl(path,siteBase=base){
 if(typeof path!=='string'||!/^\.\/shared\/assets\/(?:media|documents)\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:webp|png|jpe?g|pdf|txt)$/i.test(path))return null;
 const b=new URL(siteBase),u=new URL(path,b);if(u.origin!==b.origin||!u.pathname.startsWith(b.pathname+'shared/assets/'))return null;
 const rel=u.pathname.slice(b.pathname.length);if(!(/^(?:shared\/assets\/media\/.*\.(?:webp|png|jpe?g)|shared\/assets\/documents\/.*\.(?:pdf|txt))$/i.test(rel)))return null;
 u.search='?v='+CONTENT_RELEASE+'&offline=1';return u;
}
async function verifiedBytes(response,mime){
 if(!response?.ok||response.status!==200||response.redirected||response.type==='opaque'||/(?:^|,)\s*(?:private|no-store)(?:\s*[,=]|\s*$)/i.test(response.headers.get('cache-control')||'')||/(?:^|,)\s*(?:\*|cookie|authorization)\s*(?:,|$)/i.test(response.headers.get('vary')||''))throw Error('A fájl nem tárolható offline.');
 if((response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!==mime)throw Error('Nem megfelelő offline fájltípus.');
 if(Number(response.headers.get('content-length'))>limit)throw Error('A fájl nagyobb a 4 MB-os offline korlátnál.');
 let reader;try{reader=response.body.getReader();const parts=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){void reader.cancel().catch(()=>{});throw Error('A fájl nagyobb a 4 MB-os offline korlátnál.');}parts.push(value);}if(!size)throw Error('Üres fájl.');const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength;}return bytes;}finally{try{reader?.releaseLock();}catch{}}
}
export async function saveOfflineAsset(path,{siteBase=base,nav=globalThis.navigator,storage=globalThis.caches,fetcher=globalThis.fetch,signal}={}){
 const u=offlineAssetUrl(path,siteBase);if(!u)throw Error('Ez a fájl nem menthető offline olvasásra.');if(!nav?.serviceWorker?.controller||!storage)throw Error('Az offline tárolás még nem aktív. Nyisd meg újra a honlapot online.');
 const response=await fetcher(u,{credentials:'same-origin',redirect:'error',signal});const mime={webp:'image/webp',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',pdf:'application/pdf',txt:'text/plain'}[u.pathname.split('.').pop().toLowerCase()];const bytes=await verifiedBytes(response,mime);signal?.throwIfAborted();
 const key='csanadi-public:'+new URL(siteBase).href+':'+CONTENT_RELEASE+':assets';if(!(await storage.keys()).includes(key))throw Error('A fájl nem került az offline tárba (méret, formátum vagy tárhelykorlát).');const saved=await (await storage.open(key)).match(u.href);if(!saved)throw Error('A fájl nem került az offline tárba (méret, formátum vagy tárhelykorlát).');const cached=await verifiedBytes(saved,mime);signal?.throwIfAborted();if(cached.length!==bytes.length||cached.some((b,i)=>b!==bytes[i]))throw Error('A gyorsítótárban korábbi fájl maradt; a mentés nem igazolható.');return true;
}
/** Caller sets a URL only for publicly downloadable records. Stale callbacks cannot alter a newer view. */
export function createOfflineSaveControl({save=saveOfflineAsset}={}){
 const host=document.createElement('span'),button=document.createElement('button'),status=document.createElement('span'),spinner=document.createElement('span');spinner.className='spinner-border spinner-sm';spinner.setAttribute('data-csanadi-component','publicSpinner');spinner.setAttribute('aria-hidden','true');spinner.hidden=true;host.className='offline-save-control';button.type='button';button.className='adaptive-control btn-outline theme-secondary';button.textContent='Mentés offline olvasásra';status.setAttribute('role','status');status.className='offline-save-status';host.append(button,spinner,status);const busy=value=>{host.setAttribute('aria-busy',String(value));spinner.hidden=!value;};let path=null,serial=0,controller=null,disposed=false;
 const setPath=value=>{if(disposed)return;serial++;controller?.abort();controller=null;path=offlineAssetUrl(value)?value:null;host.hidden=!path;button.disabled=!path;status.textContent='';busy(false);};
 button.addEventListener('click',async()=>{if(disposed||!path||button.disabled||!host.isConnected||host.hidden)return;const ticket=++serial;controller=new AbortController();button.disabled=true;busy(true);status.textContent='Mentés…';try{if(await save(path,{signal:controller.signal})!==true)throw Error('Az offline mentés nem igazolható.');if(ticket===serial&&!disposed&&host.isConnected)status.textContent='Offline másolat mentve.';}catch(error){if(ticket===serial&&!disposed&&host.isConnected)status.textContent=error.message||'Offline mentés sikertelen.';}finally{if(ticket===serial&&!disposed){button.disabled=false;busy(false);controller=null;}}});setPath(null);
 return {element:host,setPath,destroy(){if(disposed)return;setPath(null);disposed=true;}};
}
