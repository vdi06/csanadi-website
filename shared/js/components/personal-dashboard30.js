import {element as el} from '../dom.js?v=5.6';
import {getPersonal,patchPersonal,PROFILES,personalRecommendations,allowedPages,getHistoryPreference} from '../state/personal-preferences.js?v=5.6';
import {DASHBOARD_BLOCKS,dashboardLayout,setDashboardLayout,resetDashboardProfile,dashboardSportSeries} from '../state/dashboard30.js?v=5.6';
import {readLocalList} from './local-files.js?v=5.6';
import {readDocumentPosition} from '../state/document-bookmarks.js?v=5.6';
import {calendarEntries,eventLastDay,compareEventStart} from '../calendar-data.js?v=5.6';
import {newsVisible,budapestDay} from '../data/news-lifecycle.js?v=5.6';
import {newsStoryHref} from '../news-panel.js?v=5.6';
import {ensureDocuments} from '../data/domain-loader.js?v=5.6';
import {createChartPanel} from './svg-charts.js?v=5.6';
import {registerAdaptiveState} from '../state/component-state.js?v=5.6';
const page=id=>'#/oldal/'+id;
const action=(text,label,handler)=>{const b=el('button',{className:'adaptive-control',text,attributes:{type:'button','aria-label':label}});b.addEventListener('click',handler);return b;};
const link=(text,href)=>el('a',{text,attributes:{href}});
const list=(rows,empty='Még nincs mentett elem.')=>rows.length?el('ul',{},...rows.slice(0,8).map(([text,href])=>el('li',{},link(text,href)))):el('p',{text:empty});
// DOM-független adatvetületek a műszerfalhoz.
export function dashboardHistory(config){return getHistoryPreference()?readLocalList('csanadi.page-history.v1',allowedPages(config),20):[];}
export function dashboardUpcoming(events,today=budapestDay()){return events.filter(e=>eventLastDay(e)>=today&&e.status!=='cancelled').sort(compareEventStart);}
export function dashboardSavedNews(config,news,ids,today=budapestDay()){return news.filter(n=>ids.includes(n.id)&&newsVisible(n,today)).map(n=>[n.title,newsStoryHref(config,n,today)]);}
export function createPersonalDashboard(config,platform,hold){
 const mode=['desktop','tablet','mobile'].includes(platform)?platform:'desktop';let editing=false,destroyed=false,loading=false,error='';
 const root=el('section',{className:'personal-dashboard30',attributes:{'aria-label':'Személyes műszerfal'}}),grid=el('div',{className:'personal-dashboard-grid30'}),notice=el('p',{attributes:{role:'status','aria-live':'polite'}}),tools=el('div',{className:'utility-actions'}),editor=el('div',{className:'utility-actions'});
 const profile=el('select',{attributes:{'aria-label':'Műszerfal profilja'}},...Object.entries(PROFILES).map(([value,text])=>el('option',{text,attributes:{value}})));
 const addSelect=el('select',{attributes:{'aria-label':'Hozzáadandó tartalmi blokk'}});const edit=action('Műszerfal szerkesztése','Műszerfal szerkesztése',()=>{editing=!editing;hold();draw();edit.focus();});
 const reset=action('Profil alaphelyzetbe','A profil minden nézetének alaphelyzetbe állítása',()=>{if(!window.confirm('Visszaállítod ennek a profilnak a műszerfalait? A kedvencek megmaradnak.'))return;patchPersonal(config,p=>p.dashboard=resetDashboardProfile(p.dashboard,p.profile));draw();notice.textContent='A profil nézetei visszaállítva.';});
 const titleMap=new Map([...config.menu.items.flatMap(g=>g.children.map(p=>[p.id,p.label])),...config.pagePreview.localPages.map(p=>[p.id,p.title]),...Object.values(config.structure3?.primary||{}).map(p=>[p.id,p.title]),...Object.values(config.pagePreview.catalog||{}).filter(x=>x.id).map(x=>[x.id,x.title])]);
 const pageRows=ids=>ids.filter(id=>titleMap.has(id)).map(id=>[titleMap.get(id),page(id)]);
 const personal=()=>getPersonal(config);
 const current=()=>dashboardLayout(personal().dashboard,personal().profile,mode);
 function change(next,message,focusId){const ok=patchPersonal(config,p=>p.dashboard=setDashboardLayout(p.dashboard,p.profile,mode,next));hold();activate();notice.textContent=ok?message:message+' Csak ebben a munkamenetben.';if(focusId)grid.querySelector(`[data-dashboard-block="${focusId}"] summary`)?.focus();}
 profile.addEventListener('change',()=>{patchPersonal(config,p=>p.profile=profile.value);hold();activate();profile.focus();});
 const add=action('Blokk hozzáadása','Kijelölt tartalmi blokk hozzáadása',()=>{const id=addSelect.value,items=current();if(Object.hasOwn(DASHBOARD_BLOCKS,id)&&!items.some(x=>x.id===id))change([...items,{id,size:'normal',collapsed:false,group:''}],'Blokk hozzáadva.',id);});
 tools.append(el('label',{},el('span',{text:'Profil'}),profile),edit,reset);editor.append(addSelect,add);
 root.append(el('h3',{text:'Személyes műszerfal'}),el('p',{text:'Saját nézetenkénti elrendezés, közös helyi mentésekkel.'}),tools,editor,notice,grid);
 function bodyFor(id){
  const today=budapestDay(),allowed=allowedPages(config),fav=readLocalList('csanadi.page-favorites.v1',allowed,100),hist=dashboardHistory(config),events=calendarEntries(config,today),eventIds=new Set(events.map(e=>e.id)),saved=readLocalList('csanadi-calendar-saved-v1',eventIds,eventIds.size),news=(config.publicNews||[]).filter(n=>newsVisible(n,today)),newsIds=new Set(news.map(n=>n.id)),savedNews=readLocalList('csanadi.news-saved.v1',newsIds,newsIds.size),docs=config.documentCenter?.items,media=(config.mediaCenter?.items||[]).filter(x=>x.publication!=='draft'),sports=config.home.sportSuccesses?.items||[],eventRows=arr=>arr.map(e=>[`${e.date} · ${e.title}`,page('news-calendar')+'/esemeny/'+e.id]),docRows=arr=>arr.map(x=>[x.title,page('information-documents')+'/dokumentum/'+x.id]);
  if(id==='favorites')return list(pageRows(fav));if(id==='history')return list(pageRows(hist));if(id==='recommended')return list(pageRows(personalRecommendations(config,personal().profile,fav)),'Nincs új ajánlás.');
  if(id==='savedEvents')return list(eventRows(events.filter(e=>saved.includes(e.id))));if(id==='upcoming')return list(eventRows(dashboardUpcoming(events,today)),'Nincs közelgő esemény.');if(id==='savedNews')return list(dashboardSavedNews(config,news,savedNews,today));
  if(['savedDocuments','bookmarks','resume'].includes(id)){if(!docs)return el('p',{text:error||'Dokumentumok betöltése…'});const dSaved=readLocalList('csanadi.document-favorites.v1',new Set(docs.map(x=>x.id)),docs.length);if(id==='savedDocuments')return list(docRows(docs.filter(x=>dSaved.includes(x.id))));const positions=docs.map(d=>[d,readDocumentPosition(d)]).filter(x=>x[1]).map(([d,p])=>[`${d.title} · ${p.page}. oldal`,page('information-documents')+'/dokumentum/'+d.id]);return list(id==='resume'?[...positions,...pageRows(hist).slice(0,2)]:positions);}
  if(id==='folders'){const groups=new Map();for(const id of fav){const name=personal().folders[id]||'Mappa nélkül';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(id);}return groups.size?el('div',{},...[...groups].slice(0,8).flatMap(([name,ids])=>[el('h5',{text:name}),list(pageRows(ids))])):el('p',{text:'Nincs kedvenc mappa.'});}
  if(id==='sports'){const ordered=[...sports].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id,'hu'));return el('div',{},list(ordered.slice(0,6).map(x=>[x.sport+' · '+x.result,page('sports-results')])) ,link('Teljes eredményarchívum',page('sports-results')));}
  if(id==='statistics')return el('dl',{},...[[sports.length,'Sporteredmény'],[news.length,'Hír'],[events.length,'Esemény'],[media.length,'Médiatétel']].flatMap(([n,t])=>[el('dt',{text:t}),el('dd',{text:n})]));
  if(id==='charts')return createChartPanel({items:dashboardSportSeries(sports),type:'horizontal',allowed:['horizontal','bar','table'],title:'Sporteredmények sportáganként',animate:false});
  if(id==='media')return list(media.slice(0,8).map(x=>[x.title,page('sports-gallery')+'/kep/'+x.id]),'Nincs médiatartalom.');
  if(id==='admission')return list(pageRows(['admission-primary','admission-secondary','admission-deadlines','admission-open']),'A felvételi oldalak a menüből érhetők el.');return el('p',{text:'Nincs adat.'});
 }
 function draw(){if(destroyed)return;profile.value=personal().profile;editor.hidden=!editing;edit.textContent=editing?'Szerkesztés befejezése':'Műszerfal szerkesztése';edit.setAttribute('aria-pressed',String(editing));const activeProfile=personal().profile,items=current(),missing=Object.entries(DASHBOARD_BLOCKS).filter(([id])=>!items.some(x=>x.id===id));addSelect.replaceChildren(...missing.map(([value,text])=>el('option',{text,attributes:{value}})));add.disabled=!missing.length;grid.replaceChildren();let group=null;for(const [index,item] of items.entries()){
  const title=DASHBOARD_BLOCKS[item.id];if(item.group&&item.group!==group)grid.append(el('h4',{className:'dashboard-group30',text:item.group}));group=item.group;
  const detail=el('details',{className:'dashboard-block30',attributes:{'data-dashboard-block':item.id,'data-size':item.size}},el('summary',{text:title}));detail.open=!item.collapsed;let ready=false;function content(){if(detail.open&&!ready){ready=true;detail.append(bodyFor(item.id));}}content();detail.addEventListener('toggle',()=>{if(!detail.isConnected||activeProfile!==personal().profile)return;content();const now=current();if(now.find(x=>x.id===item.id)?.collapsed===detail.open){const next=now.map(x=>x.id===item.id?{...x,collapsed:!detail.open}:x);patchPersonal(config,p=>p.dashboard=setDashboardLayout(p.dashboard,p.profile,mode,next));hold();}});
  const wrap=el('article',{className:'dashboard-card30',attributes:{'data-size':item.size}},detail);
  if(editing){const move=d=>{const next=current();const i=next.findIndex(x=>x.id===item.id);if(i+d<0||i+d>=next.length)return;[next[i],next[i+d]]=[next[i+d],next[i]];change(next,'Blokk áthelyezve.',item.id);};const up=action('Előrébb',title+' előrébb',()=>move(-1)),down=action('Hátrébb',title+' hátrébb',()=>move(1)),remove=action('Eltávolítás',title+' eltávolítása',()=>change(current().filter(x=>x.id!==item.id),'Blokk eltávolítva.'));up.disabled=index===0;down.disabled=index===items.length-1;
   const size=el('select',{attributes:{'aria-label':title+' mérete'}},...Object.entries({compact:'Kompakt',normal:'Normál',wide:'Széles'}).map(([value,text])=>el('option',{text,attributes:{value}})));size.value=item.size;size.addEventListener('change',()=>change(current().map(x=>x.id===item.id?{...x,size:size.value}:x),'Méret mentve.',item.id));const groupInput=el('input',{attributes:{maxlength:40,value:item.group,'aria-label':title+' csoportja',placeholder:'Csoport neve'}});groupInput.addEventListener('change',()=>change(current().map(x=>x.id===item.id?{...x,group:groupInput.value.trim().slice(0,40)}:x),'Csoport mentve.',item.id));wrap.append(el('div',{className:'dashboard-edit30 utility-actions'},up,down,remove,size,groupInput));
  }grid.append(wrap);
 }if(!items.length)grid.append(el('p',{text:'A műszerfal üres. Szerkesztési módban adj hozzá blokkot.'}));}
 function activate(){draw();if(!config.documentCenter&&!loading&&current().some(x=>['savedDocuments','bookmarks','resume'].includes(x.id))){loading=true;ensureDocuments(config).then(()=>{if(!destroyed)draw();}).catch(()=>{error='A dokumentumok átmenetileg nem tölthetők be.';if(!destroyed)draw();}).finally(()=>loading=false);}}
 registerAdaptiveState(root,'personal-dashboard',{snapshot:()=>({editing}),restore:s=>{editing=!!s?.editing;activate();}});
 return {root,activate,isOpen:()=>editing,destroy(){destroyed=true;}};
}
