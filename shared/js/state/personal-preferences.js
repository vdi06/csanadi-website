import {withLocalPersonalLock} from "../components/local-files.js?v=5.9.123";
import {cleanDashboard} from "./dashboard30.js?v=5.9.123";
const ownString=(object,key)=>typeof key==='string'&&Object.hasOwn(object,key);
const KEY='csanadi.personal-settings.v1';
export const PROFILES=Object.freeze({visitor:'Látogató',student:'Tanuló',parent:'Szülő',teacher:'Pedagógus',athlete:'Sportoló',applicant:'Felvételiző',alumnus:'Öregdiák',custom:'Egyéni'});
// A függő és az utoljára olvasott érték tárolópéldányhoz kötött.
const personalMemory=new WeakMap();let personalWithoutStore;
// Storage is authoritative after a successful write. Keep an in-memory value
// only when persistence is unavailable, and discard it after import/deletion.
function browserStore(){try{return globalThis.localStorage;}catch{return undefined;}}
const HISTORY_KEY='csanadi.page-history.enabled.v1';
const historyPending=new WeakMap();let historyWithoutStore;
export function clearPersonalMemory(store,onlyProfile=false){
 if(store){if(!onlyProfile)historyPending.delete(store);personalMemory.delete(store);}
 else{personalWithoutStore=undefined;historyWithoutStore=undefined;}
}
// A failed write must not silently undo an explicit session preference.
// A malformed persisted flag is treated as disabled, not as consent.
export function getHistoryPreference(store=browserStore()){
 if(!store)return historyWithoutStore??true;
 const pending=historyPending.get(store);
 try{const actual=store.getItem(HISTORY_KEY);if(pending&&(pending.observed?actual===pending.raw:actual===null))return pending.value;historyPending.delete(store);return historyStorageEnabled(actual);}catch{return pending?.value??false;}
}
export function setHistoryPreference(enabled,store=browserStore()){
 if(typeof enabled!=='boolean')throw Error('Érvénytelen előzménybeállítás.');
 if(!store){historyWithoutStore=enabled;return false;}
 let raw,observed=false;try{raw=store.getItem(HISTORY_KEY);observed=true;}catch{}
 try{store.setItem(HISTORY_KEY,String(enabled));if(store.getItem(HISTORY_KEY)!==String(enabled))throw Error("Storage write not confirmed");historyPending.delete(store);return true;}
 catch{historyPending.set(store,{value:enabled,raw,observed});return false;}
}
/** Coordinated explicit history preference for callers that require the bulk lock. */
export async function setHistoryPreferenceLocked(enabled,{store=browserStore(),nav=globalThis.navigator,isCurrent=()=>true}={}){
 if(typeof enabled!=='boolean')throw Error('Érvénytelen előzménybeállítás.');
 return withLocalPersonalLock(()=>setHistoryPreference(enabled,store),{nav,isCurrent});
}
// Missing preference uses the original default; malformed values fail closed.
export const historyStorageEnabled=value=>value===null||value==='true';
export const cleanName=v=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,60).trimEnd():'';
export const HOME_ORDERS=Object.freeze({'default':['hero','carousel','numbers'],'numbers-first':['hero','numbers','carousel'],'carousel-hero-numbers':['carousel','hero','numbers'],'carousel-numbers-hero':['carousel','numbers','hero'],'numbers-hero-carousel':['numbers','hero','carousel'],'numbers-carousel-hero':['numbers','carousel','hero']});
export function sanitizePersonal(raw,allowed){
 const folders=Object.create(null), groups=Object.create(null);
 for(const [id,value] of Object.entries(raw?.folders||{}))if(allowed.has(id)&&cleanName(value))folders[id]=cleanName(value);
 for(const [id,value] of Object.entries(raw?.groups||{}))if(allowed.has(id)&&cleanName(value))groups[id]=cleanName(value);
 const heights=Object.create(null);for(const [id,value] of Object.entries(raw?.heights||{}))if(allowed.has(id)&&Number.isInteger(value)&&value>=100&&value<=360&&value%20===0)heights[id]=value;
 const charts=Object.create(null);for(const [id,types] of Object.entries({documents:['bar','horizontal','pie','donut','table'],collections:['bar','horizontal','pie','donut','table'],schoolYears:['bar','horizontal','line','area','table']}))if(types.includes(raw?.charts?.[id]))charts[id]=raw.charts[id];
 const widths=Object.create(null);for(const [id,value] of Object.entries(raw?.widths||{}))if(allowed.has(id)&&Number.isInteger(value)&&value>=40&&value<=100&&value%5===0)widths[id]=value;
 const chartSeries=Object.create(null);for(const id of ['documents','collections','schoolYears'])if(Array.isArray(raw?.chartSeries?.[id])&&raw.chartSeries[id].length<=60&&raw.chartSeries[id].every(x=>typeof x==='string'&&x.length<=150))chartSeries[id]=[...new Set(raw.chartSeries[id])];
 const groupOrder=Array.isArray(raw?.groupOrder)?[...new Set(raw.groupOrder.map(cleanName).filter(Boolean))].slice(0,66):[];
 const defaultChartOrder=['documents','collections','sports'];const chartOrder=Array.isArray(raw?.chartOrder)&&raw.chartOrder.length===3&&new Set(raw.chartOrder).size===3&&raw.chartOrder.every(x=>defaultChartOrder.includes(x))?[...raw.chartOrder]:defaultChartOrder;
 return {version:1,dashboard:cleanDashboard(raw?.dashboard),charts,heights,widths,chartSeries,groupOrder,chartOrder,profile:ownString(PROFILES,raw?.profile)?raw.profile:'visitor',folders,groups,homeOrder:ownString(HOME_ORDERS,raw?.homeOrder)?raw.homeOrder:'default'};
}
export function allowedPages(config){return new Set([...config.menu.items.flatMap(g=>g.children.map(p=>p.id)),...config.pagePreview.localPages.map(p=>p.id),...Object.keys(config.structure3?.primary||{})]);}
export function getPersonal(config,store){
 const target=store??browserStore(),entry=target?personalMemory.get(target):personalWithoutStore;
 let raw=entry?.value??null;
 if(target)try{
  const stored=target.getItem(KEY);
  if(entry?.pending&&(entry.observed?stored===entry.raw:stored===null))return sanitizePersonal(raw,allowedPages(config));
  // A corrupt persisted value is not a storage failure.
  try{raw=JSON.parse(stored??'null');}catch{raw=null;}
  personalMemory.set(target,{value:raw,pending:false});
 }catch{}
 return sanitizePersonal(raw,allowedPages(config));
}
export function setPersonal(config,value,store=browserStore()){
 const raw=sanitizePersonal(value,allowedPages(config));
 if(!store){personalWithoutStore={value:raw,pending:true};return false;}
 let before,observed=false;try{before=store.getItem(KEY);observed=true;}catch{}
 try{const text=JSON.stringify(raw);store.setItem(KEY,text);if(store.getItem(KEY)!==text)throw Error("Storage write not confirmed");personalMemory.set(store,{value:raw,pending:false});return true;}
 catch{personalMemory.set(store,{value:raw,pending:true,raw:before,observed});return false;}
}
const rolePages={visitor:['information-contact','news-latest','sports-results'],student:['information-timetable','news-calendar','information-daily'],parent:['information-documents','news-calendar','information-contact'],teacher:['information-timetable','information-documents','news-calendar'],athlete:['hub-sports-disciplines','hub-sports-results','hub-sports-lifestyle'],applicant:['admission-primary','admission-secondary','hub-admission-guide'],alumnus:['hub-school-history','hub-school-partners','hub-news'],custom:[]};
export function personalRecommendations(config,profile,excluded=[]){const allowed=allowedPages(config);const primary=ownString(rolePages,profile)?rolePages[profile]:rolePages.visitor;const neighbors=primary.flatMap(id=>config.pagePreview.catalog?.[id]?.contentMeta?.related||[]).filter(id=>typeof id==='string');return [...new Set([...primary,...neighbors,...(config.contentExpansion?.recommendations?.priorityOrder||[])])].filter(id=>allowed.has(id)&&!excluded.includes(id)).slice(0,3);}
export function cleanIds(value,allowed,max){if(!Array.isArray(value)||value.length>max||new Set(value).size!==value.length||value.some(id=>!allowed.has(id)))throw Error('Érvénytelen oldalazonosítók.');return [...value];}

// Legacy synchronous API. New UI writes must use patchPersonalLocked.
export function patchPersonal(config,update){if(typeof update!=='function')throw Error('Érvénytelen személyes művelet.');const p=getPersonal(config);const result=update(p);if(result&&typeof result.then==='function'){void Promise.resolve(result).catch(()=>{});throw Error('A személyes módosítás csak szinkron művelet lehet.');}return setPersonal(config,p);}

// Field-level operations run against the latest snapshot under the same lock as bulk deletion.
export async function patchPersonalLocked(config,update,{store=browserStore(),nav=globalThis.navigator,isCurrent=()=>true}={}){
 if(typeof update!=='function')throw Error('Érvénytelen személyes művelet.');
 return withLocalPersonalLock(()=>{let original,observed=false;try{original=store.getItem(KEY);observed=true;}catch{}const p=getPersonal(config,store);const result=update(p);if(result&&typeof result.then==='function'){void Promise.resolve(result).catch(()=>{});throw Error('A zárolt személyes módosítás csak szinkron művelet lehet.');}if(!isCurrent())throw Error('A személyes művelet megszakadt.');if(observed&&store.getItem(KEY)!==original)throw Error('A személyes beállítások időközben változtak.');return setPersonal(config,p,store);},{nav,isCurrent});
}
