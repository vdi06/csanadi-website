import {ASSET_REVISION,validateContentRelease} from "./release-check.js?v=5.9.113";
import {fetchJSON,fetchStartupConfig,awaitAbortable} from "./json-transport.js?v=5.9.113";
import {checkedNews,validateMenu} from "../menu-data.js?v=5.9.113";
import {checkedCalendar} from "../calendar-data.js?v=5.9.113";
import {checkedDocumentCenter} from "../document-data.js?v=5.9.113";
import {checkedMediaCenter} from "../media-data.js?v=5.9.113";
import {recordDataLoad} from "../layout-health.js?v=5.9.113";
import {expandMediaCatalog} from "./media-catalog.js?v=5.9.113";
import {attachStructure} from './hub-router.js?v=5.9.113';
import {ensurePage} from './page-loader.js?v=5.9.113';
import {validatePalette} from '../appearance.js?v=5.9.113';
import {recordConfig} from '../layout-health.js?v=5.9.113';
// A kapu utáni teljes, validált konfiguráció előkészítése külön, tesztelhető
// művelet. Csak a hívó aktiválhatja; késői eredmény nem kerül a live állapotba.
export async function loadFullStartupConfig(gate,url,{signal}={}){
 if(gate?.gateOnly!==true)throw Error('Hiányzó kapukonfiguráció.');
 const release=gate.release,schema=gate.schemaVersion;
 const {data:parsed,bytes,fetchMs,parseMs}=await fetchStartupConfig(url,{signal});
 signal?.throwIfAborted();recordConfig(bytes,fetchMs,parseMs);validateContentRelease(parsed);
 if(parsed.release!==release||parsed.schemaVersion!==schema||parsed.gateOnly)throw Error('Eltérő tartalmi kiadás.');
 const wait=operation=>signal?awaitAbortable(operation,signal):operation();
 const hydrated=await wait(()=>hydrateStartupDomains(parsed));
 const next=await wait(()=>attachStructure(hydrated));
 validateContentRelease(next);validatePalette(next);
 await wait(()=>ensurePage(next,'information-timetable'));
 signal?.throwIfAborted();validateMenu(next,{deferDocuments:true});
 Object.defineProperty(next,'__staticContent',{value:true});return next;
}
// Initial direct-link and gate startup share a single abort boundary. Validate
// before handing any state to the entry point; a late response is never published.
export async function loadInitialStartupConfig(url,{signal,gateOnly=false}={}){
 const wait=operation=>signal?awaitAbortable(operation,signal):operation();
 const {data:parsed,bytes,fetchMs,parseMs}=await fetchStartupConfig(url,{signal});
 signal?.throwIfAborted();recordConfig(bytes,fetchMs,parseMs);validateContentRelease(parsed);
 if(parsed?.schemaVersion!=="2.30"||!parsed.routes?.home||parsed.routes.gate!=="#/"||parsed.gate?.frames!==30||Boolean(parsed.gateOnly)!==gateOnly)throw Error("A honlap JSON-beállításai hibásak.");
 const hydrated=await wait(()=>hydrateStartupDomains(parsed));
 const next=await wait(()=>attachStructure(hydrated));
 if(next.gateOnly===true){if(!next.site?.fullName||!next.site?.crest||!next.adaptiveLayout||!next.theme)throw Error("Hiányos kapukonfiguráció.");}
 else {await wait(()=>ensurePage(next,"information-timetable"));validateMenu(next,{deferDocuments:true});}
 signal?.throwIfAborted();validateContentRelease(next);validatePalette(next);
 Object.defineProperty(next,"__staticContent",{value:true});return next;
}
export const DOMAIN_FILES=Object.freeze({news:"news/public.json",calendar:"calendar/school-year.json",documents:"documents/catalog.json",media:"media/catalog.json"});
const validDomainId=id=>typeof id==="string"&&Object.hasOwn(DOMAIN_FILES,id);
const validDomainData=(id,data)=>id==="news"?Array.isArray(data):data!==null&&typeof data==="object"&&!Array.isArray(data);
const base=new URL("../../data/",import.meta.url), states=new WeakMap();
// A kiadás és a validálás tényleges forrásai együtt alkotják a cache határát.
const contextFor=config=>[config.release,config.gateOnly,config.domains,config.domains?.files,config.menu,config.menu?.items,config.home];
const sameContext=(a,b)=>a.length===b.length&&a.every((value,i)=>value===b[i]);
function stateFor(config){
 const context=contextFor(config),old=states.get(config);
 if(old&&sameContext(old.context,context))return old;
 const state={context,records:new Map(),revalidating:new Map(),hydrating:new Map(),documents:null};states.set(config,state);return state;
}
const current=(config,state)=>states.get(config)===state&&sameContext(state.context,contextFor(config));
function requireCurrent(config,state){if(!current(config,state))throw Error('Elavult adatkör-konfiguráció.');}
export function assembleDomains(config, records){
 for(const id of Object.keys(DOMAIN_FILES)){const r=records[id];if(!r||r.id!==id||r.release!==config.release||r.schema!=="domain-1"||!validDomainData(id,r.data))throw Error("Hibás adatkör: "+id);}
 checkedNews({...config,publicNews:records.news.data});
 const full={...config,publicNews:records.news.data,home:{...config.home,calendar:records.calendar.data},documentCenter:records.documents.data,mediaCenter:expandMediaCatalog(records.media.data)};
 checkedCalendar(full);checkedDocumentCenter(full);checkedMediaCenter(full);return full;
}
function checkManifest(config){
 if(config.domains?.schema!=="domain-1"||Object.keys(config.domains.files||{}).length!==4||Object.entries(DOMAIN_FILES).some(([id,path])=>config.domains.files[id]!==path))throw Error("Érvénytelen adatkörjegyzék");
}
// Az azonos forrásállapothoz tartozó párhuzamos kérések összevonhatók.
export async function loadDomain(config,id){
 checkManifest(config);if(!validDomainId(id))throw Error("Ismeretlen adatkör");
 const state=stateFor(config),records=state.records;
 if(records.has(id))return records.get(id);
 const job=requestDomain(config,id,state);
 records.set(id,job);try{return await job;}catch(error){if(records.get(id)===job)records.delete(id);throw error;}
}
// A frissítő olvasás nem írja felül a már érvényesített teljes konfigurációt.
function requestDomain(config,id,state,refresh=false){
 return (async()=>{try{const u=new URL(DOMAIN_FILES[id],base);u.searchParams.set('v',ASSET_REVISION);const {data:record,bytes,elapsed,offlineDomain}=await fetchJSON(u,{refresh});requireCurrent(config,state);if(record?.id!==id||record.release!==config.release||record.schema!=="domain-1"||!validDomainData(id,record.data))throw Error("Hibás adatkör");
 // A független adatkörök teljes tartalmi ellenőrzése a gyorsítótár előtt történik.
 // A naptár és a hírek közötti hivatkozásokat az együttes összeállítás ellenőrzi.
 if(id==='news')checkedNews({...config,publicNews:record.data});
 else if(id==='documents')checkedDocumentCenter({...config,documentCenter:record.data});
 else if(id==='media')checkedMediaCenter({...config,mediaCenter:expandMediaCatalog(record.data)});
 recordDataLoad("domain",id,bytes,elapsed,true,offlineDomain);return record;}catch(error){recordDataLoad("domain",id,0,0,false);throw error;}})();
}
export async function revalidateDomain(config,id){
 checkManifest(config);if(!validDomainId(id))throw Error("Ismeretlen adatkör");
 const state=stateFor(config),jobs=state.revalidating;
 if(jobs.has(id))return jobs.get(id);
 const job=requestDomain(config,id,state,true);jobs.set(id,job);try{return await job;}finally{if(jobs.get(id)===job)jobs.delete(id);}
}
async function hydrate(config,startup){
 if(config.gateOnly)return config;checkManifest(config);
 const state=stateFor(config),key=startup?'startup':'full';
 if(state.hydrating.has(key))return state.hydrating.get(key);
 const ids=startup?['news','calendar','media']:Object.keys(DOMAIN_FILES);
 const reads=ids.map(id=>[id,loadDomain(config,id)]);
 const retained=new Map(ids.map(id=>[id,state.records.get(id)]));
 const job=(async()=>{
  const results=await Promise.allSettled(reads.map(async ([id,promise])=>[id,await promise]));
  requireCurrent(config,state);
  const failed=results.find(r=>r.status==='rejected');if(failed)throw failed.reason;
  const records=Object.fromEntries(results.map(r=>r.value));
  if(!startup)return assembleDomains(config,records);
  checkedNews({...config,publicNews:records.news.data});
  const full={...config,publicNews:records.news.data,home:{...config.home,calendar:records.calendar.data},mediaCenter:expandMediaCatalog(records.media.data)};
  checkedCalendar(full);checkedMediaCenter(full);return full;
 })();
 state.hydrating.set(key,job);
 try{return await job;}catch(error){
  // Csak ennek a próbának a bejegyzései üríthetők, újabb kérés nem.
  if(current(config,state))for(const [id,promise] of retained)if(state.records.get(id)===promise)state.records.delete(id);
  throw error;
 }finally{if(state.hydrating.get(key)===job)state.hydrating.delete(key);}
}
export async function hydrateDomains(config){return hydrate(config,false);}
// A dokumentumkatalógus nem szükséges a normál navigációhoz.
export async function hydrateStartupDomains(config){return hydrate(config,true);}
export async function ensureDocuments(config){
 if(config.documentCenter)return checkedDocumentCenter(config);
 checkManifest(config);const state=stateFor(config);
 if(state.documents)return state.documents;
 const initial=config.documentCenter,read=loadDomain(config,'documents'),retained=state.records.get('documents');
 const job=(async()=>{const record=await read;
  requireCurrent(config,state);
  if(config.documentCenter!==initial){
   // Az időközben beállított katalógust nem szabad korábbi adattal felülírni.
   return checkedDocumentCenter(config);
  }
  const checked=checkedDocumentCenter({...config,documentCenter:record.data});config.documentCenter=checked;return checked;
 })();
 state.documents=job;try{return await job;}catch(error){if(current(config,state)&&state.records.get('documents')===retained)state.records.delete('documents');throw error;}finally{if(state.documents===job)state.documents=null;}
}
