import {ASSET_REVISION} from "./release-check.js?v=5.4";
import {fetchJSON} from "./json-transport.js?v=5.4";
import {recordDataLoad} from "../layout-health.js?v=5.4";
import {validatePersonalData} from "../personal-data.js?v=5.4";
const cache=new WeakMap();
// A súgó validálásának forrásai és a kiadás együtt határozzák meg a cache-t.
const contextFor=(config,id)=>id==='help'?[config.release,config.home?.help,config.menu,config.menu?.items,config.pagePreview?.localPages,config.home?.widgets,config.home?.header,config.home?.carousel]:[config.release];
const sameContext=(a,b)=>a.length===b.length&&a.every((value,i)=>value===b[i]);
const paths=Object.freeze({help:"help/topics.json",documentAudit:"documents/release-audit.json"});
// Historical comparisons retain their real release numbers. Never represent
// a preserved old audit as a new comparison of the current release.
const version=v=>typeof v==='string'&&/^\d{1,6}\.\d{1,6}$/.test(v)?v.split('.').map(Number):null;
function compare(a,b){return a[0]-b[0]||a[1]-b[1];}
function validAudit(data,release){
 const from=version(data?.from),to=version(data?.to),current=version(release);
 if(!from||!to||!current||compare(from,to)>=0||compare(to,current)>0||data.schema!=='local-document-audit-1'||!Array.isArray(data.items)||data.items.length>300)return false;
 const ids=new Set();for(const x of data.items){if(!x||typeof x.id!=='string'||!/^[a-z0-9-]+$/.test(x.id)||ids.has(x.id)||!['unchanged','added','removed','changed'].includes(x.change))return false;ids.add(x.id);}
 return true;
}
export async function optionalData(config,id){
 if(typeof id!=="string"||!Object.hasOwn(paths,id))throw Error("Ismeretlen adatkör.");
 let items=cache.get(config);if(!items){items=new Map();cache.set(config,items);}const context=contextFor(config,id),previous=items.get(id);if(previous&&sameContext(previous.context,context))return previous.job;
 const entry={context};
 const job=(async()=>{try{
 const u=new URL('../../data/'+paths[id],import.meta.url);u.searchParams.set('v',ASSET_REVISION);const {data,bytes,elapsed}=await fetchJSON(u,{maxBytes:1000000});
 if(!sameContext(context,contextFor(config,id))||items.get(id)!==entry)throw Error('Elavult opcionális adatkör.');
 if(id==='help'){
  const help=config.home?.help;
  if(data?.release!==config.release||data.schema!=='help-1'||!Array.isArray(data.topics)||data.topics.length!==help?.topicCount)throw Error('Hibás opcionális súgóadat.');
  validatePersonalData({...config,home:{...config.home,help:{...help,topics:data.topics}}});
 }else if(!validAudit(data,config.release))throw Error('Hibás opcionális dokumentumaudit.');
 recordDataLoad('domain',id,bytes,elapsed);return data;
 }catch(e){recordDataLoad('domain',id,0,0,false);throw e;}})();entry.job=job;items.set(id,entry);try{return await job;}catch(e){if(items.get(id)===entry)items.delete(id);throw e;}
}
