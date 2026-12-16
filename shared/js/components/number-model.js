import {ASSET_REVISION} from "../data/release-check.js?v=5.9.123";
import {fetchJSON} from "../data/json-transport.js?v=5.9.123";
/** Counts refer only to verified, dated records, never to missing school years. */
export const schoolYear=date=>{if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;const t=new Date(date+'T00:00:00Z');if(!Number.isFinite(t.getTime())||t.toISOString().slice(0,10)!==date)return null;const y=Number(date.slice(0,4))-(Number(date.slice(5,7))<9?1:0);return `${y}/${y+1}`;};
// A sportforrás lehet a katalógus forrásazonosítója vagy közvetlen webcím.
function validSportSource(source){if(typeof source!=='string'||!source.trim())return false;if(/^[a-z0-9][a-z0-9-]*$/i.test(source))return true;try{const u=new URL(source);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}
export const verifiedSports=items=>(Array.isArray(items)?items:[]).filter(x=>x?.verified===true&&validSportSource(x.source)&&typeof x.sport==='string'&&x.sport.trim()&&schoolYear(x.date));
export function filterSports(items,year='',sport='',academicYear=''){return verifiedSports(items).filter(x=>(!year||x.date.slice(0,4)===year)&&(!sport||x.sport===sport)&&(!academicYear||schoolYear(x.date)===academicYear)).sort((a,b)=>a.date.localeCompare(b.date));}
export const compareSchoolYears=(a,b)=>parseInt(a,10)-parseInt(b,10);
export function groupYears(items){const m=new Map();for(const x of verifiedSports(items)){const y=schoolYear(x.date);m.set(y,(m.get(y)||0)+1);}return [...m].sort(([a],[b])=>compareSchoolYears(a,b)).map(([id,value])=>({id,value}));}
const allowedSources=new Set(['https://ksi.hu/hirek/kozpont/szaz-eve-szuletett-csanadi-arpad','https://hunskate.hu/hirek/szovetseg/25-eves-csanadi-iskola-olimpikon-korcsolyasokat-koszontottek?p=1911']);
function compatibleHistoryRelease(source,current){const parse=v=>typeof v==='string'&&/^\d{1,6}\.\d{1,6}(?:\.\d{1,6})?$/.test(v)?v.split('.').map(Number):null;const a=parse(source),b=parse(current);return !!(a&&b&&((a[0]-b[0]||a[1]-b[1]||(a[2]??0)-(b[2]??0))<=0));}
/** A történeti évintervallum mindkét határa befoglaló. */
export function historyPeriodBounds(period){
 if(typeof period!=='string')return null;
 const value=period.trim(),range=/^(\d{4})\s*[-–—/]\s*(\d{4})$/.exec(value);
 if(range){const from=Number(range[1]),to=Number(range[2]);return from>0&&to>=from?{from,to}:null;}
 const single=/^(\d{4})(?:\.?(?:\s+[^/–—-]+)?|\.)$/.exec(value);
 if(!single||Number(single[1])===0)return null;
 const year=Number(single[1]);return {from:year,to:year};
}
export function validateHistory(raw,release){if(raw?.schema!=='history-1'||!compatibleHistoryRelease(raw.release,release)||!Array.isArray(raw.items)||!raw.items.length||raw.items.length>100||raw.items.some(x=>!x||!['period','title','description'].every(k=>typeof x[k]==='string'&&x[k].trim()&&x[k].length<=500)||!historyPeriodBounds(x.period)||!allowedSources.has(x.source)))throw Error('Érvénytelen történeti adatforrás.');return raw.items;}
const cache=new WeakMap();
const historyFile=config=>config?.home?.dataStrip?.charts?.historyFile;
export async function loadHistory(config){
 const file=historyFile(config),release=config?.release;
 if(file!=='history/timeline.json'||!compatibleHistoryRelease(release,release))throw Error('Ismeretlen történeti adatforrás vagy kiadás.');
 const previous=cache.get(config);
 if(previous?.file===file&&previous.release===release)return previous.job;
 const entry={file,release,job:null};
 const current=()=>cache.get(config)===entry&&historyFile(config)===file&&config.release===release;
 cache.set(config,entry);
 const job=(async()=>{
  const u=new URL('../../data/history/timeline.json',import.meta.url);u.searchParams.set('v',ASSET_REVISION);
  const {data}=await fetchJSON(u,{timeout:8000,maxBytes:100000});
  if(!current())throw Error('Elavult történeti adatlekérés.');
  return validateHistory(data,release);
 })();
 entry.job=job;
 try{return await job;}catch(e){if(cache.get(config)===entry)cache.delete(config);throw e;}
}
