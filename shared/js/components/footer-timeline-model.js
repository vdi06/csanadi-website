import {validDay} from '../calendar-data.js?v=5.9.123';

export function budapestDay(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Budapest',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const get=k=>parts.find(p=>p.type===k).value;return `${get('year')}-${get('month')}-${get('day')}`;
}
const text=(v,max=600)=>typeof v==='string'&&v.trim()&&v.length<=max;
function safeSource(s){if(typeof s!=='string')return null;try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
const types=new Set(['history','result','sport-history']);
// Only the explicitly curated milestones belong in the footer. The news
// argument is retained for compatibility; no announcement, deadline or
// fallback from the current news feed can enter this historical timeline.
export function selectFooterTimeline(config,_news=config.publicNews,today=budapestDay()){
 if(!validDay(today))throw Error('Érvénytelen idővonaldátum.');
 const settings=config.home.dataStrip, seen=new Set(), points=[];
 for(const row of Array.isArray(settings.footerMilestones)?settings.footerMilestones:[]){
  if(!row||!types.has(row.kind)||row.newsId||(row.verified!==undefined&&row.verified!==true)||(row.verification!==undefined&&row.verification!=='verified')||(row.publication!==undefined&&!['published','archived'].includes(row.publication))||!text(row.id,100)||seen.has(row.id)||!text(row.period,60)||!text(row.title,180)||!text(row.description)||!safeSource(row.source))continue;
  if(!/^\d{4}(?:$|[.\s–/-])/.test(row.period)||row.period.slice(0,4)>today.slice(0,4))continue;
  if(row.date!==undefined&&(!validDay(row.date)||row.date>today))continue;
  seen.add(row.id);points.push({...row,status:row.kind});
 }
 return points.sort((a,b)=>a.period.localeCompare(b.period,'hu',{numeric:true})||a.id.localeCompare(b.id)).slice(0,6);
}
export function timelineStatusLabel(config,status){const labels=config.home.dataStrip.footerTimeline?.labels;return typeof status==='string'&&labels&&Object.hasOwn(labels,status)&&typeof labels[status]==='string'&&labels[status].trim()?labels[status]:'Történeti esemény';}
