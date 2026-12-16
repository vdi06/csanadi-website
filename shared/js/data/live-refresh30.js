/** Read-only staging for same-release updates. No mutation before validated commit. */
import {storedPageId,readPage,ObsoletePageReadError} from './page-loader.js?v=5.9.123';
import {readStructure,structureContext,sameStructureContext,ObsoleteStructureReadError} from './hub-router.js?v=5.9.123';
import {invalidateLiveSearch} from '../search-index.js?v=5.9.123';
export function refreshIntervals(config){
 const value=config?.navigation30?.refresh||{};
 const seconds=x=>Number.isSafeInteger(x)&&x>=10&&x<=3600?x:60;
 return {page:seconds(value.pageSeconds)*1000,structure:seconds(value.structureSeconds)*1000};
}
// Compare JSON semantically (property order is not a content change).
export function stableJSON(value){
 if(Array.isArray(value))return '['+value.map(stableJSON).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stableJSON(value[k])).join(',')+'}';
 return JSON.stringify(value);
}
export function sameJSON(a,b){return stableJSON(a)===stableJSON(b);}
// A jelölt csak a saját kiinduló állapotára alkalmazható, és csak a saját
// sikeres alkalmazását vonhatja vissza. Későbbi állapotot nem ír felül.
const generations=new WeakMap();
function beginRefresh(config,key){let map=generations.get(config);if(!map){map=new Map();generations.set(config,map);}map.get(key)?.abort();const controller=new AbortController();map.set(key,controller);const latest=()=>map.get(key)===controller;latest.signal=controller.signal;return latest;}
// Navigation, renderer changes and hidden documents invalidate in-flight refreshes.
export function cancelRefresh(config){const map=generations.get(config);if(!map)return;for(const controller of map.values())controller.abort();map.clear();}
function stagedCandidate(fields,current,write,invalidate,stillCurrent=()=>true,isLatest=()=>true){
 let state='staged';const {previous,next}=fields;
 return {...fields,apply(){
  if(state!=='staged'||!isLatest()||!stillCurrent()||current()!==previous)return false;
  write(next);state='applied';invalidate();return true;
 },rollback(){
  if(state!=='applied'||!stillCurrent()||current()!==next)return false;
  write(previous);state='rolled-back';invalidate();return true;
 }};
}
export async function stageRefresh(config,route,kind){
 if(!config||config.gateOnly||typeof route!=='string'||route==='gate')return null;
 if(kind==='structure'){
  const previous=config.structure3;if(!previous)return null;
  const isLatest=beginRefresh(config,'structure'),context=structureContext(config),stillCurrent=()=>sameStructureContext(config,context);
  let next;try{next=await readStructure(config,{refresh:true,signal:isLatest.signal});}catch(error){if(error instanceof ObsoleteStructureReadError||!isLatest()||!stillCurrent()||config.structure3!==previous)return null;throw error;}
  if(!isLatest()||!stillCurrent()||config.structure3!==previous)return null;
  // Changes to the route inventory require a coordinated full release. Labels/order
  // can refresh independently; content and section links may never disappear silently.
  for(const key of ['aliases','localPages','sections'])if(!sameJSON(previous[key],next[key]))throw Error('A tartalmi útvonaljegyzék megváltozott – teljes kiadás szükséges.');
  if(!sameJSON(Object.keys(previous.primary).sort(),Object.keys(next.primary).sort()))throw Error('A központok azonosítói megváltoztak.');
  if(sameJSON(previous,next))return null;
  return stagedCandidate({kind,previous,next},()=>config.structure3,value=>{config.structure3=value;},()=>invalidateLiveSearch(config),stillCurrent,isLatest);
 }
 if(kind!=='page'||!route.startsWith('page:'))return null;
 const id=storedPageId(config,route.slice(5));if(!id)return null;
 const preview=config.pagePreview,pages=preview.pages,structure=config.structure3,release=config.release,catalog=preview.catalog,meta=catalog[id];
 const previous=pages[id];if(!previous)return null;const isLatest=beginRefresh(config,'page:'+id);
 const stillCurrent=()=>config.release===release&&config.pagePreview===preview&&preview.pages===pages&&preview.catalog===catalog&&catalog[id]===meta&&config.structure3===structure;
 let next;
 try{next=await readPage(config,id,{refresh:true,signal:isLatest.signal});}catch(error){if(error instanceof ObsoletePageReadError||!isLatest()||!stillCurrent()||pages[id]!==previous)return null;throw error;}
 if(!isLatest()||!stillCurrent()||pages[id]!==previous||sameJSON(previous,next))return null;
 return stagedCandidate({kind,id,previous,next},()=>pages[id],value=>{pages[id]=value;},()=>invalidateLiveSearch(config,id),stillCurrent,isLatest);
}
