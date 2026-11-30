import {element as el} from '../dom.js?v=4.0-r14';
import {parseEventTime,calendarEntries,addDayForExport,validDay,eventState} from '../calendar-data.js?v=4.0-r14';
import {downloadLocal} from './local-files.js?v=4.0-r14';
import {registerAdaptiveState} from '../state/component-state.js?v=4.0-r14';
import {fold} from './search-text.js?v=4.0-r14';
const escapeICS=s=>String(s??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g,'').replace(/,/g,'\\,').replace(/;/g,'\\;');
const day=s=>s.replace(/-/g,'');
const pageSize=6;
export const agendaModes=Object.freeze({year:'Éves lista',semester:'Féléves lista',month:'Havi lista',week:'Heti lista',day:'Napi lista',timeline:'Idővonal',cards:'Kártyák',personal:'Mentett események'});
const savedKey='csanadi-calendar-saved-v1';
const offsetDay=(date,delta)=>{const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10);};
export function agendaBounds({mode='year',anchor='',semester='1',calendar,entries=[]}={}){
 const start=calendar.firstMonth+'-01',d=new Date(start+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+calendar.monthCount);const end=offsetDay(d.toISOString().slice(0,10),-1);
 if(mode==='semester'){
  // Use the explicitly stored end-of-semester event; do not assume a date.
  const boundary=entries.find(x=>x.id==='magyar-kultura'&&validDay(x.date))?.date;
  if(!boundary||boundary<start||boundary>=end)return null;
  return semester==='2'?[offsetDay(boundary,1),end]:[start,boundary];
 }
 if(['month','week','day'].includes(mode)){
  if(!validDay(anchor))return null;
  if(mode==='day')return [anchor,anchor];
  if(mode==='week'){const dow=new Date(anchor+'T00:00:00Z').getUTCDay();const mon=offsetDay(anchor,-((dow+6)%7));return [mon,offsetDay(mon,6)];}
  const m=anchor.slice(0,7)+'-01';const next=new Date(m+'T00:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);return [m,offsetDay(next.toISOString().slice(0,10),-1)];
 }
 return [start,end];
}
export function agendaResults(entries,{query='',category='',from='',to='',mode='year',anchor='',semester='1',calendar,saved=[]}={}){
 if(!Object.hasOwn(agendaModes,mode)||from&&!validDay(from)||to&&!validDay(to)||from&&to&&from>to)return [];
 const bounds=agendaBounds({mode,anchor,semester,calendar,entries});if(!bounds)return [];
 const [a,b]=bounds,lower=from&&from>a?from:a,upper=to&&to<b?to:b;
 if(lower>upper)return [];
 const terms=fold(query).trim().split(/\s+/).filter(Boolean).slice(0,10),ids=new Set(saved);
 return entries.filter(e=>(!category||e.category===category)&&e.date<=upper&&(e.endDate||e.date)>=lower&&(mode!=='personal'||ids.has(e.id))&&terms.every(t=>fold(`${e.title} ${e.summary||''} ${e.categoryLabel||''}`).includes(t))).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
export function agendaPage(entries,page=0,append=false){const pages=Math.max(1,Math.ceil(entries.length/pageSize));page=Math.max(0,Math.min(pages-1,Number.isInteger(page)?page:0));return {page,pages,start:append?0:page*pageSize,items:entries.slice(append?0:page*pageSize,(page+1)*pageSize)};}
const budapestClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Budapest',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function clockParts(epoch){const parts=Object.fromEntries(budapestClock.formatToParts(new Date(epoch)).map(p=>[p.type,p.value]));return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;}
export function budapestUTC(date,time){
 if(!validDay(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Érvénytelen helyi időpont.');
 const target=date+'T'+time+':00',naive=Date.parse(target+'Z');
 // Probe offsets around the date; match the full wall clock to reject spring-forward gaps.
 const offsets=new Set([-86400000,0,86400000].map(delta=>{const t=naive+delta;return Date.parse(clockParts(t)+'Z')-t;}));
 const matches=[...offsets].map(o=>naive-o).filter(t=>clockParts(t)===target).sort((a,b)=>a-b);
 if(!matches.length)throw Error('Nem létező helyi időpont (óraátállítás).');
 return new Date(matches[0]).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
}
export function eventTimeLines(e){
 const match=parseEventTime(e.time);
 if(!match)return ['DTSTART;VALUE=DATE:'+day(e.date),'DTEND;VALUE=DATE:'+day(addDayForExport(e.endDate||e.date))];
 const start=budapestUTC(e.date,match.start);const out=['DTSTART:'+start];
 if(match.end){const finishDate=e.endDate|| (match.end<match.start?addDayForExport(e.date):e.date);const end=budapestUTC(finishDate,match.end);if(end<=start)throw Error('Az esemény vége nem későbbi a kezdésénél.');out.push('DTEND:'+end);}
 // If only a start time is known, do not invent duration.
 return out;
}
export function calendarICS(entries){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Csanadi//Tanev//HU','CALSCALE:GREGORIAN'];
 for(const e of entries){if(!validDay(e.date)||e.endDate&&(!validDay(e.endDate)||e.endDate<e.date)||typeof e.id!=='string'||!/^[a-z0-9-]+$/.test(e.id))throw Error('Érvénytelen esemény.');
  lines.push('BEGIN:VEVENT','UID:'+e.id+'@csanadi.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'),...eventTimeLines(e),'SUMMARY:'+escapeICS(e.title),'DESCRIPTION:'+escapeICS('Tájékoztató jellegű, intézményi ellenőrzés szükséges. '+(e.time?'Nyilvántartott helyi idő (Europe/Budapest): '+e.time+'. ':'')+(e.summary||'')),'STATUS:'+(e.status==='cancelled'?'CANCELLED':'TENTATIVE'),'END:VEVENT');
 }
 lines.push('END:VCALENDAR');return lines.flatMap(line=>{const out=[];let part='';for(const ch of line){if(new TextEncoder().encode(part+ch).length>75){out.push(part);part=' ';}part+=ch;}out.push(part);return out;}).join('\r\n')+'\r\n';
}
function readSaved(entries){try{const raw=JSON.parse(localStorage.getItem(savedKey)||'[]'),allowed=new Set(entries.map(e=>e.id));return Array.isArray(raw)?[...new Set(raw.filter(x=>allowed.has(x)))]:[];}catch{return [];}}
export function makeCalendarAgenda(config,onInteract=()=>{},platform='desktop'){
 const data=config.home.calendar,entries=calendarEntries(config),root=el('details',{className:'calendar-agenda'}),filter=el('select',{attributes:{'aria-label':'Eseménykategória'}},el('option',{text:'Minden kategória',attributes:{value:''}}),...Object.entries(data.categories).map(([value,text])=>el('option',{text,attributes:{value}}))),input=el('input',{attributes:{type:'search',placeholder:'Esemény keresése','aria-label':'Esemény keresése',maxlength:120}}),count=el('p',{attributes:{role:'status','aria-live':'polite'}}),list=el('ol',{className:'agenda-event-list'}),exp=el('button',{text:'Szűrt események exportálása (ICS)',attributes:{type:'button'}});
 const modeSelect=el('select',{attributes:{'aria-label':'Eseménylista nézete'}},...Object.entries(agendaModes).map(([value,text])=>el('option',{text,attributes:{value}}))),semesterSelect=el('select',{attributes:{'aria-label':'Félév'}},el('option',{text:'Első félév',attributes:{value:'1'}}),el('option',{text:'Második félév',attributes:{value:'2'}}));
 const anchor=el('input',{attributes:{type:'date','aria-label':'Kiválasztott nap'}}),from=el('input',{attributes:{type:'date','aria-label':'Események ettől a dátumtól'}}),to=el('input',{attributes:{type:'date','aria-label':'Események eddig a dátumig'}}),anchorLabel=el('label',{text:'Kiválasztott nap'},anchor),semesterLabel=el('label',{text:'Félév'},semesterSelect),prev=el('button',{text:'Előző 6',attributes:{type:'button'}}),next=el('button',{text:platform==='mobile'?'További 6 esemény':'Következő 6',attributes:{type:'button'}}),note=el('p',{attributes:{role:'status'}});
 const now=new Date(),date=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;anchor.value=date;
 let selected=[],saved=readSaved(entries),page=0;const append=platform==='mobile';
 function row(e){const save=el('button',{text:saved.includes(e.id)?'Mentés törlése':'Esemény mentése',attributes:{type:'button','aria-pressed':String(saved.includes(e.id)),'aria-label':'Mentés: '+e.title,'data-event-save':e.id}});save.addEventListener('click',()=>{saved=saved.includes(e.id)?saved.filter(id=>id!==e.id):[...saved,e.id];try{localStorage.setItem(savedKey,JSON.stringify(saved));note.textContent='';}catch{note.textContent='A mentés csak ebben a nézetben marad meg.';}render();(list.querySelector(`[data-event-save="${e.id}"]`)||modeSelect).focus();});return el('li',{className:'agenda-event-card',attributes:{'data-event-id':e.id}},el('strong',{text:e.date+(e.endDate?' – '+e.endDate:'')+' · '+e.title}),el('p',{text:[e.categoryLabel,e.time,({cancelled:'Elmarad',upcoming:'Közelgő',ongoing:'Folyamatban',past:'Lezárult'})[eventState(e,new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Budapest',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()))],e.summary].filter(Boolean).join(' · ')}),el('a',{text:'Esemény részletei',attributes:{href:'#/oldal/news-calendar/esemeny/'+encodeURIComponent(e.id),'data-calendar-detail':''}}),save);}
 function render(keep=false){const mode=modeSelect.value;anchorLabel.hidden=!['month','week','day'].includes(mode);semesterLabel.hidden=mode!=='semester';selected=agendaResults(entries,{mode,anchor:anchor.value,semester:semesterSelect.value,query:input.value,category:filter.value,from:from.value,to:to.value,calendar:data,saved});const p=agendaPage(selected,page,append);page=p.page;count.textContent=selected.length?`${p.start+1}–${p.start+p.items.length} / ${selected.length} esemény (tájékoztató jellegű)`:'Nincs megfelelő esemény. Ellenőrizd a dátumokat és a szűrőket.';list.dataset.agendaMode=mode;const previousIds=[...list.children].map(c=>c.dataset.eventId);if(keep&&append&&previousIds.every((id,i)=>p.items[i]?.id===id))list.append(...p.items.slice(previousIds.length).map(row));else list.replaceChildren(...p.items.map(row));exp.disabled=!selected.length;prev.hidden=append;prev.disabled=page===0;next.disabled=page>=p.pages-1;}
 function reset(){page=0;onInteract();render();}
 root.addEventListener('click',event=>{const link=event.target.closest('a[data-calendar-detail]');if(link&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&event.button===0){event.preventDefault();location.hash=link.getAttribute('href');}});
 for(const field of [filter,modeSelect,anchor,semesterSelect,from,to])field.addEventListener('change',reset);input.addEventListener('input',reset);prev.addEventListener('click',()=>{page--;render();if(prev.disabled&&!next.disabled)next.focus();});next.addEventListener('click',()=>{page++;render(true);if(next.disabled){const a=list.lastElementChild?.querySelector('a');a?.focus();}});exp.addEventListener('click',()=>{try{downloadLocal('csanadi-tanev.ics',calendarICS(selected),'text/calendar;charset=utf-8');note.textContent='Az export elkészült.';}catch(error){note.textContent='Az export nem készült el: '+error.message;}});
 root.append(el('summary',{text:'Eseményközpont – nézetek, szűrés és export'}),el('p',{text:'Az ICS export az ismert budapesti időpontokat UTC-ben tárolja, az időpont nélküli eseményeket egész naposként. Ismeretlen időtartamot nem talál ki. A helyi próba adatai tájékoztató jellegűek.'}),el('div',{className:'utility-actions'},modeSelect,filter,input,anchorLabel,semesterLabel,el('label',{text:'Dátumtól'},from),el('label',{text:'Dátumig'},to),exp),count,list,el('div',{className:'utility-actions'},prev,next),note);
 root.addEventListener('toggle',()=>{if(root.open)render();});registerAdaptiveState(root,'calendar-agenda',{snapshot:()=>({open:root.open,query:input.value,category:filter.value,mode:modeSelect.value,anchor:anchor.value,semester:semesterSelect.value,from:from.value,to:to.value,page,saved}),restore:s=>{root.open=!!s.open;input.value=s.query||'';filter.value=s.category||'';modeSelect.value=Object.hasOwn(agendaModes,s.mode)?s.mode:'year';anchor.value=validDay(s.anchor)?s.anchor:date;semesterSelect.value=s.semester==='2'?'2':'1';from.value=validDay(s.from)?s.from:'';to.value=validDay(s.to)?s.to:'';page=Number.isInteger(s.page)?s.page:0;const allowed=new Set(entries.map(e=>e.id));if(Array.isArray(s.saved))saved=[...new Set(s.saved.filter(x=>allowed.has(x)))];if(root.open)render();}});return root;
}
