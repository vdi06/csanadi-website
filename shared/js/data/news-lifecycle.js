/** Local presentation policy, not access control on a static host. */
export const budapestDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Budapest',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function isISODate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
export function validateNewsLifecycle(records){
 if(!Array.isArray(records))throw Error('Hibás hírlista.');
 const ids=new Set();const text=v=>typeof v==='string'&&v.trim().length>0;for(const r of records){
  if(!r||typeof r.id!=='string'||!/^[a-z0-9-]+$/.test(r.id)||ids.has(r.id))throw Error('Hibás vagy ismételt hírazonosító.');ids.add(r.id);
  if(!text(r.title)||!text(r.summary)||!isISODate(r.date)||r.endDate!=null&&(!isISODate(r.endDate)||r.endDate<r.date)||!Array.isArray(r.tags)||!r.tags.length||r.tags.some(t=>!text(t))||!Array.isArray(r.details)||r.details.some(t=>!text(t))||r.featured!==undefined&&typeof r.featured!=='boolean')throw Error('Hiányos vagy hibás hírrekord: '+r.id);
  if(r.verification!==undefined&&(!['verified','pending','demo'].includes(r.verification)||(r.verification==='demo')!==r.tags.includes('demo')))throw Error('Hibás hírellenőrzési állapot: '+r.id);
  if(r.publication!==undefined&&!['published','draft','withdrawn','archived'].includes(r.publication))throw Error('Hibás hírközzétételi állapot: '+r.id);
  for(const key of ['publishFrom','archiveFrom'])if(r[key]!=null&&!isISODate(r[key]))throw Error('Hibás közzétételi dátum: '+r.id);
  if(r.publishFrom&&r.archiveFrom&&r.archiveFrom<r.publishFrom)throw Error('Hibás hír-életciklus: '+r.id);
  if(r.priority!==undefined&&(!Number.isInteger(r.priority)||r.priority<0||r.priority>100))throw Error('Hibás hírprioritás: '+r.id);
 }return records;
}
export function newsVisible(r,today=budapestDay()){return !!r&&isISODate(today)&&isISODate(r.date)&&(r.publication===undefined||['published','archived'].includes(r.publication))&&(r.publishFrom==null||isISODate(r.publishFrom)&&r.publishFrom<=today);}
export function newsArchived(r,today,ageDays){if(r.publication==='archived'||r.archiveFrom&&r.archiveFrom<=today)return true;const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-ageDays);return (r.endDate??r.date)<d.toISOString().slice(0,10);}
export function newsRank(a,b){return Number(Boolean(b.featured))-Number(Boolean(a.featured))||(b.priority??0)-(a.priority??0)||b.date.localeCompare(a.date)||a.id.localeCompare(b.id,'hu');}

/** Search both stable news tag IDs and their configured display labels. */
export function newsTagSearchText(record,labels={}){
 return record.tags.flatMap(tag=>[tag,labels&&Object.hasOwn(labels,tag)&&typeof labels[tag]==='string'?labels[tag]:'']).join(' ');
}
