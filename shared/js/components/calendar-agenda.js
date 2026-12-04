import {element as el} from '../dom.js?v=5.9';
import {eventUTCInterval,calendarEntries,addDayForExport,validDay,eventState,eventLastDay,compareEventStart} from '../calendar-data.js?v=5.9';
import {downloadLocal,readLocalList,setLocalListMembership} from './local-files.js?v=5.9';
import {registerAdaptiveState} from '../state/component-state.js?v=5.9';
import {todayBudapest} from '../information-data.js?v=5.9';
import {fold} from './search-text.js?v=5.9';
const escapeICS=s=>String(s??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g,'').replace(/,/g,'\\,').replace(/;/g,'\\;');
const day=s=>s.replace(/-/g,'');
const pageSize=6;
export const agendaModes=Object.freeze({year:'Éves lista',semester:'Féléves lista',month:'Havi lista',week:'Heti lista',day:'Napi lista',timeline:'Idővonal',cards:'Kártyák',personal:'Mentett események'});
const savedKey='csanadi-calendar-saved-v1';
const offsetDay=(date,delta)=>{const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10);};
export function agendaBounds({mode='year',anchor='',semester='1',calendar,entries=[]}={}){
 if(typeof mode!=='string'||!Object.hasOwn(agendaModes,mode)||typeof calendar?.firstMonth!=='string'||!validDay(calendar.firstMonth+'-01')||!Number.isInteger(calendar.monthCount)||calendar.monthCount<1||calendar.monthCount>12||!Array.isArray(entries))return null;
 const start=calendar.firstMonth+'-01',d=new Date(start+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+calendar.monthCount);const end=offsetDay(d.toISOString().slice(0,10),-1);
 if(mode==='semester'){
  // Use the explicitly stored end-of-semester event; do not assume a date.
  if(!['1','2'].includes(semester))return null;
  const boundary=entries.find(x=>x?.id==='magyar-kultura'&&validDay(x.date))?.date;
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
 if(!Array.isArray(entries)||typeof mode!=='string'||!Object.hasOwn(agendaModes,mode)||typeof query!=='string'||typeof category!=='string'||!Array.isArray(saved)||typeof from!=='string'||typeof to!=='string'||from&&!validDay(from)||to&&!validDay(to)||from&&to&&from>to)return [];
 const bounds=agendaBounds({mode,anchor,semester,calendar,entries});if(!bounds)return [];
 const [a,b]=bounds,lower=from&&from>a?from:a,upper=to&&to<b?to:b;
 if(lower>upper)return [];
 const terms=fold(query).trim().split(/\s+/).filter(Boolean).slice(0,10),ids=new Set(saved);
 const overlaps=e=>{try{return eventLastDay(e)>=lower;}catch{return false;}};
 return entries.filter(e=>e&&typeof e.id==='string'&&validDay(e.date)&&(e.endDate==null||validDay(e.endDate)&&e.endDate>=e.date)&&(!category||e.category===category)&&e.date<=upper&&overlaps(e)&&(mode!=='personal'||ids.has(e.id))&&terms.every(t=>fold(`${e.title} ${e.summary||''} ${e.categoryLabel||''}`).includes(t))).sort((a,b)=>compareEventStart(a,b)||a.id.localeCompare(b.id));
}
export function agendaPage(entries,page=0,append=false){const pages=Math.max(1,Math.ceil(entries.length/pageSize));page=Math.max(0,Math.min(pages-1,Number.isInteger(page)?page:0));return {page,pages,start:append?0:page*pageSize,items:entries.slice(append?0:page*pageSize,(page+1)*pageSize)};}
export {budapestUTC} from '../calendar-data.js?v=5.9';
export function eventTimeLines(e){
 const match=eventUTCInterval(e);
 if(!match)return ['DTSTART;VALUE=DATE:'+day(e.date),'DTEND;VALUE=DATE:'+day(addDayForExport(e.endDate||e.date))];
 const out=['DTSTART:'+match.start];if(match.end)out.push('DTEND:'+match.end);
 // If only a start time is known, do not invent duration.
 return out;
}
export function calendarICS(entries){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Csanadi//Tanev//HU','CALSCALE:GREGORIAN'];
 if(!Array.isArray(entries))throw Error('Érvénytelen eseménylista.');
 const ids=new Set();
 for(const e of entries){if(!e||!validDay(e.date)||e.endDate!=null&&(!validDay(e.endDate)||e.endDate<e.date)||typeof e.id!=='string'||!/^[a-z0-9-]+$/.test(e.id)||ids.has(e.id)||e.status!==undefined&&!['cancelled','scheduled','confirmed','tentative'].includes(e.status))throw Error('Érvénytelen vagy ismételt esemény.');
  ids.add(e.id);
  lines.push('BEGIN:VEVENT','UID:'+e.id+'@csanadi.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'),...eventTimeLines(e),'SUMMARY:'+escapeICS(e.title),'DESCRIPTION:'+escapeICS('Tájékoztató jellegű, intézményi ellenőrzés szükséges. '+(e.time?'Nyilvántartott helyi idő (Europe/Budapest): '+e.time+'. ':'')+(e.summary||'')),'STATUS:'+(e.status==='cancelled'?'CANCELLED':e.status==='confirmed'?'CONFIRMED':'TENTATIVE'),'END:VEVENT');
 }
 lines.push('END:VCALENDAR');return lines.flatMap(line=>{const out=[];let part='';for(const ch of line){if(new TextEncoder().encode(part+ch).length>75){out.push(part);part=' ';}part+=ch;}out.push(part);return out;}).join('\r\n')+'\r\n';
}
function readSaved(entries){const allowed=new Set(entries.map(e=>e.id));return readLocalList(savedKey,allowed,allowed.size);}
export function agendaStartDay(now=new Date()){return todayBudapest(now);}
export function makeCalendarAgenda(config,onInteract=()=>{},platform='desktop'){
 const data=config.home.calendar,entries=calendarEntries(config),root=el('details',{className:'calendar-agenda'}),filter=el('select',{className:'form-control',attributes:{'aria-label':'Eseménykategória'}},el('option',{text:'Minden kategória',attributes:{value:''}}),...Object.entries(data.categories).map(([value,text])=>el('option',{text,attributes:{value}}))),input=el('input',{className:'form-control',attributes:{type:'search',placeholder:'Esemény keresése','aria-label':'Esemény keresése',maxlength:120}}),count=el('p',{attributes:{role:'status','aria-live':'polite'}}),list=el('ol',{className:'agenda-event-list'}),exp=el('button',{text:'Szűrt események exportálása (ICS)',attributes:{type:'button'}});
 const modeSelect=el('select',{className:'form-control',attributes:{'aria-label':'Eseménylista nézete'}},...Object.entries(agendaModes).map(([value,text])=>el('option',{text,attributes:{value}}))),semesterSelect=el('select',{className:'form-control',attributes:{'aria-label':'Félév'}},el('option',{text:'Első félév',attributes:{value:'1'}}),el('option',{text:'Második félév',attributes:{value:'2'}}));
 const anchor=el('input',{className:'form-control',attributes:{type:'date','aria-label':'Kiválasztott nap'}}),from=el('input',{className:'form-control',attributes:{type:'date','aria-label':'Események ettől a dátumtól'}}),to=el('input',{className:'form-control',attributes:{type:'date','aria-label':'Események eddig a dátumig'}}),anchorLabel=el('label',{text:'Kiválasztott nap'},anchor),semesterLabel=el('label',{text:'Félév'},semesterSelect),prev=el('button',{text:'Előző 6',attributes:{type:'button'}}),next=el('button',{text:platform==='mobile'?'További 6 esemény':'Következő 6',attributes:{type:'button'}}),note=el('p',{attributes:{role:'status'}});
 const date=agendaStartDay();anchor.value=date;const fields=[filter,modeSelect,anchor,semesterSelect,from,to,input],committed=new Map(fields.map(field=>[field,field.value]));const formValue=field=>committed.get(field);const validField=(field,value)=>typeof value==='string'&&(field===modeSelect?Object.hasOwn(agendaModes,value):field===filter?value===''||Object.hasOwn(data.categories,value):field===semesterSelect?['1','2'].includes(value):field===input||value===''||validDay(value));
 const allowed=new Set(entries.map(e=>e.id));let selected=[],saved=readSaved(entries),page=0,destroyed=false;const append=platform==='mobile';const liveControl=node=>!destroyed&&root.open&&root.isConnected&&root.contains(node)&&node.isConnected&&!node.closest('[hidden],[inert],dialog:not([open]),details:not([open])');
 function row(e){const save=el('button',{text:saved.includes(e.id)?'Mentés törlése':'Esemény mentése',attributes:{type:'button','aria-pressed':String(saved.includes(e.id)),'aria-label':'Mentés: '+e.title,'data-event-save':e.id}});save.addEventListener('click',async()=>{const live=()=>liveControl(save)&&list.contains(save);if(!live()||save.disabled)return;const include=save.getAttribute('aria-pressed')!=='true';save.disabled=true;save.setAttribute('aria-busy','true');try{const {stored}=await setLocalListMembership(savedKey,e.id,include,allowed,allowed.size,{isCurrent:live});if(!live())return;note.textContent=stored?'':'A mentés csak ebben a munkamenetben marad meg.';render();(list.querySelector(`[data-event-save="${e.id}"]`)||modeSelect).focus();}catch{if(live())note.textContent='A mentés megszakadt vagy sikertelen.';}finally{save.disabled=false;save.setAttribute('aria-busy','false');}});return el('li',{className:'agenda-event-card',attributes:{'data-event-id':e.id}},el('strong',{text:e.date+(e.endDate?' – '+e.endDate:'')+' · '+e.title}),el('p',{text:[e.categoryLabel,e.time,({cancelled:'Elmarad',upcoming:'Közelgő',ongoing:'Folyamatban',past:'Lezárult'})[eventState(e,todayBudapest())],e.summary].filter(Boolean).join(' · ')}),el('a',{text:'Esemény részletei',attributes:{href:'#/oldal/news-calendar/esemeny/'+encodeURIComponent(e.id),'data-calendar-detail':''}}),save);}
 function render(keep=false){if(destroyed)return;const previousSaved=saved;saved=readSaved(entries);if(previousSaved.join()!==saved.join())keep=false;const mode=formValue(modeSelect);anchorLabel.hidden=!['month','week','day'].includes(mode);semesterLabel.hidden=mode!=='semester';selected=agendaResults(entries,{mode,anchor:formValue(anchor),semester:formValue(semesterSelect),query:formValue(input),category:formValue(filter),from:formValue(from),to:formValue(to),calendar:data,saved});const p=agendaPage(selected,page,append);page=p.page;count.textContent=selected.length?`${p.start+1}–${p.start+p.items.length} / ${selected.length} esemény (tájékoztató jellegű)`:'Nincs megfelelő esemény. Ellenőrizd a dátumokat és a szűrőket.';list.dataset.agendaMode=mode;const previousIds=[...list.children].map(c=>c.dataset.eventId);if(keep&&append&&previousIds.every((id,i)=>p.items[i]?.id===id))list.append(...p.items.slice(previousIds.length).map(row));else list.replaceChildren(...p.items.map(row));exp.disabled=!selected.length;prev.hidden=append;prev.disabled=page===0;next.disabled=page>=p.pages-1;}
 function reset(field){if(!liveControl(field)||!validField(field,field.value)){field.value=formValue(field);return;}if(field===input)field.value=field.value.slice(0,120);committed.set(field,field.value);page=0;onInteract();if(liveControl(field))render();}
 root.addEventListener('click',event=>{const link=event.target.closest('a[data-calendar-detail]');if(!destroyed&&root.open&&root.isConnected&&link&&root.contains(link)&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&event.button===0){event.preventDefault();location.hash=link.getAttribute('href');}});
 for(const field of [filter,modeSelect,anchor,semesterSelect,from,to])field.addEventListener('change',()=>reset(field));input.addEventListener('input',()=>reset(input));prev.addEventListener('click',()=>{if(!liveControl(prev)||prev.disabled||prev.hidden)return;page--;render();if(prev.disabled&&!next.disabled)next.focus();});next.addEventListener('click',()=>{if(!liveControl(next)||next.disabled||next.hidden)return;page++;render(true);if(next.disabled){const a=list.lastElementChild?.querySelector('a');a?.focus();}});exp.addEventListener('click',()=>{if(!liveControl(exp)||exp.disabled)return;try{downloadLocal('csanadi-tanev.ics',calendarICS(selected),'text/calendar;charset=utf-8');note.textContent='Az export elkészült.';}catch(error){note.textContent='Az export nem készült el: '+error.message;}});
 root.append(el('summary',{text:'Eseményközpont – nézetek, szűrés és export'}),el('p',{text:'Az ICS export az ismert budapesti időpontokat UTC-ben tárolja, az időpont nélküli eseményeket egész naposként. Ismeretlen időtartamot nem talál ki. A helyi próba adatai tájékoztató jellegűek.'}),el('div',{className:'utility-actions'},modeSelect,filter,input,anchorLabel,semesterLabel,el('label',{text:'Dátumtól'},from),el('label',{text:'Dátumig'},to),exp),count,list,el('div',{className:'utility-actions'},prev,next),note);
 const onStorage=event=>{if(destroyed||!root.open||!root.isConnected||event.key!==null&&event.key!==savedKey)return;try{if(event.storageArea&&event.storageArea!==globalThis.localStorage)return;}catch{return;}const nextSaved=readSaved(entries);if(nextSaved.join()===saved.join())return;const focused=document.activeElement,focusedId=focused?.getAttribute('data-event-save');if(formValue(modeSelect)==='personal'){render();if(focusedId) (list.querySelector(`[data-event-save="${focusedId}"]`)||modeSelect).focus();}else{saved=nextSaved;for(const b of list.querySelectorAll('[data-event-save]')){const active=saved.includes(b.getAttribute('data-event-save'));b.setAttribute('aria-pressed',String(active));b.textContent=active?'Mentés törlése':'Esemény mentése';}}};window.addEventListener('storage',onStorage);root.destroyAgenda=()=>{if(destroyed)return;destroyed=true;window.removeEventListener('storage',onStorage);};root.addEventListener('toggle',()=>{if(!destroyed&&root.open)render();});registerAdaptiveState(root,'calendar-agenda',{snapshot:()=>({open:root.open,query:formValue(input),category:formValue(filter),mode:formValue(modeSelect),anchor:formValue(anchor),semester:formValue(semesterSelect),from:formValue(from),to:formValue(to),page,saved}),restore:s=>{if(destroyed||!s)return;root.open=!!s.open;input.value=typeof s.query==='string'?s.query.slice(0,120):'';filter.value=typeof s.category==='string'&&Object.hasOwn(data.categories,s.category)?s.category:'';modeSelect.value=Object.hasOwn(agendaModes,s.mode)?s.mode:'year';anchor.value=validDay(s.anchor)?s.anchor:date;semesterSelect.value=s.semester==='2'?'2':'1';from.value=validDay(s.from)?s.from:'';to.value=validDay(s.to)?s.to:'';for(const field of fields)committed.set(field,field.value);page=Number.isInteger(s.page)?s.page:0;const allowed=new Set(entries.map(e=>e.id));if(Array.isArray(s.saved))saved=[...new Set(s.saved.filter(x=>allowed.has(x)))];if(root.open)render();}});return root;
}
