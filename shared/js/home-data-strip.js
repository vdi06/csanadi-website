import {newsVisible} from "./data/news-lifecycle.js?v=5.9.104";
import {createDataTable} from './components/data-table30.js?v=5.9.104';
import {createMatrixExplorer} from './components/matrix-charts30.js?v=5.9.104';
import {selectFooterTimeline,budapestDay,timelineStatusLabel} from './components/footer-timeline-model.js?v=5.9.104';
import {ensureDocuments} from './data/domain-loader.js?v=5.9.104';
import {addTimelineControls} from './components/timeline-controls.js?v=5.9.104';
import {createHistoryExplorer} from './components/history-explorer.js?v=5.9.104';
import {createChartPanel,animateCounter} from './components/svg-charts.js?v=5.9.104';
import {getPersonal,patchPersonalLocked} from './state/personal-preferences.js?v=5.9.104';
import {verifiedSports,filterSports,loadHistory,schoolYear} from "./components/number-model.js?v=5.9.104";
import { element as el } from './dom.js?v=5.9.104';
import { openContentDialog } from './content-expansion.js?v=5.9.104';

// Every number is derived from the current JSON, never from a decorative sample.
export function homeDataMetrics(config) {
 const docs=config.documentCenter.items;
 const sports=config.home.sportSuccesses.items.filter(x=>schoolYear(x.date)).map(x=>({...x,sourceUrl:x.verified===true?config.contentExpansion.sources[x.source]?.url:undefined}));
 const verified=verifiedSports(sports);
 const years=[...new Set(sports.map(x=>x.date.slice(0,4)))].sort();
 return {documents:{available:docs.filter(x=>x.status==='available'&&x.file).length,total:docs.length},
  collections:[{id:'news',value:config.publicNews.filter(n=>newsVisible(n)).length},{id:'events',value:config.home.calendar.events.length},{id:'media',value:config.mediaCenter.items.filter(x=>x.publication!=='draft').length}],
  sports:{total:sports.length,verified:verified.length,years:years.map(year=>({year,value:sports.filter(x=>x.date.startsWith(year+'-')).length})),items:sports}};
}
// A három eltérő mutató külön skálát kap; a sportsikerek dátumai a forrásrekordokból érkeznek.
const fmt=n=>new Intl.NumberFormat('hu-HU').format(n);
function availability(available,total,labels){const percent=total?Math.round(available/total*100):0;return el('div',{className:'numbers-availability'},el('span',{className:'numbers-percent',text:`${percent}%`}),el('span',{className:'numbers-progress',attributes:{'aria-hidden':'true'}},el('span',{attributes:{style:`--fill:${percent}%`}})),el('span',{className:'numbers-legend'},el('span',{text:`${fmt(available)} megnyitható fájl`}),el('span',{text:`${fmt(total-available)} függő tétel`})))}
function timeline(items,interactive=false){
 const ordered=[...items].sort((a,b)=>b.date.localeCompare(a.date));
 if(!ordered.length)return el('p',{text:'Nincs eredmény a kiválasztott időszakban.'});
 const list=el('ol',{className:'numbers-timeline'});const dateFormat=new Intl.DateTimeFormat('hu-HU',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});
 const row=x=>el('li',{},el('time',{text:dateFormat.format(new Date(x.date+'T00:00:00Z')),attributes:{datetime:x.date}}),el('strong',{text:`${x.sport} · ${x.result}`}),el('span',{text:x.competition}),x.dateKind==='publication'?el('small',{text:'A beszámoló közzétételének dátuma'}):null,x.sourceUrl?.startsWith('https://')?el('a',{text:'Forrás',attributes:{href:x.sourceUrl,target:'_blank'}}):null);
 if(!interactive){list.append(...ordered.slice(0,6).map(row));return list;}
 const size=24;let start=0;const status=el('p',{attributes:{role:'status','aria-live':'polite'}}),prev=el('button',{className:'adaptive-control',text:'Korábbi adag',attributes:{type:'button'}}),next=el('button',{className:'adaptive-control',text:'További eredmények',attributes:{type:'button'}});function draw(){const end=Math.min(start+size,ordered.length);list.replaceChildren(...ordered.slice(start,end).map(row));list.scrollLeft=0;status.textContent=`${start+1}–${end} / ${ordered.length} eredmény`;prev.disabled=start===0;next.disabled=end>=ordered.length;}
 const active=()=>list.isConnected&&!list.closest('[hidden],details:not([open]),dialog:not([open])');prev.addEventListener('click',()=>{if(!active()||prev.disabled)return;start=Math.max(0,start-size);draw()});next.addEventListener('click',()=>{if(active()&&!next.disabled&&start+size<ordered.length){start+=size;draw()}});const tools=addTimelineControls(list,'Sportsikerek idővonala');draw();return el('div',{},tools.controls,list,status,el('div',{className:'data-table30-tools'},prev,next));
}
export function createHomeDataStrip(config,platform,expanded=false){
 const settings=config.home.dataStrip;if(!settings?.enabled)return null;
 if(!expanded)return createCompactStrip(config,platform);
 const m=homeDataMetrics(config),labels=settings.labels,charts=settings.charts||{};
 const titleId=`${platform}-home-data-detail-title`;
 const section=el('section',{className:`numbers-full-content`,attributes:{'aria-labelledby':titleId,'data-home-data-strip':platform}},el('div',{className:'numbers-heading'},el('span',{className:'numbers-kicker',text:'Intézményi adatközpont'}),el('h2',{text:settings.title,attributes:{id:titleId}}),el('p',{text:'A honlap nyilvántartásainak áttekintése, sporteredmények és idővonal. Helyi fejlesztési adatok.'})));
 const row=el('div',{className:'home-data-row'});if(charts.animation===true)section.classList.add("numbers-animated");
 function add(id,graphic,value,summary,detail){
  const def=settings.cards[id];const button=el('button',{className:'numbers-detail-button',text:labels.details,attributes:{type:'button','aria-haspopup':'dialog','aria-label':`${def.title}: ${summary}. ${labels.details}`}}); const card=el('article',{className:'home-data-card',attributes:{'data-metric':id}},el('h3',{className:'home-data-label',text:def.title}),el('strong',{className:'home-data-value',text:value}),el('div',{className:'home-data-graphic'},graphic),button);
  button.addEventListener('click',()=>{if(!live()||!button.isConnected||button.disabled)return;openContentDialog({title:def.title,trigger:button,views:[()=>el('div',{className:'home-data-detail'},el('p',{className:'content-kicker',text:settings.detailKicker}),el('p',{text:def.note}),detail(),el('a',{className:'content-action recommendation-visit',text:labels.open,attributes:{href:'#/oldal/'+def.page}})) ]});});row.append(card);
 }
 const docs=m.documents;
 const saveStatus=el('p',{className:'numbers-filter-status',attributes:{role:'status','aria-live':'polite'}});let saveGeneration=0,viewEpoch=0;
 const live=()=>section.isConnected&&!section.closest('[hidden],details:not([open]),dialog:not([open])');
 const saveChart=update=>{if(!live())return;const ticket=++saveGeneration,epoch=viewEpoch;patchPersonalLocked(config,update,{isCurrent:()=>live()&&epoch===viewEpoch}).then(ok=>{if(live()&&ticket===saveGeneration)saveStatus.textContent=ok?'':'A diagrambeállítás csak ebben a munkamenetben maradt meg.';}).catch(()=>{if(live()&&ticket===saveGeneration)saveStatus.textContent='A diagrambeállítás nem menthető.';});};
 const chart=(id,title,items)=>{const def=charts.svg?.[id]||{};return createChartPanel({items,title,type:getPersonal(config).charts[id]||def.type||'bar',allowed:[...new Set([...(def.allowed||['bar','table']),'horizontal',...(id==='schoolYears'?['area']:[])])],animate:charts.animation===true,selected:getPersonal(config).chartSeries[id]??null,onSelection:series=>saveChart(p=>p.chartSeries[id]=[...series]),onChange:type=>saveChart(p=>p.charts[id]=type)});};
 add('documents',el('div',{},availability(docs.available,docs.total,labels),chart('documents','Dokumentumok',[{label:'Megnyitható',value:docs.available},{label:'Függő',value:docs.total-docs.available}])),`${docs.available}/${docs.total}`,`${docs.available} elérhető dokumentum a(z) ${docs.total} tételből`,()=>el('dl',{className:'home-data-detail-list'},el('dt',{text:labels.available}),el('dd',{text:docs.available}),el('dt',{text:labels.pending}),el('dd',{text:docs.total-docs.available})));
 const sum=m.collections.reduce((a,x)=>a+x.value,0);
 add('collections',chart('collections','Tartalmi bejegyzések',m.collections.map(x=>({label:labels[x.id]||x.id,value:x.value}))),sum, m.collections.map(x=>`${labels[x.id]}: ${x.value}`).join(', '),()=>el('dl',{className:'home-data-detail-list'},...m.collections.flatMap(x=>[el('dt',{text:labels[x.id]||x.id}),el('dd',{text:x.value})])));
 add('sports',timeline(m.sports.items),m.sports.total,`${m.sports.total} eredményrekord`,()=>createDataTable({title:'Sporteredmények',rows:m.sports.items,columns:[{key:'date',label:'Dátum',type:'date'},{key:'sport',label:'Sportág',type:'text'},{key:'result',label:'Eredmény',type:'text'},{key:'competition',label:'Verseny',type:'text'}],initial:{sort:'date',desc:true}}).root);
 // Keep the original three metric cards; the extended explorer is a separate full-width region.
 const select=(label,values)=>el('select',{className:'form-control',attributes:{'aria-label':label}},el('option',{text:'Összes',attributes:{value:''}}),...values.map(v=>el('option',{text:v,attributes:{value:v}})));
 const localSports=config.home.sportSuccesses.items;const year=select('Sportsiker éve',[...new Set(localSports.map(x=>x.date.slice(0,4)))].sort()),sport=select('Sportág',[...new Set(localSports.map(x=>x.sport))].sort((a,b)=>a.localeCompare(b,'hu')));
 const academicYear=select('Sportsiker tanéve',[...new Set(localSports.map(x=>schoolYear(x.date)).filter(Boolean))].sort());
 const resetFilters=el('button',{className:'numbers-detail-button',text:'Szűrők törlése',attributes:{type:'button'}});
 const filterStatus=el('p',{className:'numbers-filter-status',attributes:{role:'status','aria-live':'polite'}}),results=el('div',{className:'numbers-filter-results'});
 const explorer=el('div',{className:'numbers-explorer'},el('h3',{text:'Sportsikerek szűrése'}),el('div',{className:'numbers-filters'},el('label',{},el('span',{text:'Naptári év'}),year),el('label',{},el('span',{text:'Tanév'}),academicYear),el('label',{},el('span',{text:'Sportág'}),sport)),resetFilters,filterStatus,results);
 const sportCard=row.querySelector('[data-metric=sports] .home-data-graphic');sportCard.replaceChildren(explorer);
 const matrixExplorer=createMatrixExplorer(verifiedSports(m.sports.items),config.home.sportSuccesses.items);
 function update(){const items=filterSports(m.sports.items,year.value,sport.value,academicYear.value);const local=localSports.filter(x=>(!year.value||x.date.startsWith(year.value+'-'))&&(!sport.value||x.sport===sport.value)&&(!academicYear.value||schoolYear(x.date)===academicYear.value));filterStatus.textContent=`${local.length} helyi rekord (${items.length} forrással jelölt)`;results.replaceChildren(timeline(local,true));matrixExplorer.setRecords(items,local);}
 for(const control of [year,sport,academicYear])control.addEventListener('change',()=>{if(live()&&!control.disabled&&control.isConnected)update();});resetFilters.addEventListener('click',()=>{if(!live()||resetFilters.disabled)return;year.value=sport.value=academicYear.value='';update();});update();
 const years=[...new Set(localSports.map(x=>schoolYear(x.date)).filter(Boolean))].sort().map(id=>({id,value:localSports.filter(x=>schoolYear(x.date)===id).length})),yearLabels=Object.fromEntries(years.map(x=>[x.id,x.id+' tanév']));const yearView=el('div',{className:'numbers-year-view'},chart('schoolYears','Tanévi sportsikerek',years.map(x=>({label:yearLabels[x.id],value:x.value}))));
 const viewButton=el('button',{className:'numbers-detail-button',text:'Adatok táblázatban',attributes:{type:'button','aria-pressed':'false'}});let table=yearView.querySelector('select').value==='table';const syncButton=()=>{table=yearView.querySelector('select').value==='table';viewButton.textContent=table?'Grafikon megjelenítése':'Adatok táblázatban';viewButton.setAttribute('aria-pressed',String(table));};yearView.querySelector('select').addEventListener('change',syncButton);syncButton();const setTable=(show,notify=false)=>{yearView.querySelector('.school-chart-panel').setChartType(show?'table':(charts.svg?.schoolYears?.type||'bar'),{notify});syncButton();};viewButton.addEventListener('click',()=>{if(live()&&!viewButton.disabled)setTable(!table,true);});
 const annual=el('article',{className:'numbers-extra'},el('h3',{text:'Sporteredmények tanévenként'}),el('p',{text:'A helyi eredményrekordok száma tanévenként, szeptemberi tanévkezdéssel. A mintaadatok a véglegesítéskor cserélhetők.'}),yearView,viewButton);
 const history=el('details',{className:'numbers-extra numbers-history'},el('summary',{text:'Az iskola történetének idővonala'}));const historyBody=el('div',{className:'numbers-history-body'});history.append(historyBody);let loading=false,loaded=false,historyRange=null;
 async function drawHistory(){if(!history.open||loading||loaded||!history.isConnected)return;loading=true;historyBody.setAttribute('aria-busy','true');historyBody.replaceChildren(el('p',{attributes:{role:'status'}},el('span',{className:'spinner-border spinner-sm',attributes:{'data-csanadi-component':'publicSpinner','aria-hidden':'true'}}),el('span',{text:'Történeti adatok betöltése…'})));try{const items=await loadHistory(config);if(!history.isConnected)return;const panel=createHistoryExplorer(items);panel.setRange(historyRange);historyBody.replaceChildren(panel);loaded=true;}catch(e){if(!history.isConnected)return;const retry=el('button',{className:'numbers-detail-button',text:'Újrapróbálás',attributes:{type:'button'}});retry.addEventListener('click',()=>{if(retry.isConnected&&historyBody.contains(retry))drawHistory();});historyBody.replaceChildren(el('p',{text:'A történeti adatforrás nem tölthető be.',attributes:{role:'status'}}),retry);}finally{loading=false;historyBody.setAttribute('aria-busy','false');}}
 history.addEventListener('toggle',drawHistory);
 section.adaptiveSnapshot=()=>({year:year.value,sport:sport.value,academicYear:academicYear.value,table,matrix:matrixExplorer.snapshot(),history:history.open,historyRange:historyBody.firstElementChild?.getRange?.()||historyRange});section.adaptiveRestore=x=>{year.value=x?.year||'';sport.value=x?.sport||'';academicYear.value=x?.academicYear||'';update();matrixExplorer.restore(x?.matrix);if(!!x?.table!==table)setTable(!!x?.table);historyRange=x?.historyRange||null;historyBody.firstElementChild?.setRange?.(historyRange);history.open=!!x?.history;};

 if(charts.animation===true){animateCounter(row.querySelector('[data-metric=collections] .home-data-value'),sum);animateCounter(row.querySelector('[data-metric=sports] .home-data-value'),m.sports.total);}
 const order=el('select',{className:'form-control',attributes:{'aria-label':'Adatközpont kártyasorrendje'}});const ids=['documents','collections','sports'],orders=ids.flatMap(a=>ids.filter(b=>b!==a).map(b=>[a,b,ids.find(c=>c!==a&&c!==b)]));for(const seq of orders)order.append(el('option',{text:seq.map(id=>settings.cards[id].title).join(' → '),attributes:{value:seq.join(',')}}));const applyOrder=seq=>{for(const id of seq){const card=row.querySelector(`[data-metric=${id}]`);if(card)row.append(card);}};const savedOrder=getPersonal(config).chartOrder;order.value=savedOrder.join(',');applyOrder(savedOrder);order.addEventListener('change',()=>{const seq=orders.find(x=>x.join(',')===order.value);if(!seq)return;if(!live()||!order.isConnected||order.disabled)return;saveChart(p=>p.chartOrder=seq);applyOrder(seq);});section.querySelector('.numbers-heading').append(el('label',{className:'numbers-card-order'},el('span',{text:'Adatkártyák sorrendje'}),order));
 section.cancelPendingOperations=()=>{viewEpoch++;saveGeneration++;for(const panel of section.querySelectorAll('.school-chart-panel,.matrix-chart30'))panel.cancelPendingExport?.();};
 section.append(row,saveStatus,annual,matrixExplorer.root,history,el('p' ,{className:'numbers-footnote',text:'A tartalmi darabszám bemutató- és ellenőrizendő rekordokat is tartalmaz. Az idővonal nem az iskola teljes eredménytörténete.'}));return section;
}

// A kezdőlapon csak egy vízszintes idősáv; a részletes, közös komponens az első megnyitáskor készül el.
function createCompactStrip(config,platform){
 const dialogId=`${platform}-numbers-dialog`,eventDialogId=`${platform}-numbers-event-dialog`;
 let lastSignature='',disposed=false;
 const open=el('button',{className:'numbers-compact-trigger',attributes:{type:'button','aria-haspopup':'dialog','aria-controls':dialogId,'aria-label':'Csanádi számokban – részletes adatközpont megnyitása'}},el('span',{className:'numbers-compact-title'},el('span',{text:config.home.dataStrip.title})));
 const line=el('div',{className:'numbers-compact-line',attributes:{role:'group','aria-label':'Az iskola és a sportélet történeti mérföldkövei'}});
 const outer=el('section',{className:`home-data-strip home-data-strip-${platform} numbers-compact footer-timeline`,attributes:{'aria-label':config.home.dataStrip.title,'data-home-data-strip':platform,'data-adaptive-state':'numbers-explorer'}},open,line);
 let content=null,dialog=null,eventDialog=null,saved=null,slot=null,loading=false;
 // A két ablak külön életciklust és fókusz-visszaadást kap, közös vizuális kerettel.
 function makeDialog(id,titleId,variant){
  const close=el('button',{className:'numbers-detail-button numbers-dialog-close',text:'Bezárás ×',attributes:{type:'button','aria-label':'Ablak bezárása'}});
  const box=el('dialog',{className:`school-data-dialog ${variant}`,attributes:{id,'aria-labelledby':titleId}},close);outer.append(box);
  let trigger=open;
  const cancel=()=>{if(box===dialog)content?.cancelPendingOperations?.();};
  close.addEventListener('click',()=>{if(disposed||!box.open||!outer.contains(box)||!box.contains(close)||!close.isConnected)return;cancel();box.close();});
  box.addEventListener('cancel',()=>{if(!disposed&&box.open&&box.isConnected)cancel();});
  box.addEventListener('close',()=>{if(disposed||box.open||!box.isConnected)return;cancel();const restore=()=>{if(disposed||box.open||!box.isConnected)return;const target=trigger.isConnected?trigger:open;if(!target.isConnected||target.closest('[hidden],[inert],dialog:not([open])'))return;const active=document.querySelector('dialog[open]:modal');if(!active||active.contains(target))target.focus({preventScroll:true});};restore();requestAnimationFrame(restore);draw();});
  box.addEventListener('click',event=>{if(!disposed&&box.open&&box.isConnected&&event.target===box){const b=box.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom){cancel();box.close();}}});
  box.present=source=>{if(disposed||box.open)return;cancel();trigger=source;box.showModal();box.scrollTop=0;close.focus({preventScroll:true});};
  return box;
 }
 function ensure(){if(dialog)return;slot=el('div',{className:'numbers-lazy-slot'},el('h2',{text:config.home.dataStrip.title,attributes:{id:`${platform}-home-data-detail-title`}}));dialog=makeDialog(dialogId,`${platform}-home-data-detail-title`,'numbers-metrics-dialog');dialog.append(slot);}
 function loadMetrics(){if(content||loading||disposed)return;loading=true;const heading=()=>el('h2',{text:config.home.dataStrip.title,attributes:{id:`${platform}-home-data-detail-title`}});slot.setAttribute('aria-busy','true');slot.replaceChildren(heading(),el('p',{attributes:{role:'status'}},el('span',{className:'spinner-border spinner-sm',attributes:{'data-csanadi-component':'publicSpinner','aria-hidden':'true'}}),el('span',{text:'Adatok betöltése…'})));
 const render=()=>{if(disposed)return;const next=createHomeDataStrip(config,platform,true);if(saved)next.adaptiveRestore(saved);slot.replaceChildren(next);content=next;};
 const fail=()=>{if(disposed)return;const retry=el('button',{className:'numbers-detail-button',text:'Adatok újrapróbálása',attributes:{type:'button'}});retry.addEventListener('click',()=>{if(!disposed&&outer.isConnected&&outer.contains(dialog)&&retry.isConnected&&dialog.open&&slot.contains(retry)&&!retry.closest('[hidden],[inert]'))loadMetrics();});slot.replaceChildren(heading(),el('p',{text:'A dokumentumadatok átmenetileg nem érhetők el. Próbáld újra később.',attributes:{role:'status'}}),retry);};
 if(config.documentCenter){try{render();}catch{fail();}finally{loading=false;slot.setAttribute('aria-busy','false');}return;}
 Promise.resolve().then(()=>ensureDocuments(config)).then(render).catch(fail).finally(()=>{loading=false;slot.setAttribute('aria-busy','false');});}
 function showMetrics(trigger){if(disposed||!outer.isConnected||!outer.contains(trigger)||!trigger.isConnected||trigger.closest('[hidden],[inert],dialog:not([open])'))return;ensure();dialog.present(trigger);loadMetrics();}
 function showEvent(trigger,event){
  if(disposed||!line.contains(trigger)||!trigger.isConnected||trigger.closest('[hidden],[inert],dialog:not([open])'))return;
  if(!eventDialog){
   eventDialog=makeDialog(eventDialogId,`${platform}-numbers-event-title`,'numbers-event-dialog');
   const go=el('button',{className:'numbers-detail-button numbers-open-metrics',text:config.home.dataStrip.title,attributes:{type:'button','aria-haspopup':'dialog','aria-controls':dialogId}});
   go.addEventListener('click',()=>showMetrics(go));
   eventDialog.append(el('header',{className:'numbers-event-heading'},el('span',{className:'numbers-kicker',text:'Idővonal'}),el('h2',{text:'Adatok és eredmények',attributes:{id:`${platform}-numbers-event-title`}}),el('p',{text:'Az iskola és a sportélet jelentős történeti mérföldkövei.'})),el('article',{className:'numbers-selected-event',attributes:{'aria-live':'polite'}}),el('div',{className:'numbers-event-next'},el('div',{},el('strong',{text:config.home.dataStrip.title}),el('p',{text:'Dokumentumok, tartalmi nyilvántartások, sportsikerek és grafikonok külön ablakban.'})),go));
  }
  const detail=eventDialog.querySelector('.numbers-selected-event');detail.replaceChildren(el('h3',{text:event.period+' – '+event.title}),el('p',{className:'numbers-event-status',text:timelineStatusLabel(config,event.status)}),el('p',{text:event.description}),...(event.verifiedAt?[el('p',{className:'numbers-event-source-date',text:'Forrás ellenőrzése: '+event.verifiedAt})]:[]),el('a',{text:'Esemény forrása',attributes:{href:event.source,target:'_blank',rel:'noopener noreferrer'}}));
  eventDialog.present(trigger);
 }
 function draw(){
  if(disposed)return;const points=selectFooterTimeline(config,undefined,budapestDay()),signature=JSON.stringify(points);
  if(signature===lastSignature||dialog?.open||eventDialog?.open||line.contains(document.activeElement))return;
  lastSignature=signature;line.replaceChildren();
  for(const x of points){const label=timelineStatusLabel(config,x.status), dynamic=!['history','result','sport-history'].includes(x.status);const button=el('button',{className:'numbers-compact-point',attributes:{type:'button','aria-haspopup':'dialog','aria-controls':eventDialogId,'aria-label':x.period+' – '+x.title+(dynamic?' – '+label:''),'data-event-status':x.status,'data-event-id':x.id}},el('span',{className:'numbers-compact-date'},el('span',{className:'numbers-date-full',text:x.period}),el('span',{className:'numbers-date-year',text:x.period.slice(0,4)})),el('span',{className:'numbers-compact-dot',attributes:{'aria-hidden':'true'}}),el('span',{className:'numbers-compact-result'},el('span',{text:x.title}),dynamic?el('small',{className:'numbers-compact-status',text:label}):null));button.addEventListener('click',()=>showEvent(button,x));line.append(button);}
 }
 draw();line.addEventListener('focusout',()=>queueMicrotask(draw));
 outer.refreshTimeline=async()=>{if(!disposed)draw();};
 outer.destroyTimeline=()=>{disposed=true;content?.cancelPendingOperations?.();if(dialog?.open)dialog.close();if(eventDialog?.open)eventDialog.close();};
 open.addEventListener('click',()=>showMetrics(open));
 outer.adaptiveSnapshot=()=>content?.adaptiveSnapshot?.()||saved;outer.adaptiveRestore=value=>{saved=value;if(content&&value)content.adaptiveRestore(value);};
 return outer;
}
