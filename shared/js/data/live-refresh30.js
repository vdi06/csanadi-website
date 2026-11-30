/** Read-only staging for same-release updates. No mutation before validated commit. */
import {storedPageId,readPage} from './page-loader.js?v=4.0-r11';
import {readStructure} from './hub-router.js?v=4.0-r11';
import {invalidateLiveSearch} from '../search-index.js?v=4.0-r11';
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
export async function stageRefresh(config,route,kind){
 if(!config||config.gateOnly||route==='gate')return null;
 if(kind==='structure'){
  const previous=config.structure3;if(!previous)return null;
  const next=await readStructure(config,{refresh:true});
  // Changes to the route inventory require a coordinated full release. Labels/order
  // can refresh independently; content and section links may never disappear silently.
  for(const key of ['aliases','localPages','sections'])if(!sameJSON(previous[key],next[key]))throw Error('A tartalmi útvonaljegyzék megváltozott – teljes kiadás szükséges.');
  if(!sameJSON(Object.keys(previous.primary).sort(),Object.keys(next.primary).sort()))throw Error('A központok azonosítói megváltoztak.');
  if(sameJSON(previous,next))return null;
  return {kind,previous,next,apply(){config.structure3=next;invalidateLiveSearch(config);},rollback(){config.structure3=previous;invalidateLiveSearch(config);}};
 }
 if(kind!=='page'||!route.startsWith('page:'))return null;
 const id=storedPageId(config,route.slice(5));if(!id)return null;
 const previous=config.pagePreview.pages[id];if(!previous)return null;
 const next=await readPage(config,id,{refresh:true});if(sameJSON(previous,next))return null;
 return {kind,id,previous,next,apply(){config.pagePreview.pages[id]=next;invalidateLiveSearch(config,id);},rollback(){config.pagePreview.pages[id]=previous;invalidateLiveSearch(config,id);}};
}
