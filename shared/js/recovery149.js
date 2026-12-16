// Independent, same-scope recovery. No localStorage, IndexedDB or cookie access.
const randomNonce=()=>globalThis.crypto?.randomUUID?.()??`${Date.now()}-${Math.random().toString(36).slice(2)}`;
const probeSnapshot=Symbol("probeSnapshot");
const releasePattern=/^\d+\.\d+(?:\.\d+)?$/;
export function scopedCaches(keys,base){const prefix='csanadi-public:'+new URL(base).href+':';return keys.filter(k=>k.startsWith(prefix)&&/^\d+\.\d+(?:\.\d+)?:(?:core:[a-f0-9]+|startup:[a-f0-9]+|shell:[a-f0-9]+|core|startup|shell)$/.test(k.slice(prefix.length)));}
export function scopedWorkers(registrations,base){const scope=new URL(base).href,script=new URL('sw.js',scope);return registrations.filter(r=>r.scope===scope&&[r.active,r.waiting,r.installing].some(w=>w)&&[r.active,r.waiting,r.installing].filter(Boolean).every(w=>{try{const u=new URL(w.scriptURL);return u.origin===script.origin&&u.pathname===script.pathname;}catch{return false;}}));}
export function indexRelease(text){const explicit=/<html\b[^>]*\bdata-release=["']([^"']+)["']/i.exec(text)?.[1];const refs=[...text.matchAll(/(?:cdn-start52|offline-register53)\.js\?v=([\d.]+)/g)].map(x=>x[1]);const all=[...(explicit?[explicit]:[]),...refs];if(!refs.length||!all.every(v=>releasePattern.test(v)&&v===all[0]))throw Error('Az indítóoldal kiadásjelölése hiányos vagy eltérő.');return all[0];}
export function moduleRelease(text){const versions=[...text.matchAll(/\.js\?v=([\d.]+)/g)].map(x=>x[1]);if(!versions.length||!versions.every(v=>v===versions[0]&&releasePattern.test(v)))throw Error('Eltérő JavaScript-modulhivatkozások.');return versions[0];}
async function boundedText(r,max=4000000){if(Number(r.headers?.get?.('content-length'))>max)throw Error('Túl nagy válasz.');const reader=r.body?.getReader();if(!reader){const t=await r.text();if(new TextEncoder().encode(t).length>max)throw Error('Túl nagy válasz.');return t;}const decoder=new TextDecoder('utf-8',{fatal:true});let size=0;const chunks=[];try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)throw Error('Túl nagy válasz.');chunks.push(decoder.decode(value,{stream:true}));}chunks.push(decoder.decode());return chunks.join('');}finally{try{await reader.cancel();}catch{}reader.releaseLock();}}
export async function inspectRelease(base,{fetcher=globalThis.fetch,nonce=randomNonce,signal}={}){
 const paths=['index.html','json/config.json','shared/data/gate-config.json','shared/js/data/release-check.js','shared/js/entry.js','shared/js/cdn-start52.js','shared/js/data/domain-loader.js'];
 const snapshots=new Map();const results=await Promise.all(paths.map(async path=>{const url=new URL(path,base);url.searchParams.set('recovery',nonce());const r=await fetcher(url,{cache:'no-store',credentials:'same-origin',redirect:'error',signal});if(!r.ok||r.redirected)throw Error(path+' – HTTP '+r.status);const text=await boundedText(r);snapshots.set(path,text);const release=path.endsWith('.html')?indexRelease(text):path.endsWith('release-check.js')?/CONTENT_RELEASE\s*=\s*["']([\d.]+)["']/.exec(text)?.[1]:path.endsWith('.js')?moduleRelease(text):JSON.parse(text)?.release;if(!releasePattern.test(release??''))throw Error(path+' – hiányzó kiadás.');return {path,release};}));
 const result={consistent:results.every(r=>r.release===results[0].release),release:results[0].release,files:results};Object.defineProperty(result,probeSnapshot,{value:paths.map(path=>snapshots.get(path))});return result;
}
export async function repair({base,storage,worker,inspect,confirm,nonce=randomNonce,route='',navigate}){
 // A fresh probe must precede any destructive operation; no cleanup on a broken deployment.
 const before=await inspect();if(!before.consistent)throw Error('A tárhelyen eltérő kiadások vannak. Nem törlünk gyorsítótárat.');
 const keys=storage?scopedCaches(await storage.keys(),base):[];const regs=worker?scopedWorkers(await worker.getRegistrations(),base):[];
 if(!await confirm({release:before.release,keys,workers:regs.length}))return {cancelled:true};
 const after=await inspect();if(!after.consistent||after.release!==before.release||(before[probeSnapshot]&&(!after[probeSnapshot]||before[probeSnapshot].some((text,i)=>text!==after[probeSnapshot][i]))))throw Error('A kiadás közben megváltozott. Nem történt törlés.');
 // Only the confirmed targets may be removed; re-evaluate after user interaction.
 const currentKeys=storage?scopedCaches(await storage.keys(),base):[];const currentRegs=worker?scopedWorkers(await worker.getRegistrations(),base):[];
 const signature=r=>JSON.stringify([r.scope,...['active','waiting','installing'].map(k=>r[k]?.scriptURL??null)]);
 const sameSet=(a,b)=>a.length===b.length&&a.slice().sort().every((x,i)=>x===b.slice().sort()[i]);
 if(!sameSet(keys,currentKeys)||!sameSet(regs.map(signature),currentRegs.map(signature)))throw Error('A gyorsítótár vagy a Service Worker közben megváltozott. Nem történt törlés. Ellenőrizd újra.');
 for(const r of currentRegs){if(!await r.unregister())throw Error('A régi Service Worker leválasztása nem sikerült. Zárd be a többi honlapfület, majd próbáld újra.');}
 let removed=0;for(const k of keys)if(await storage.delete(k))removed++;
 if(storage&&scopedCaches(await storage.keys(),base).length)throw Error('A gyorsítótár egy része nem törölhető vagy újra létrejött. Zárd be a többi honlapfület, majd ellenőrizd újra.');
 const dest=new URL('index.html',base);dest.searchParams.set('recovery',nonce());if(route.startsWith('#/')&&route.length<=2048)dest.hash=route;
 navigate(dest.href);return {removed,workers:regs.length};
}
export function mountRecovery(doc,win){const base=new URL('./',win.location.href),status=doc.getElementById('status'),list=doc.getElementById('files'),check=doc.getElementById('check'),fix=doc.getElementById('fix'),nav=win.navigator;let busy=false;
 const probe=async()=>{const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);try{return await inspectRelease(base,{signal:ctl.signal});}finally{clearTimeout(timer);}};
 const show=r=>{list.replaceChildren(...r.files.map(f=>{const li=doc.createElement('li');li.textContent=f.path+' – '+f.release;return li;}));status.textContent=r.consistent?'A hét ellenőrzött indítási állomány kiadása egyezik: '+r.release+'. Ha az oldal még hibázik, a célzott helyreállítás választható.':'A tárhelyen különböző kiadások vannak. Töltsd fel ugyanannak a kiadásnak minden fájlját; a gyorsítótár törlése ezt nem javítja.';fix.disabled=!r.consistent;};
 const run=async fn=>{if(busy)return;busy=true;check.disabled=fix.disabled=true;try{await fn();}catch(e){status.textContent='Az ellenőrzés vagy helyreállítás nem sikerült: '+e.message;fix.disabled=true;}finally{busy=false;check.disabled=false;}};
 check.onclick=()=>run(async()=>show(await probe()));
 fix.onclick=()=>run(async()=>{const result=await repair({base,storage:win.caches,worker:nav.serviceWorker,inspect:probe,route:win.location.hash,confirm:({release,keys,workers})=>win.confirm(`A tárhelyen egységes ${release} kiadás található. Törölhető ${keys.length} indítási gyorsítótár és leválasztható ${workers} honlaphoz tartozó Service Worker? A személyes beállítások, IndexedDB, Műhely-mentések és letöltött offline fájlok nem törlődnek. Zárd be a honlap többi lapját. Folytatod?`),navigate:url=>win.location.replace(url)});if(result.cancelled){status.textContent='Megszakítva. Semmit nem töröltünk.';fix.disabled=false;}else status.textContent='Helyreállítás elkészült. Újranyitás…';});
 check.click();
}
if(typeof document!=='undefined'&&typeof window!=='undefined'&&document.getElementById('check'))mountRecovery(document,window);
