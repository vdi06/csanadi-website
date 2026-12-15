import {LOGO_KEY,logoOptions,selectedLogo,notifyLogoChanged} from '../logo-selection.js?v=5.9.113';
import {cleanDashboard} from "./dashboard30.js?v=5.9.113";
import {cleanDocumentPosition} from "./document-bookmarks.js?v=5.9.113";
import {calendarEntries} from "../calendar-data.js?v=5.9.113";
import {allowedPages,getPersonal,sanitizePersonal,cleanIds,clearPersonalMemory,getHistoryPreference,PROFILES} from './personal-preferences.js?v=5.9.113';
import {widgetCatalog,cleanWidgetSizes,readWidgetPreferences,clearWidgetMemory} from '../personal-widgets.js?v=5.9.113';
import {preferences,normalizePreference,importedViewPreference} from '../layout-controller.js?v=5.9.113';
import {clearLocalListMemory,readLocalList,withLocalPersonalLock} from '../components/local-files.js?v=5.9.113';
import {currentAppearanceMode,clearAppearanceMemory} from '../appearance.js?v=5.9.113';
const keys={personal:'csanadi.personal-settings.v1',favorites:'csanadi.page-favorites.v1',history:'csanadi.page-history.v1',historyEnabled:'csanadi.page-history.enabled.v1',widgets:'csanadi.personal-widgets.v1',sizes:'csanadi.personal-widget-sizes.v1',grouped:'csanadi.widget-grouped.v1',documents:'csanadi.document-favorites.v1',events:'csanadi-calendar-saved-v1',news:'csanadi.news-saved.v1',layout:'csanadi-adaptive-preferences-v1',bookmarks:'csanadi.document-bookmarks.v1'};
const newsIds=config=>new Set((config.publicNews||[]).map(x=>x.id));
const eventIds=config=>new Set(calendarEntries(config).map(x=>x.id));
const json=(store,k,fallback)=>{try{const s=store.getItem(k);return s===null?fallback:JSON.parse(s);}catch{return fallback;}};
function snapshotBookmarks(config,store){try{const text=store.getItem(keys.bookmarks);const value=text===null?{}:JSON.parse(text);if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>100)return null;return cleanBookmarks(config,value);}catch{return null;}}
function cleanBookmarks(config,raw,strict=false){if(raw==null)return null;if(typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length>100){if(strict)throw Error('Érvénytelen könyvjelzőlista.');return {};}const out={};for(const [id,p] of Object.entries(raw)){const item=config.documentCenter.items.find(x=>x.id===id);const pos=cleanDocumentPosition(p,item);if(pos)out[id]=pos;else if(strict)throw Error('Érvénytelen dokumentumkönyvjelző.');}return out;}
export function bundleSnapshot(config,store=localStorage,includeHistory=false){let native;try{native=globalThis.localStorage;}catch{}const useRuntime=store===native;const theme=currentAppearanceMode(config,store);const layout=useRuntime?preferences():normalizePreference(json(store,keys.layout,null));const historyEnabled=getHistoryPreference(store);const allow=allowedPages(config),widgets=new Set(widgetCatalog(config).flatMap(g=>g.items.map(x=>x.id))),docs=new Set(config.documentCenter.items.map(x=>x.id));const list=(key,allowed,max,fallback=[])=>{return readLocalList(key,allowed,max,store,fallback);};const widgetState=readWidgetPreferences(config,store);return {schema:'csanadi-personal-1',theme,logo:selectedLogo(config,store),layout,personal:getPersonal(config,store),favorites:list(keys.favorites,allow,100),historyEnabled,history:includeHistory===true&&historyEnabled?list(keys.history,allow,20):null,widgets:widgetState.selection,sizes:widgetState.sizes,grouped:widgetState.grouped,documents:list(keys.documents,docs,docs.size),events:list(keys.events,eventIds(config),eventIds(config).size),news:list(keys.news,newsIds(config),newsIds(config).size),bookmarks:snapshotBookmarks(config,store)};}
/** Snapshot cooperating personal stores without interleaving a bulk transaction. */
export async function bundleSnapshotLocked(config,{store=globalThis.localStorage,includeHistory=false,nav=globalThis.navigator,isCurrent=()=>true}={}){
 return withLocalPersonalLock(()=>bundleSnapshot(config,store,includeHistory),{nav,isCurrent});
}
export function validateBundle(config,raw){if(!raw||(raw.logo!==undefined&&!['original','alternative'].includes(raw.logo))||raw.schema!=='csanadi-personal-1'||!config.appearance.cycle.includes(raw.theme)||raw.layout?.version!==1||raw.personal?.version!==1||Array.isArray(raw.personal)||Array.isArray(raw.layout)||(raw.personal.profile!==undefined&&(typeof raw.personal.profile!=='string'||!Object.hasOwn(PROFILES,raw.personal.profile)))||typeof raw.historyEnabled!=='boolean'||typeof raw.grouped!=='boolean'||typeof raw.layout.remember!=='boolean')throw Error('Érvénytelen személyes mentés.');if(raw.personal.dashboard!=null)cleanDashboard(raw.personal.dashboard,{strict:true});const layout=normalizePreference(raw.layout);if(Object.entries(layout).some(([k,v])=>raw.layout[k]!==v))throw Error('Érvénytelen megjelenítési beállítás.');const allow=allowedPages(config),widgets=new Set(widgetCatalog(config).flatMap(g=>g.items.map(x=>x.id))),docs=new Set(config.documentCenter.items.map(x=>x.id));const sizes=cleanWidgetSizes(raw.sizes,widgets);if(!raw.sizes||typeof raw.sizes!=='object'||Array.isArray(raw.sizes)||Object.keys(raw.sizes).length!==Object.keys(sizes).length)throw Error('Érvénytelen widgetméret.');const imported=typeof window!=='undefined'?importedViewPreference(layout):{preference:layout,reason:null};return {schema:raw.schema,theme:raw.theme,...(raw.logo===undefined?{}:{logo:raw.logo==='alternative'&&logoOptions(config).available?'alternative':'original'}),layout:imported.preference,viewWarning:imported.reason,personal:sanitizePersonal(raw.personal,allow),favorites:cleanIds(raw.favorites,allow,100),historyEnabled:raw.historyEnabled,history:raw.history===null?null:cleanIds(raw.history,allow,20),widgets:cleanIds(raw.widgets,widgets,config.home.widgets.maxItems),sizes,grouped:raw.grouped,documents:cleanIds(raw.documents,docs,docs.size),events:raw.events==null?null:cleanIds(raw.events,eventIds(config),eventIds(config).size),news:raw.news==null?null:cleanIds(raw.news,newsIds(config),newsIds(config).size),bookmarks:cleanBookmarks(config,raw.bookmarks,true)};}
// Keep storage and the session handoff consistent. On failure, reverse the
// attempted writes and try every restoration independently (including session).
function commitPersonalChanges(config,store,session,changes,sessionValue,message){
 const handoff='csanadi-layout-import-once';
 const old=new Map([...changes.keys()].map(k=>[k,store.getItem(k)]));
 const oldSession=session.getItem(handoff),attempted=[];let sessionAttempted=false;
 const put=(target,key,value)=>value===null?target.removeItem(key):target.setItem(key,value);
 try{
  for(const [key,value] of changes){if(store.getItem(key)!==old.get(key))throw Error('A mentés időközben változott.');attempted.push(key);put(store,key,value);if(store.getItem(key)!==value)throw Error('A tároló nem igazolta vissza az írást.');}
  if(session.getItem(handoff)!==oldSession)throw Error('A munkamenet időközben változott.');sessionAttempted=true;put(session,handoff,sessionValue);
  if(session.getItem(handoff)!==sessionValue)throw Error('A munkamenet nem igazolta vissza az írást.');
  for(const [key,value] of changes)if(store.getItem(key)!==value)throw Error('A mentés időközben változott.');
  if(session.getItem(handoff)!==sessionValue)throw Error('A munkamenet időközben változott.');
 }catch(error){
  let incomplete=false;
  const restore=(target,key,value,written)=>{
   try{const actual=target.getItem(key);if(actual===value)return;if(actual!==written){incomplete=true;return;}put(target,key,value);if(target.getItem(key)!==value)incomplete=true;}catch{incomplete=true;}
  };
  if(sessionAttempted)restore(session,handoff,oldSession,sessionValue);
  for(const key of attempted.reverse())restore(store,key,old.get(key),changes.get(key));
  if(incomplete)throw Error(message+' A korábbi állapot teljes visszaállítása nem sikerült.',{cause:error});
  throw Error(message,{cause:error});
 }
 clearAppearanceMemory(config,store);
 clearPersonalMemory(store);
 clearWidgetMemory(store);
 clearLocalListMemory(store,[...changes.keys()]);
 if(changes.has(LOGO_KEY))notifyLogoChanged(config,store,{retry:true});
}
export function writeBundle(config,raw,store=localStorage,session=sessionStorage){
 const p=validateBundle(config,raw),changes=new Map([[config.appearance.storageKey,p.theme],[keys.personal,JSON.stringify(p.personal)],[keys.favorites,JSON.stringify(p.favorites)],[keys.historyEnabled,String(p.historyEnabled)],[keys.widgets,JSON.stringify(p.widgets)],[keys.sizes,JSON.stringify(p.sizes)],[keys.grouped,String(p.grouped)],[keys.documents,JSON.stringify(p.documents)],[keys.layout,p.layout.remember?JSON.stringify(p.layout):null]]);
 if(p.logo!==undefined)changes.set(LOGO_KEY,p.logo);
 if(p.bookmarks!==null)changes.set(keys.bookmarks,JSON.stringify(p.bookmarks));
 if(p.events!==null)changes.set(keys.events,JSON.stringify(p.events));
 if(p.news!==null)changes.set(keys.news,JSON.stringify(p.news));
 if(!p.historyEnabled||p.history!==null)changes.set(keys.history,JSON.stringify(p.historyEnabled?p.history||[]:[]));
 commitPersonalChanges(config,store,session,changes,p.layout.remember?null:JSON.stringify(p.layout),'Nem sikerült a beállításokat menteni. Ellenőrizd a böngésző tárhelyét.');
 return p;
}

/** Coordinated import for cooperating callers. Snapshot user data before waiting for the lock. */
export async function writeBundleLocked(config,raw,{store=globalThis.localStorage,session=globalThis.sessionStorage,nav=globalThis.navigator,isCurrent=()=>true}={}){
 const snapshot=structuredClone(raw);
 return withLocalPersonalLock(()=>writeBundle(config,snapshot,store,session),{nav,isCurrent});
}

/** Explicit deletion, never called during gate exit. Keeps all unrelated site keys. */
export function deletePersonalBundle(config,store=localStorage,session=sessionStorage){
 const changes=new Map([...Object.values(keys),config.appearance.storageKey,LOGO_KEY].map(k=>[k,null]));
 commitPersonalChanges(config,store,session,changes,null,'A helyi adatok törlése sikertelen.');return true;
}

/** Coordinate cooperating bulk actions across tabs; non-cooperating writers still need optimistic checks. */
export async function withPersonalTransaction(operation,{nav=globalThis.navigator,isCurrent=()=>true}={}){
 return withLocalPersonalLock(operation,{nav,isCurrent});
}
