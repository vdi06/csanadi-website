import {CONTENT_RELEASE} from './data/release-check.js?v=5.4';
const base=new URL('../../',import.meta.url),limit=4000000;
export function offlineAssetUrl(path,siteBase=base){
 if(typeof path!=='string'||!/^\.\/shared\/assets\/(?:media|documents)\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:webp|png|jpe?g|pdf|txt)$/i.test(path))return null;
 const b=new URL(siteBase),u=new URL(path,b);if(u.origin!==b.origin||!u.pathname.startsWith(b.pathname+'shared/assets/'))return null;
 const rel=u.pathname.slice(b.pathname.length);if(!(/^(?:shared\/assets\/media\/.*\.(?:webp|png|jpe?g)|shared\/assets\/documents\/.*\.(?:pdf|txt))$/i.test(rel)))return null;
 u.search='?v='+CONTENT_RELEASE+'&offline=1';return u;
}
export async function saveOfflineAsset(path,{siteBase=base,nav=globalThis.navigator,storage=globalThis.caches,fetcher=globalThis.fetch,signal}={}){
 const u=offlineAssetUrl(path,siteBase);if(!u)throw Error('Ez a fájl nem menthető offline olvasásra.');if(!nav?.serviceWorker?.controller||!storage)throw Error('Az offline tárolás még nem aktív. Nyisd meg újra a honlapot online.');
 const response=await fetcher(u,{credentials:'same-origin',redirect:'error',signal});if(!response.ok)throw Error('A fájl nem érhető el.');const length=Number(response.headers.get('content-length'));try{void response.body?.cancel().catch(()=>{});}catch{}if(length>limit)throw Error('A fájl nagyobb a 4 MB-os offline korlátnál.');
 const key='csanadi-public:'+new URL(siteBase).href+':'+CONTENT_RELEASE+':assets';if(!(await storage.keys()).includes(key))throw Error('A fájl nem került az offline tárba (méret, formátum vagy tárhelykorlát).');const saved=await (await storage.open(key)).match(u.href);if(!saved)throw Error('A fájl nem került az offline tárba (méret, formátum vagy tárhelykorlát).');try{void saved.body?.cancel().catch(()=>{});}catch{}return true;
}
/** Caller sets a URL only for publicly downloadable records. Stale callbacks cannot alter a newer view. */
export function createOfflineSaveControl({save=saveOfflineAsset}={}){
 const host=document.createElement('span'),button=document.createElement('button'),status=document.createElement('span');host.className='offline-save-control';button.type='button';button.className='adaptive-control btn-outline theme-secondary';button.textContent='Mentés offline olvasásra';status.setAttribute('role','status');status.className='offline-save-status';host.append(button,status);let path=null,serial=0,controller=null,disposed=false;
 const setPath=value=>{if(disposed)return;serial++;controller?.abort();controller=null;path=offlineAssetUrl(value)?value:null;host.hidden=!path;button.disabled=!path;status.textContent='';};
 button.addEventListener('click',async()=>{if(disposed||!path||button.disabled)return;const ticket=++serial;controller=new AbortController();button.disabled=true;status.textContent='Mentés…';try{await save(path,{signal:controller.signal});if(ticket===serial&&!disposed&&host.isConnected)status.textContent='Offline másolat mentve.';}catch(error){if(ticket===serial&&!disposed&&host.isConnected)status.textContent=error.message||'Offline mentés sikertelen.';}finally{if(ticket===serial&&!disposed){button.disabled=false;controller=null;}}});setPath(null);
 return {element:host,setPath,destroy(){if(disposed)return;setPath(null);disposed=true;}};
}
