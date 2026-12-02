export const DASHBOARD_BLOCKS=Object.freeze({favorites:'Kedvenc oldalak',history:'Előzmények',savedEvents:'Mentett események',savedNews:'Mentett hírek',savedDocuments:'Mentett dokumentumok',bookmarks:'Dokumentumkönyvjelzők',sports:'Sporteredmények',statistics:'Csanádi számokban',charts:'Sportági megoszlás',media:'Médiaközpont',admission:'Felvételi',folders:'Kedvencek mappái',resume:'Olvasás folytatása',upcoming:'Következő események',recommended:'Ajánlott oldalak'});
const modes=['desktop','tablet','mobile'];
const profiles=['visitor','student','parent','teacher','athlete','applicant','alumnus','custom'];
const defaults={visitor:['recommended','upcoming','favorites','sports'],student:['upcoming','savedEvents','favorites','resume'],parent:['savedNews','upcoming','savedDocuments','admission'],teacher:['upcoming','savedDocuments','bookmarks','favorites'],athlete:['sports','charts','savedEvents','media'],applicant:['admission','upcoming','savedNews','recommended'],alumnus:['savedNews','media','sports','history'],custom:['favorites','recommended']};
const sizes=['compact','normal','wide'];
const own=(o,k)=>typeof k==='string'&&o&&Object.hasOwn(o,k);
function name(s){return typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,40):'';}
export function cleanDashboard(raw,{strict=false}={}){
 const result={version:1,profiles:{}};if(raw==null)return result;
 const fail=()=>{if(strict)throw Error('Érvénytelen személyes műszerfal.');};
 if(!raw||raw.version!==1||!raw.profiles||typeof raw.profiles!=='object'||Array.isArray(raw.profiles)){fail();return result;}
 for(const [profile,views] of Object.entries(raw.profiles)){
  if(!profiles.includes(profile)||!views||typeof views!=='object'||Array.isArray(views)){fail();continue;}const clean={};
  for(const [mode,items] of Object.entries(views)){
   if(!modes.includes(mode)||!Array.isArray(items)||items.length>Object.keys(DASHBOARD_BLOCKS).length){fail();continue;}const ids=new Set(),out=[];
   for(const item of items){if(!item||!own(DASHBOARD_BLOCKS,item.id)||ids.has(item.id)||!sizes.includes(item.size)||typeof item.collapsed!=='boolean'||typeof item.group!=='string'||name(item.group)!==item.group){fail();continue;}ids.add(item.id);out.push({id:item.id,size:item.size,collapsed:item.collapsed,group:item.group});}clean[mode]=out;
  }result.profiles[profile]=clean;
 }return result;
}
export function dashboardLayout(raw,profile,mode){if(!profiles.includes(profile)||!modes.includes(mode))throw Error('Érvénytelen nézet/profil.');const data=cleanDashboard(raw);return data.profiles[profile]?.[mode]??defaults[profile].map(id=>({id,size:'normal',collapsed:false,group:''}));}
export function setDashboardLayout(raw,profile,mode,layout){if(!profiles.includes(profile)||!modes.includes(mode))throw Error('Érvénytelen nézet/profil.');const next=cleanDashboard(raw);next.profiles[profile]??={};next.profiles[profile][mode]=layout;return cleanDashboard(next,{strict:true});}
export function resetDashboardProfile(raw,profile){const next=cleanDashboard(raw);if(!profiles.includes(profile))throw Error('Érvénytelen profil.');delete next.profiles[profile];return next;}
export function dashboardSportSeries(records){const m=new Map();for(const r of (Array.isArray(records)?records:[])){if(typeof r?.sport!=='string'||!r.sport.trim())continue;m.set(r.sport,(m.get(r.sport)||0)+1);}return [...m].map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value||a.label.localeCompare(b.label,'hu')).slice(0,60);}
