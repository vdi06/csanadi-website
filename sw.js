/* Public content only. No CDN, editor, personal storage, or private files. */
import {CONTENT_RELEASE as RELEASE} from './shared/js/data/release-check.js?v=5.4';
export {RELEASE};
export function cachePolicy(scope){
 const base=new URL(scope);const prefix='csanadi-public:'+base.href+':';
 const pagePattern=/^shared\/data\/pages\/([a-z0-9-]{1,120})\.json$/;
 function classify(request){
  if(request.method!=='GET'||request.headers?.has('authorization')||request.headers?.has('range'))return null;
  const u=new URL(request.url);if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return null;
  const path=u.pathname.slice(base.pathname.length);
  if(request.mode==='navigate'&&!u.search&&['','index.html','offline.html'].includes(path))return {type:'navigation',path};
  const match=pagePattern.exec(path);if(match&&u.search==='?v='+RELEASE&&request.cache!=='no-store')return {type:'page',id:match[1]};
  const asset=/^shared\/assets\/(media|documents)\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(webp|png|jpe?g|pdf|txt)$/i.exec(path);
  if(asset&&request.cache !== 'no-store'&&u.search==='?v='+RELEASE+'&offline=1'&&((asset[1]==='media'&&/^(webp|png|jpe?g)$/i.test(asset[2]))||(asset[1]==='documents'&&/^(pdf|txt)$/i.test(asset[2]))))return {type:'asset',ext:asset[2].toLowerCase()};
  return null;
 }
 return {base,prefix,shell:prefix+RELEASE+':shell',pages:prefix+RELEASE+':pages',assets:prefix+RELEASE+':assets',offline:new URL('offline.html',base).href,classify};
}
const MAX_BYTES=1000000,MAX_PAGES=80,MAX_ASSET_BYTES=4000000,MAX_ASSETS=24;
function publicResponse(response){return response?.ok&&response.status===200&&response.type!=='opaque'&&!response.redirected&&!/(?:^|,)\s*(?:private|no-store)(?:\s*[,=]|\s*$)/i.test(response.headers.get('cache-control')||'')&&!/(?:^|,)\s*(?:\*|cookie|authorization)\s*(?:,|$)/i.test(response.headers.get('vary')||'');}
async function validPage(response,id){
 if(!publicResponse(response)||!/^application\/(?:[\w.+-]*\+)?json\b/i.test(response.headers.get('content-type')||'')||Number(response.headers.get('content-length'))>MAX_BYTES)return false;
 let reader;try{reader=response.clone().body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});let size=0;const parts=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){void reader.cancel().catch(()=>{});return false;}parts.push(decoder.decode(value,{stream:true}));}parts.push(decoder.decode());const data=JSON.parse(parts.join(''),(k,v)=>{if(['__proto__','constructor','prototype'].includes(k))throw Error('key');return v;});return data?.release===RELEASE&&data.id===id&&Array.isArray(data.items);}catch{return false;}finally{try{reader?.releaseLock();}catch{}}
}
async function validAsset(response,ext){
 if(!publicResponse(response))return false;
 const mime={webp:'image/webp',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',pdf:'application/pdf',txt:'text/plain'}[ext];
 if((response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!==mime||Number(response.headers.get('content-length'))>MAX_ASSET_BYTES)return false;
 let reader;try{reader=response.clone().body.getReader();let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_ASSET_BYTES){void reader.cancel().catch(()=>{});return false;}}return size>0;}catch{return false;}finally{try{reader?.releaseLock();}catch{}}
}
export function createOfflineHandler({scope,storage,fetcher}){
 const p=cachePolicy(scope);let writes=Promise.resolve();
 async function install(){const response=await fetcher(p.offline,{cache:'reload',credentials:'same-origin'});if(!publicResponse(response)||!/^text\/html\b/i.test(response.headers.get('content-type')||''))throw Error('Offline HTML nem elérhető.');if(!(await response.clone().text()).includes('data-release="'+RELEASE+'"'))throw Error('Eltérő offline kiadás.');await (await storage.open(p.shell)).put(p.offline,response);}
 async function activate(){for(const key of await storage.keys())if(key.startsWith(p.prefix)&&key!==p.shell&&key!==p.pages&&key!==p.assets)await storage.delete(key);}
 async function handle(request){const c=p.classify(request);if(!c)return fetcher(request);
  let response;try{response=await fetcher(request);}catch(error){
   try{const cache=await storage.open(c.type==='page'?p.pages:c.type==='asset'?p.assets:p.shell);const cached=await cache.match(c.type==='navigation'?p.offline:request);if(cached)return cached;}catch{}
   throw error;
  }
  // HTTP errors are never hidden by a stale cached page. A private/no-store
  // response removes any earlier public copy for this URL.
  if(c.type==='page'){
   const clone=response.clone();const task=writes.then(async()=>{const cache=await storage.open(p.pages);if(await validPage(clone,c.id)){await cache.put(request,clone);const keys=await cache.keys();for(const key of keys.slice(0,Math.max(0,keys.length-MAX_PAGES)))await cache.delete(key);}else{await cache.delete(request);}});writes=task.catch(()=>{});await writes;
  }
  if(c.type==='asset'){const clone=response.clone();const task=writes.then(async()=>{const cache=await storage.open(p.assets);if(await validAsset(clone,c.ext)){await cache.put(request,clone);const keys=await cache.keys();for(const key of keys.slice(0,Math.max(0,keys.length-MAX_ASSETS)))await cache.delete(key);}else await cache.delete(request);});writes=task.catch(()=>{});await writes;}
  return response;
 }
 return {policy:p,install,activate,handle};
}
if(typeof self!=='undefined'&&typeof self.skipWaiting==='function'&&self.registration?.scope){
 const offline=createOfflineHandler({scope:self.registration.scope,storage:self.caches,fetcher:(...args)=>self.fetch(...args)});
 self.addEventListener('install',event=>event.waitUntil(offline.install()));
 // No skipWaiting: an old open application must not switch release mid-session.
 self.addEventListener('activate',event=>event.waitUntil(offline.activate().then(()=>self.clients.claim())));
 self.addEventListener('fetch',event=>{if(offline.policy.classify(event.request))event.respondWith(offline.handle(event.request));});
}
