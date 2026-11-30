import {ASSET_REVISION} from "./release-check.js?v=4.0-r20";
import {fetchJSON} from "./json-transport.js?v=4.0-r20";
import {validatePageContent} from "../menu-data.js?v=4.0-r20";
import {recordDataLoad} from "../layout-health.js?v=4.0-r20";
const pending=new WeakMap();
const base=new URL("../../data/",import.meta.url);
export function storedPageId(config,routeId){
 if(typeof routeId!=='string'||!/^[a-z0-9-]+$/.test(routeId))throw Error('Érvénytelen oldalazonosító.');
 if(config.pagePreview?.schema!=="split-1"||routeId==="information-access"&&config.settings3?.access)return;
 if(Object.hasOwn(config.structure3?.primary||{},routeId)&&config.structure3.primary[routeId].topics.length>1&&!Object.hasOwn(config.structure3.aliases,routeId))return;
 const id=config.pagePreview.localPages.find(p=>p.id===routeId)?.parentId||routeId;
 const meta=config.pagePreview.catalog[id];
 if(!meta||!Object.hasOwn(config.pagePreview.catalog,id)||!/^[a-z0-9-]+$/.test(id))throw Error("Ismeretlen oldalazonosító.");
 return id;
}
export async function ensurePage(config,routeId){
 const id=storedPageId(config,routeId);if(!id)return;
 if(Object.hasOwn(config.pagePreview.pages,id))return config.pagePreview.pages[id];
 let cache=pending.get(config);if(!cache){cache=new Map();pending.set(config,cache);}
 if(cache.has(id))return cache.get(id);
 const task=(async()=>{
 try{const page=await readPage(config,id);config.pagePreview.pages[id]=page;return page;
 }catch(error){recordDataLoad("page",id,0,0,false);throw error;}})();
 cache.set(id,task);try{return await task;}finally{if(cache.get(id)===task)cache.delete(id);}
}

// Separate fresh read; validate before replacing the active, cached page.
export async function readPage(config,id,{refresh=false}={}){
 if(typeof id!=='string'||!/^[a-z0-9-]+$/.test(id))throw Error('Érvénytelen oldalazonosító.');
 const meta=config.pagePreview?.catalog?.[id];if(!meta||!Object.hasOwn(config.pagePreview.catalog,id)||!/^[a-z0-9-]+$/.test(id))throw Error("Ismeretlen oldalazonosító.");
 const u=new URL(`pages/${id}.json`,base);u.searchParams.set("v",ASSET_REVISION);const {data,bytes,elapsed}=await fetchJSON(u,{maxBytes:1000000,refresh});
 if(data.release!==config.release||data.id!==id||!Array.isArray(data.items)||data.items.length!==meta.cardCount)throw Error("Oldalverzió vagy tartalom eltér.");
 const {cardCount,highlights,...fields}=meta;const page={...fields,items:data.items};validatePageContent(config,id,page);
 validateSectionInventory(config,id,page);
 recordDataLoad("page",id,bytes,elapsed);return page;
}

/** The canonical IDs and legacy aliases must match the release inventory. */
export function validateSectionInventory(config,id,page){
 if(!config.structure3)return;
 const inventory=config.structure3.sections;
 if(!inventory||!Object.hasOwn(inventory,id))throw Error('Hiányzó szakaszjegyzék: '+id);
 const expected=inventory[id],found=Object.create(null);
 for(const card of page.items)for(const item of [card,...card.groups]){
  if(item.sectionId){if(typeof item.sectionId!=='string'||Object.hasOwn(found,item.sectionId))throw Error('Hibás vagy ismételt szakaszazonosító.');found[item.sectionId]=item.sectionAlias;}
  else if(item.sectionAlias!==undefined)throw Error('Álnév szakaszazonosító nélkül.');
 }
 if(Object.keys(found).length!==Object.keys(expected).length||Object.keys(expected).some(k=>!Object.hasOwn(found,k)||found[k]!==expected[k]))throw Error('Megváltozott szakaszjegyzék – teljes kiadás szükséges.');
 return Object.keys(found).length;
}
