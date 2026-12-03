import {invokeComponent} from '../bootstrap-runtime52.js?v=5.8';
import {normalizeSearchText,tokenScore} from '../search-index.js?v=5.8';
import {element as el} from '../dom.js?v=5.8';
import {ensureDocuments} from '../data/domain-loader.js?v=5.8';
import {recommendationTopics,recommendationPreview,relatedRecords} from '../recommendations.js?v=5.8';
import {libraryRecords} from './page-library.js?v=5.8';
const indexes=new WeakMap();
const viewState=new WeakMap();
const NAV_KEY='csanadi.wayfinding.session.v1';
/** Tab-local view state only; no queries or browsing history persisted. */
export function cleanNavigationView(raw,groups){
 const groupIds=new Set(groups.map(g=>g.id)),pageIds=new Set(groups.flatMap(g=>g.pages.flatMap(p=>[p.id,...p.children.map(c=>c.id)])));
 const view=['tree','diagram','categories'].includes(raw?.view)?raw.view:'tree';
 const closed=new Set(Array.isArray(raw?.closed)?raw.closed.filter(x=>groupIds.has(x)):[]);
 const sideOpen=new Map(Array.isArray(raw?.sideOpen)?raw.sideOpen.filter(x=>Array.isArray(x)&&x.length===2&&pageIds.has(x[0])&&typeof x[1]==='boolean'):[]);
 const positions=new Map(Array.isArray(raw?.positions)?raw.positions.filter(x=>Array.isArray(x)&&x.length===2&&pageIds.has(x[0])&&Number.isFinite(x[1])&&x[1]>=0&&x[1]<=1000000).slice(-66):[]);
 return {view,closed,sideOpen,positions,filters:new Map()};
}
function loadView(groups){let raw=null;try{raw=JSON.parse(sessionStorage.getItem(NAV_KEY)||'null');}catch{}return cleanNavigationView(raw,groups);}
function saveView(ui){try{sessionStorage.setItem(NAV_KEY,JSON.stringify({view:ui.view,closed:[...ui.closed],sideOpen:[...ui.sideOpen],positions:[...ui.positions]}));}catch{/* Storage may be disabled. */}}


// A teljes oldaltérkép a már validált katalógusból készül, külön letöltés nélkül.
export function navigationModel(config){
 const locals=config.pagePreview.localPages||[];
 const cached=indexes.get(config); if(cached&&cached.structure===config.structure3&&cached.menu===config.menu&&cached.items===config.menu.items&&cached.locals===locals&&cached.groups===config.structure3?.groups&&cached.primary===config.structure3?.primary&&cached.secondary===config.structure3?.secondary)return cached.model;
 const original=config.menu.items.map(g=>({id:g.id,title:g.label,pages:g.children.map(p=>({id:p.id,title:p.label,children:locals.filter(l=>l.parentId===p.id).map(l=>({id:l.id,title:l.title}))}))}));
 const s=config.structure3;let result=original;
 if(s){const labels=new Map(config.menu.items.flatMap(g=>g.children.map(p=>[p.id,p.label])));
 result=s.groups.map(g=>{const ids=[...g.children.filter(c=>c.kind==='elsődleges').map(c=>c.id),...(s.secondary||[]).filter(c=>g.children.some(x=>x.id===c.parent)).map(c=>c.id)];return {id:g.id,title:g.label,pages:ids.map(id=>{const p=s.primary[id],topics=p.topics.filter(t=>t!==id).map(t=>({id:t,title:labels.get(t)})),local=locals.filter(l=>p.topics.includes(l.parentId)).map(l=>({id:l.id,title:l.title}));return {id,title:p.title,children:[...topics,...local]};})};});}
 indexes.set(config,{structure:s,menu:config.menu,items:config.menu.items,locals,groups:s?.groups,primary:s?.primary,secondary:s?.secondary,model:result});return result;
}
export function locatePage(groups,id){
 for(const group of groups)for(const page of group.pages){
  if(page.id===id)return {group,page,current:page};
  const child=page.children.find(c=>c.id===id);if(child)return {group,page,current:child};
 }
 return null;
}
export const normalizeNav=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('hu-HU').trim();
const href=id=>'#/oldal/'+id;
/** Cím és témakör szerinti gyorskeresés, determinisztikus sorrendben. */
export function quickPageMatches(groups,query,synonyms=[]){
 const q=normalizeSearchText(query),words=[...new Set(q.split(/\s+/).filter(Boolean))].slice(0,8);if(!words.length)return [];
 const synonymTerms=synonyms.filter(Array.isArray).map(g=>g.flatMap(v=>normalizeSearchText(v).split(/\s+/).filter(Boolean)));
 const hits=[];for(const group of groups)for(const page of group.pages)for(const current of [page,...page.children]){
  const title=normalizeSearchText(current.title),path=[group.title,...(current===page?[]:[page.title]),current.title],pathText=normalizeSearchText(path.join(' ')),titleWords=title.split(' '),pathWords=pathText.split(' ');
  const aliases=new Set(synonymTerms.filter(g=>g.some(v=>pathWords.includes(v))).flat());
  const scores=words.map(word=>{let best=0;for(const [tokens,weight] of [[titleWords,4],[pathWords,2],[aliases,1]]){if(best>=100*weight)continue;for(const token of tokens){best=Math.max(best,tokenScore(word,token)*weight);if(best>=100*weight)break;}}return best;});
  if(scores.some(v=>!v))continue;
  const score=scores.reduce((a,b)=>a+b,0)+(title===q?1000:title.startsWith(q)?450:title.includes(q)?200:0);
  hits.push({id:current.id,title:current.title,path,score});
 }return hits.sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title,'hu-HU')||a.id.localeCompare(b.id));
}

/** Recovery accepts a close registered route ID as well as a Hungarian title; never redirects. */
export function recoverPageMatches(groups,query,synonyms=[]){
 const q=normalizeNav(query).slice(0,120), words=q.split(/[^a-z0-9]+/).filter(Boolean);if(!words.length)return [];
 const candidates=groups.flatMap(g=>g.pages.flatMap(p=>[p,...p.children]));
 const matches=[];for(const p of candidates){const parts=p.id.split('-');if(parts.length!==words.length)continue;const scores=words.map((v,i)=>tokenScore(v,parts[i]));if(scores.some(x=>!x))continue;matches.push({id:p.id,score:scores.reduce((a,b)=>a+b,0)});}
 return [...new Set([...matches.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).map(x=>x.id),...quickPageMatches(groups,q.replace(/-/g,' '),synonyms).map(x=>x.id)])].slice(0,4);
}

const sessions=new WeakMap();
const readingPositions=new WeakMap();
export function visitState(config,route,entry=null){
 let state=sessions.get(config);if(!state){state={entries:[],index:-1};sessions.set(config,state);}
 let i=entry===null?-1:state.entries.findIndex(x=>x.entry===entry);
 if(i>=0){state.entries[i]={route,entry};state.index=i;return state;}
 if(state.entries[state.index]?.route===route&&(entry===null||state.entries[state.index]?.entry===entry))return state;
 if(entry===null&&state.entries[state.index-1]?.route===route){state.index--;return state;}
 if(entry===null&&state.entries[state.index+1]?.route===route){state.index++;return state;}
 state.entries=state.entries.slice(0,state.index+1);state.entries.push({route,entry});if(state.entries.length>100)state.entries.shift();state.index=state.entries.length-1;return state;
}
export function previousVisit(config,route){const state=visitState(config,route);return state.entries[state.index-1]?.route||null;}
export function currentMenuLocation(config,hash){const id=/^#\/oldal\/([a-z0-9-]+)(?:\/|$)/.exec(hash)?.[1];return locatePage(navigationModel(config),id);}
const routeHref=(config,r)=>r?.startsWith('page:')?href(r.slice(5)):r==='home'?config.routes.home:null;
function browserEntry(){try{let key=history.state?.csanadiNav;if(!key){key=globalThis.crypto?.randomUUID?.()||String(Date.now())+Math.random();history.replaceState({...history.state,csanadiNav:key},'');}return key;}catch{return null;}}
let articleSpyCounter=0;
/** Local article navigation never changes the SPA hash. The viewport is body, not the article. */
export function mountArticleScrollspy(main,{handheld=false}={}){
 const body=document.body,article=main.querySelector(handheld?'article.mobile-page-preview':'article.desktop-page-preview');
 const targets=article?[...article.querySelectorAll(handheld?'.mobile-compact-card':'h2,h3')].filter(h=>!h.closest('[hidden],.visually-hidden,details:not([open])')):[];
 const headings=targets.map(h=>({h,label:(handheld?h.querySelector('h2')?.textContent:h.textContent)?.trim(),focus:handheld?h.querySelector('.mobile-compact-panel'):h})).filter(t=>t.label&&t.focus).slice(0,40);
 if(headings.length<4||body.hasAttribute('data-csanadi-component')||body.hasAttribute('data-bs-target'))return ()=>{};
 const id='article-scrollspy57-'+(++articleSpyCounter),nav=el('nav',{className:'nav article-scrollspy57',attributes:{id,'aria-label':'Az oldal szakaszai'}}),assigned=[];let disposed=false;
 for(const [i,{h,label,focus}] of headings.entries()){
  let target=h.getAttribute('id');if(!target||!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(target)||document.getElementById(target)!==h){const old=target;target=id+'-'+i;h.setAttribute('id',target);assigned.push({h,old,target});}
  const a=el('a',{className:'nav-link',text:label,attributes:{href:'#'+target}});
  a.addEventListener('click',e=>{e.preventDefault();if(disposed||!main.isConnected||!main.contains(h))return;h.scrollIntoView({block:'start'});const old=focus.getAttribute('tabindex');if(focus===h&&old===null)focus.setAttribute('tabindex','-1');focus.focus({preventScroll:true});if(focus===h&&old===null)focus.removeAttribute('tabindex');});nav.append(a);
 }
 article.prepend(nav);body.setAttribute('data-csanadi-component','publicScrollspy');body.setAttribute('data-csanadi-plugin','scrollspy');body.setAttribute('data-bs-target','#'+id);
 return ()=>{if(disposed)return;disposed=true;if(body.getAttribute('data-bs-target')==='#'+id){for(const k of ['data-csanadi-component','data-csanadi-plugin','data-bs-target'])body.removeAttribute(k);}nav.remove();for(const {h,old,target} of assigned)if(h.getAttribute('id')===target){if(old===null)h.removeAttribute('id');else h.setAttribute('id',old);}};
}
export function mountWayfinding(root,config,route){
 if(route==='gate'||config.gateOnly)return ()=>{};
 const header=root.querySelector('.desktop-header,.mobile-header'),main=root.querySelector('main');if(!header||!main)return ()=>{};
 const groups=navigationModel(config),ui=viewState.get(config)||loadView(groups);viewState.set(config,ui);const id=route.startsWith('page:')?route.slice(5):null,here=locatePage(groups,id);
 const entry=browserEntry(), priorState=sessions.get(config), returning=entry!==null&&priorState?.entries.some(x=>x.entry===entry)&&priorState?.entries[priorState.index]?.entry!==entry;
 const state=visitState(config,route,entry),previous=state.entries[state.index-1]?.route,next=state.entries[state.index+1]?.route,prev=previous?.startsWith('page:')?locatePage(groups,previous.slice(5)):null;
 const link=(text,url,current=false)=>{const a=el('a',{text,attributes:{href:url,'aria-current':current?'page':undefined}});a.addEventListener('click',e=>{if(destroyed){e.preventDefault();return;}if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;if(a.closest('.context-help-body'))return;e.preventDefault();if(dialog.open)dialog.close();location.hash=url;});return a;};
 const btn=(text,action,attrs={})=>{const b=el('button',{text,attributes:{type:'button',...attrs}});b.addEventListener('click',action);return b;};
 const home=()=>link('Kezdőlap',config.routes.home,route==='home');
 const dialog=el('dialog',{className:'wayfinding-dialog dialog',attributes:{'aria-labelledby':'wayfinding-title','data-csanadi-component':'publicScrollspy','data-csanadi-plugin':'scrollspy','data-bs-target':'#wayfinding-scrollspy56'}});
 const close=btn('Bezárás',()=>dialog.close());
 const filter=el('select',{attributes:{id:'wayfinding-group'}},el('option',{text:'Minden témakör',attributes:{value:''}}),...groups.map(g=>el('option',{text:g.title,attributes:{value:g.id}})));
 const search=el('input',{attributes:{type:'search',id:'wayfinding-search',placeholder:'Pl. felvételi, órarend','autocomplete':'off',maxlength:120}});
 const allPages=groups.flatMap(g=>g.pages.flatMap(p=>[p,...p.children]));const allowed=new Set(allPages.map(p=>p.id));
 const status=el('p',{className:'wayfinding-status',attributes:{role:'status','aria-live':'polite'}}),results=el('div',{className:'wayfinding-results'});
 let opener=null,destroyed=false,mode='map';
 const spyNav=el('nav',{className:'nav nav-pills flex-wrap wayfinding-scrollspy56',attributes:{id:'wayfinding-scrollspy56','aria-label':'Ugrás a megnyitott oldaltérkép témaköreihez'}});spyNav.hidden=true;
 let filteredClosed=new Set(),filterSignature='';
 const filtered=()=>!!(search.value.trim()||filter.value);
 const collapsed=()=>filtered()?filteredClosed:ui.closed;
 const tools=el('div',{className:'wayfinding-tools'}), modes=el('div',{className:'wayfinding-modes'}), viewControls=el('div',{className:'wayfinding-modes'});
 const rememberFilter=()=>ui.filters.set(mode,{query:search.value,group:filter.value});
 const switchMode=(name)=>{if(mode!==name){rememberFilter();const saved=ui.filters.get(name);search.value=saved?.query||(['map','search'].includes(mode)&&['map','search'].includes(name)?search.value:'');filter.value=saved?.group||'';}mode=name;for(const b of modes.children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));draw();};
 for(const [name,title] of [['map','Oldaltérkép'],['search','Keresés'],['audience','Célcsoportok'],['favorite','Kedvencek'],['history','Előzmények'],['help','Merre tovább?']]){const b=btn(title,()=>switchMode(name),{'aria-pressed':String(name==='map')});b.dataset.mode=name;modes.append(b);}
 for(const [name,title] of [['tree','Fanézet'],['diagram','Diagram'],['categories','Kategóriák']]){const b=btn(title,()=>{ui.view=name;saveView(ui);draw();},{'aria-pressed':'false'});b.dataset.view=name;viewControls.append(b);}
 const showLibrary=()=>{opener=null;if(dialog.open)dialog.close();const lib=root.querySelector('.page-library');if(lib){lib.open=true;lib.querySelector('summary')?.focus();lib.scrollIntoView({block:'start'});}};
 const showSearch=()=>{opener=null;if(dialog.open)dialog.close();header.querySelector('.desktop-search-toggle,.mobile-search-toggle')?.click();};
 // This supplemental navigation uses Bootstrap's actual Menu/Submenu and NavOverflow markup.
 // The existing ring/compass and hash route handlers remain the sole owners of their controls.
 const quickLink=(p)=>{const a=link(p.title,href(p.id),p.id===id);a.className='menu-item';return a;};
 const quickMenu=el('div',{className:'menu'},...groups.map(g=>el('div',{className:'submenu',attributes:{'data-csanadi-component':'publicSubmenu'}},el('button',{className:'menu-item',text:g.title,attributes:{type:'button'}}),el('div',{className:'menu'},...g.pages.map(p=>p.children.length?el('div',{className:'submenu'},el('button',{className:'menu-item',text:p.title,attributes:{type:'button'}}),el('div',{className:'menu'},quickLink(p),...p.children.map(quickLink))):quickLink(p))))));
 const quickToggle=el('button',{className:'btn-outline theme-secondary',text:'Oldalak menüből',attributes:{type:'button','data-bs-toggle':'menu','aria-expanded':'false','data-csanadi-component':'publicMenu','data-csanadi-plugin':'menu'}});
 // The native group selection below remains available if a plugin cannot initialise.
 const quickNav=el('nav',{className:'navbar wayfinding-bootstrap-nav',attributes:{'aria-label':'Gyors navigáció','data-csanadi-component':'publicNavbar'}},el('div',{},quickToggle,quickMenu),el('div',{className:'nav-overflow',attributes:{'data-csanadi-component':'publicOverflow'}},el('ul',{className:'nav nav-pills'},...groups.map(g=>el('li',{className:'nav-item'},el('button',{className:'nav-link',text:g.title,attributes:{type:'button','data-nav-quick-group':g.id}}))))));
 for(const b of quickNav.querySelectorAll('[data-nav-quick-group]'))b.addEventListener('click',()=>{switchMode('map');search.value='';filter.value=b.dataset.navQuickGroup;draw();});
 const titleOf=r=>r==='home'?'Kezdőlap':locatePage(groups,r?.slice(5))?.current.title||'Oldal';
 const recordList=ids=>el('ul',{className:'wayfinding-list'},...ids.filter(x=>allowed.has(x)).map(x=>el('li',{},link(locatePage(groups,x).current.title,href(x),x===id))));

 function historyItem(x){
  const current=x===state.entries[state.index];const a=link(titleOf(x.route),routeHref(config,x.route),current);
  a.addEventListener('click',e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!x.entry||!entry)return;
   e.preventDefault();e.stopImmediatePropagation();const delta=state.entries.indexOf(x)-state.index;dialog.close();if(delta)history.go(delta);
  },{capture:true});return a;
 }
 function draw(){
  if(destroyed)return;spyNav.replaceChildren();spyNav.hidden=true;
  const words=normalizeNav(search.value).split(/\s+/).filter(Boolean);let count=0;
  const signature=JSON.stringify([search.value.trim(),filter.value]);if(signature!==filterSignature){filteredClosed.clear();filterSignature=signature;}
  const matches=(...parts)=>words.every(w=>normalizeNav(parts.join(' ')).includes(w));
  results.replaceChildren();tools.hidden=mode!=='map';quickNav.hidden=mode!=='map';viewControls.hidden=mode!=='map';dialog.querySelector('.wayfinding-filter').hidden=!['map','search','audience','favorite','history'].includes(mode);filter.closest('label').hidden=mode!=='map';dialog.querySelector('.wayfinding-map-intro').hidden=mode!=='map';delete results.dataset.view;if(mode!=='map')invokeComponent(dialog,'refresh');
  for(const b of viewControls.children)b.setAttribute('aria-pressed',String(b.dataset.view===ui.view));
  if(mode==='search'){
   const hits=quickPageMatches(groups,search.value,config.home.search.synonyms);status.textContent=search.value.trim()?`${hits.length} oldal a cím és témakör alapján.`:'Írj be egy oldalcímet vagy témakört.';
   if(hits.length){const list=el('ul',{className:'wayfinding-list wayfinding-quick-results'});for(const h of hits)list.append(el('li',{},link(h.title,href(h.id),id===h.id),el('small',{text:h.path.join(' › ')}),el('p',{className:'wayfinding-hit-preview',text:(config.pagePreview.catalog?.[h.id]?.intro||config.pagePreview.localPages?.find(p=>p.id===h.id)?.preview?.summary||'').slice(0,180)})));results.append(list);}
   else if(search.value.trim())results.append(el('p',{text:'Nincs megfelelő oldalcím. A teljes kereső a tartalomban, hírekben és dokumentumokban is keres.'}));
   results.append(btn('Teljes kereső megnyitása',showSearch));return;}

  if(mode==='audience'){const found=new Set();for(const a of config.navigation?.audiences||[]){const ids=[...new Set([...(a.pages||[]),...groups.filter(g=>a.groups?.includes(g.id)).flatMap(g=>g.pages.flatMap(p=>[p.id,...p.children.map(c=>c.id)]))])].filter(x=>{const loc=locatePage(groups,x);return loc&&matches(a.label,loc.current.title,loc.group.title);});if(!ids.length)continue;ids.forEach(x=>found.add(x));results.append(el('section',{className:'wayfinding-category'},el('h3',{text:a.label}),recordList(ids)));}status.textContent=search.value.trim()?`${found.size} különböző oldal a célcsoportokban.`:'Válassz a látogatás célja szerint.';if(!found.size)results.append(el('p',{text:'Nincs megfelelő célcsoport vagy oldal.'}));return;}
  if(mode==='favorite'){const data=libraryRecords(config);const ids=data.favorites.filter(x=>matches(locatePage(groups,x).current.title, data.personal.folders[x]||''));status.textContent=`${ids.length} kedvenc oldal`;for(const folder of new Set(ids.map(x=>data.personal.folders[x]||'Mappa nélkül')))results.append(el('section',{className:'wayfinding-category'},el('h3',{text:folder}),recordList(ids.filter(x=>(data.personal.folders[x]||'Mappa nélkül')===folder))));if(!ids.length)results.append(el('p',{text:'Nincs megfelelő kedvenc oldal.'}));results.append(btn('Kedvencek és profilok kezelése',showLibrary));return;}
  if(mode==='history'){status.textContent='Bejárt útvonal és tartós előzmények.';const entries=state.entries.filter(x=>routeHref(config,x.route)&&matches(titleOf(x.route)));const stored=libraryRecords(config);const persistent=stored.history.filter(x=>matches(locatePage(groups,x).current.title,locatePage(groups,x).group.title));const local=el('section',{className:'wayfinding-category'},el('h3',{text:'Helyben tárolt előzmények'}));for(const group of groups){const ids=persistent.filter(x=>locatePage(groups,x).group.id===group.id);if(ids.length)local.append(el('h4',{text:group.title}),recordList(ids));}if(!persistent.length)local.append(el('p',{text:'Nincs megfelelő mentett előzmény.'}));local.append(btn('Előzmények kezelése',showLibrary));results.append(el('section',{className:'wayfinding-category'},el('h3',{text:'Munkamenet'}),el('ol',{},...entries.map(x=>el('li',{},historyItem(x))))),local);return;}
  if(mode==='help'){status.textContent=here?'Itt jársz: '+here.group.title+' › '+here.current.title:'Itt jársz: Kezdőlap';results.append(home());if(here)results.append(recordList([...new Set([...(recommendationTopics(config,id)||[]),...here.page.children.map(x=>x.id)].filter(x=>x!==id))]));results.append(btn('Bejárt útvonal',()=>switchMode('history')),btn('Teljes oldaltérkép',()=>switchMode('map')),btn('Navigációs nézetek alaphelyzetbe',()=>{ui.view='tree';ui.closed.clear();filteredClosed.clear();ui.sideOpen.clear();ui.positions.clear();ui.filters.clear();saveView(ui);const side=main.querySelector('.wayfinding-side');if(side)side.open=false;search.value='';filter.value='';switchMode('map');ui.filters.clear();search.value='';filter.value='';draw();modes.querySelector('[data-mode=map]')?.focus();}));return;}
  results.dataset.view=ui.view;if(ui.view==='diagram')results.append(el('div',{className:'wayfinding-diagram-root'},home(),el('span',{text:'A honlap témakörei',attributes:{'aria-hidden':'true'}})));
  for(const g of groups){
   if(filter.value&&filter.value!==g.id)continue;
   const list=el('ul',{className:'wayfinding-list'});
   for(const p of g.pages){
    const parentMatches=matches(g.title,p.title),children=p.children.filter(c=>parentMatches||matches(g.title,p.title,c.title));
    if(!parentMatches&&!children.length)continue;
    const li=el('li',{},link(p.title,href(p.id),id===p.id));count++;
    if(children.length){li.append(el('ul',{className:'wayfinding-local'},...children.map(c=>el('li',{},link(c.title,href(c.id),id===c.id)))));count+=children.length;}
    list.append(li);
   }
   if(list.children.length){const expanded=!collapsed().has(g.id);const heading=el('summary',{className:'accordion-header wayfinding-accordion-heading',text:g.title,attributes:{'data-nav-group':g.id}});const disclosure=el('details',{className:'wayfinding-category accordion-item',attributes:{id:'wayfinding-map-group-'+g.id,'data-csanadi-component':'publicAccordion'}},heading,el('div',{className:'accordion-body'},ui.view==='categories'?el('p',{text:g.pages.length+' menüoldal'}):null,list));disclosure.open=expanded;disclosure.addEventListener('toggle',()=>{if(destroyed||!results.contains(disclosure))return;const set=collapsed();if(disclosure.open)set.delete(g.id);else set.add(g.id);if(!filtered())saveView(ui);});results.append(disclosure);const anchor=el('a',{className:'nav-link',text:g.title,attributes:{href:'#'+disclosure.id}});anchor.addEventListener('click',e=>{e.preventDefault();if(destroyed||!results.contains(disclosure))return;disclosure.open=true;disclosure.scrollIntoView({block:'start'});heading.focus({preventScroll:true});});spyNav.append(anchor);}
  }
  spyNav.hidden=spyNav.children.length<2;invokeComponent(dialog,'refresh');
  status.textContent=count?`${count} elérhető oldal${here?' · Jelenlegi oldal: '+here.current.title:''}`:'Nincs találat. Próbálj más keresőkifejezést vagy válaszd a Minden témakör lehetőséget.';
 }
 const reset=btn('Szűrők törlése',()=>{search.value='';filter.value='';draw();search.focus();});
 search.addEventListener('input',()=>{if(search.value.trim())filter.value='';draw();});filter.addEventListener('change',draw);
 tools.append(el('div',{className:'wayfinding-modes'},btn('Minden ág megnyitása',()=>{collapsed().clear();saveView(ui);draw();}),btn('Minden ág összecsukása',()=>{const set=collapsed();groups.forEach(g=>set.add(g.id));saveView(ui);draw();})),viewControls);
 dialog.append(el('div',{className:'wayfinding-dialog-head'},el('h2',{text:'Navigációs központ',attributes:{id:'wayfinding-title'}}),close),modes,quickNav,tools,el('p',{className:'wayfinding-map-intro',text:'Válassz témakört, vagy keress az oldalcímek között. A jelenlegi oldal külön jelölést kap.'}),el('div',{className:'wayfinding-filter'},el('label',{},el('span',{text:'Oldal keresése'}),search),el('label',{},el('span',{text:'Témakör'}),filter),reset),status,spyNav,results);
 function open(origin,group='',target='map'){if(destroyed||dialog.open)return;opener=origin;if(here)ui.closed.delete(here.group.id);switchMode(target);if(group){search.value='';filter.value=group;}else if(ui.filters.has(target)){const saved=ui.filters.get(target);search.value=saved.query;filter.value=saved.group;}draw();dialog.showModal();invokeComponent(dialog,'refresh');close.focus();}
 dialog.addEventListener('close',()=>{rememberFilter();saveView(ui);if(!destroyed&&opener?.isConnected)opener.focus({preventScroll:true});opener=null;});
 const handheld=document.documentElement.dataset.renderer!=='desktop';
 // The help icon retains contextual navigation; restore the original crest and home shortcut stack.
 let homeShortcut=null,crestWrap=null;
 if(route!=='home'){
  const crestToggle=header.querySelector('.shell-crest-toggle');
  if(crestToggle){crestWrap=el('div',{className:'header-crest-stack'});crestToggle.before(crestWrap);crestWrap.append(crestToggle);homeShortcut=link(config.menu.homeGlyph||'⌂',config.routes.home);homeShortcut.className='header-home-shortcut';homeShortcut.setAttribute('aria-label',config.menu.homeLabel||'Kezdőlap');homeShortcut.title=config.menu.homeLabel||'Kezdőlap';const house=document.createElementNS('http://www.w3.org/2000/svg','svg');house.setAttribute('viewBox','0 0 24 24');house.setAttribute('aria-hidden','true');house.setAttribute('focusable','false');const outline=document.createElementNS(house.namespaceURI,'path');outline.setAttribute('d','M3 11 12 3l9 8 M5.5 9.5V21h4.2v-6h4.6v6h4.2V9.5');outline.setAttribute('fill','none');outline.setAttribute('stroke','currentColor');outline.setAttribute('stroke-width','1.65');outline.setAttribute('stroke-linecap','round');outline.setAttribute('stroke-linejoin','round');house.append(outline);homeShortcut.replaceChildren(house);crestWrap.append(homeShortcut);}
 }
 root.append(dialog);
 const openFromHelp=()=>open(header.querySelector('.desktop-help-toggle,.mobile-help-toggle'));document.addEventListener('csanadi:open-wayfinding',openFromHelp);
 let crumbs=null,end=null,notice=null,sectionWarning=null,tocCleanup=()=>{},layout=null,content=null,sectionPanel=null,topicPanel=null,siblingPanel=null,currentHelpContext=null;
 const positions=readingPositions.get(config)||new Map();readingPositions.set(config,positions);let lastY=window.scrollY,readingTouched=false;const markReading=()=>{readingTouched=true;};const keyReading=e=>{if(['PageUp','PageDown','Home','End','ArrowUp','ArrowDown',' '].includes(e.key)&&!e.target?.closest('input,textarea,select,button,[contenteditable]'))markReading();};const onPosition=()=>{lastY=window.scrollY;};window.addEventListener('scroll',onPosition,{passive:true});window.addEventListener('wheel',markReading,{passive:true});window.addEventListener('touchmove',markReading,{passive:true});window.addEventListener('keydown',keyReading);const persistPosition=()=>{if(!here)return;if(lastY>0){ui.positions.set(id,Math.round(lastY));saveView(ui);}else if(readingTouched&&ui.positions.delete(id))saveView(ui);};window.addEventListener('pagehide',persistPosition);
 if(returning&&positions.has(entry)&&!location.hash.includes('/szakasz/'))requestAnimationFrame(()=>{if(root.isConnected)window.scrollTo({top:positions.get(entry),behavior:'instant'});});
 if(here){
  // Keep the hierarchy and reading controls in the help, not in the page header.
  topicPanel=()=>{const list=el('ul',{className:'wayfinding-list'});for(const p of here.group.pages){list.append(el('li',{},link(p.title,href(p.id),p.id===id)));for(const c of p.children)list.append(el('li',{className:'context-map-child'},link(c.title,href(c.id),c.id===id)));}return list;};
  const sameLevel=here.page.id!==id?here.page.children:here.group.pages;
  siblingPanel=()=>{const ids=sameLevel.map(p=>p.id).filter(x=>x!==id);return ids.length?recordList(ids):el('p',{text:'Nincs másik oldal ezen a szinten. A teljes témakör az oldaltérképen érhető el.'});};
  const headings=[...main.querySelectorAll('h2,h3,[data-mobile-group-section]')].filter(x=>(x.hasAttribute('data-mobile-group-section')||!x.closest('.wayfinding-side,.wayfinding-trail,.page-library,dialog,[hidden]'))&&x.textContent.trim()).slice(0,40);
  if(headings.length>0){const toc=el('section',{className:'context-help-sections',attributes:{'aria-label':'Ezen az oldalon'}});sectionPanel=toc;const list=el('ol');const jumps=[];const used=new Set(),legacyUsed=new Set(),stableKeys=new Set(headings.map(h=>h.dataset.sectionKey).filter(Boolean));for(const [i,h] of headings.entries()){const base=normalizeNav(h.textContent).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,65)||'resz';let oldId=base,suffix=1;while(legacyUsed.has(oldId))oldId=base+'-'+(++suffix);legacyUsed.add(oldId);h.dataset.navLegacy=oldId;let sectionId=h.dataset.sectionKey||oldId;suffix=1;while(used.has(sectionId)||(!h.dataset.sectionKey&&stableKeys.has(sectionId)))sectionId=oldId+'-'+(++suffix);used.add(sectionId);h.dataset.navSection=sectionId;const jump=el('a',{text:h.textContent.trim(),attributes:{href:href(id)+'/szakasz/'+sectionId,'data-section-number':i+1}});jump.addEventListener('click',e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||location.hash!==jump.getAttribute('href'))return;e.preventDefault();e.stopPropagation();currentHelpContext?.close();requestAnimationFrame(()=>activate(i,true));});jumps.push(jump);list.append(el('li',{},jump));}const sectionControls=el('div',{className:'wayfinding-section-controls'});const sectionStatus=el('span',{attributes:{'aria-live':'off'}});const prevSection=btn('Előző szakasz',()=>{}),nextSection=btn('Következő szakasz',()=>{});let activeSection=0;
   prevSection.addEventListener('click',()=>{if(activeSection>0)jumps[activeSection-1].click();});nextSection.addEventListener('click',()=>{if(activeSection+1<jumps.length)jumps[activeSection+1].click();});
   sectionControls.append(prevSection,sectionStatus,nextSection);toc.append(sectionControls,list);
   const activate=(i,focus=false)=>{activeSection=i;prevSection.disabled=i===0;nextSection.disabled=i===jumps.length-1;sectionStatus.textContent=`Aktuális szakasz: ${i+1} / ${jumps.length}`;jumps.forEach((j,k)=>{if(i===k)j.setAttribute('aria-current','location');else j.removeAttribute('aria-current');});if(focus){const heading=headings[i];const h=(heading?.classList.contains('visually-hidden')||heading?.hasAttribute('data-mobile-group-section'))?heading.parentElement?.querySelector('.content-tile')||heading:heading;if(!h)return;for(let p=h.parentElement;p&&p!==main;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;h.setAttribute('tabindex','-1');const offset=header.getBoundingClientRect().bottom+12;window.scrollBy({top:h.getBoundingClientRect().top-offset,behavior:'instant'});h.focus({preventScroll:true});heading.openNavigationSection?.();}};
   const selected=/\/szakasz\/([a-z0-9-]+)$/.exec(location.hash)?.[1];let index=headings.findIndex(h=>h.dataset.navSection===selected);if(index<0){const legacy=headings.map((h,i)=>({h,i})).filter(({h})=>h.dataset.navLegacy===selected||h.dataset.sectionAlias===selected);if(legacy.length===1)index=legacy[0].i;}let explicit=index>=0?index:null;if(index>=0){requestAnimationFrame(()=>{if(!destroyed&&root.isConnected)activate(index,true);});}else if(selected){sectionWarning=el('p',{className:'wayfinding-section-warning',text:'Ez a szakasz már nem található. A súgó Ezen az oldalon nézetében választhatsz az elérhető szakaszok közül.',attributes:{role:'status'}});main.prepend(sectionWarning);}

   const update=()=>{if(destroyed)return;if(explicit!==null){activate(explicit);return;}let active=0;const top=header.getBoundingClientRect().bottom+28;for(const [i,h] of headings.entries())if(h.getClientRects().length&&h.getBoundingClientRect().top<=top)active=i;activate(active);};let raf=0;const onScroll=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;update();});};const releaseSelection=()=>{explicit=null;};const keyboardRelease=e=>{if(['PageUp','PageDown','Home','End','ArrowUp','ArrowDown',' '].includes(e.key)&&!e.target?.closest('input,textarea,select,button,[contenteditable]'))releaseSelection();};window.addEventListener('wheel',releaseSelection,{passive:true});window.addEventListener('touchmove',releaseSelection,{passive:true});window.addEventListener('keydown',keyboardRelease);window.addEventListener('scroll',onScroll,{passive:true});tocCleanup=()=>{window.removeEventListener('scroll',onScroll);window.removeEventListener('wheel',releaseSelection);window.removeEventListener('touchmove',releaseSelection);window.removeEventListener('keydown',keyboardRelease);cancelAnimationFrame(raf);};update();
  }

  if(!headings.length&&/\/szakasz\/[a-z0-9-]+$/.test(location.hash)){sectionWarning=el('p',{className:'wayfinding-section-warning',text:'A szakaszhivatkozás nem érhető el ezen az oldalon. Az oldal teljes tartalmát mutatjuk.',attributes:{role:'status'}});main.prepend(sectionWarning);}
  const siblings=here.page.id!==id?here.page.children:here.group.pages,position=siblings.indexOf(here.current),left=siblings[position-1],right=siblings[position+1];
  const assist=btn('Merre tovább?',()=>open(assist,'','help'));
  const more=btn('A témakör összes oldala',()=>open(more,here.group.id),{'aria-haspopup':'dialog'});
  end=el('nav',{className:'wayfinding-end',attributes:{'aria-label':'További navigáció a témakörben'}},el('strong',{text:'Merre tovább?'}),el('div',{},left?link(left.title,href(left.id)):null,more,assist,right?link(right.title,href(right.id)):null,home()));const related=(recommendationTopics(config,id)||[]).filter(x=>allowed.has(x)&&x!==id);if(related.length){const cards=el('details',{className:'wayfinding-related'},el('summary',{text:'Kapcsolódó oldalak – '+related.length}));for(const target of related){const preview=recommendationPreview(config,target);cards.append(el('div',{className:'wayfinding-related-item'},link(locatePage(groups,target).current.title,href(target)),preview?.intro?el('p',{text:String(preview.intro).slice(0,240)}):null));}end.append(cards);}
  const recordPanel=el('details',{className:'wayfinding-related wayfinding-records'},el('summary',{text:'Kapcsolódó hírek, események és dokumentumok'}));const recordBody=el('div');recordPanel.append(recordBody);let loading=false;
  const showRecords=()=>{const data=relatedRecords(config,here.group.id);recordBody.replaceChildren(el('p',{text:'Témakör szerinti találatok. A dátum és a közzétételi állapot az eredeti adatokat tükrözi.'}));for(const [kind,title] of [['news','Hírek'],['events','Naptári események (ellenőrizendő időpontok)'],['documents','Dokumentumok']]){if(!data[kind].length)continue;recordBody.append(el('h3',{text:title}),el('ul',{className:'wayfinding-list'},...data[kind].map(x=>el('li',{},link(x.title,x.href),el('small',{text:x.date||x.status}))))); }if(!config.documentCenter)recordBody.append(btn(loading?'Dokumentumok betöltése…':'Kapcsolódó dokumentumok keresése',async()=>{if(loading)return;loading=true;showRecords();try{await ensureDocuments(config);}catch{if(recordBody.isConnected)recordBody.append(el('p',{text:'A dokumentumkatalógus átmenetileg nem elérhető.',attributes:{role:'status'}}));}finally{loading=false;if(recordBody.isConnected&&config.documentCenter)showRecords();else if(recordBody.isConnected){showRecords();recordBody.append(el('p',{text:'A dokumentumkatalógus nem elérhető. Próbáld újra.',attributes:{role:'status'}}));}}},{disabled:loading?'disabled':undefined}));};
  recordPanel.addEventListener('toggle',()=>{if(recordPanel.open)showRecords();});end.append(recordPanel);main.append(end);
  if(!handheld){layout=el('div',{className:'wayfinding-layout'});content=el('div',{className:'wayfinding-content'});for(const node of [...main.children])if(node!==crumbs)content.append(node);layout.append(content);main.append(layout);}
 }else if(route==='home'&&/^#\/oldal\//.test(location.hash)){
  const recover=btn('Megkeresem az oldalt',()=>open(recover),{'aria-haspopup':'dialog'});
  notice=el('aside',{className:'wayfinding-trail wayfinding-missing',attributes:{role:'status'}},el('strong',{text:'Ez az oldal nem található.'}),el('p',{text:'A kezdőlapot jelenítjük meg. Az oldaltérkép segítségével megkeresheted a kívánt tartalmat.'}),recover,prev?link('Vissza: '+prev.current.title,href(prev.current.id)):null,btn('Keresés a tartalomban',showSearch));const missingId=/^#\/oldal\/([a-z0-9-]{1,120})(?:\/|$)/.exec(location.hash)?.[1];const hints=missingId?recoverPageMatches(groups,missingId,config.home.search.synonyms):[];if(hints.length){notice.append(el('strong',{text:'Lehetséges találatok'}),recordList(hints));}header.append(notice);
 }
 function mapPanel(){
  const panel=el('div',{className:'context-map'},el('p',{text:'A honlap teljes oldaltérképe. Nyisd ki a témakört, vagy keress az oldalcímek között.'}));
  panel.append(el('div',{className:'context-map-home'},home()));
  for(const g of groups){const box=el('details',{className:'context-map-group',attributes:{open:g===here?.group?'open':undefined}},el('summary',{text:g.title}));const list=el('ul',{className:'wayfinding-list'});for(const p of g.pages){list.append(el('li',{},link(p.title,href(p.id),p.id===id)));for(const c of p.children)list.append(el('li',{className:'context-map-child'},link(c.title,href(c.id),c.id===id)));}box.append(list);panel.append(box);}
  return panel;
 }
 function locationPanel(context){
  const panel=el('section',{className:'context-location',attributes:{'aria-label':'Jelenlegi hely és továbblépés'}});
  panel.append(el('div',{className:'context-location-current'},el('small',{text:'Jelenlegi oldal'}),el('h3',{text:here?.current.title||'Kezdőlap'})));
  const path=[home()];if(here){path.push(btn(here.group.title,()=>context.select('topic')));if(here.page.id!==id)path.push(link(here.page.title,href(here.page.id)));path.push(el('span',{text:here.current.title,attributes:{'aria-current':'page'}}));}
  panel.append(el('nav',{className:'context-location-path',attributes:{'aria-label':'Jelenlegi útvonal'}},el('ol',{className:'breadcrumb'},...path.map(item=>el('li',{className:'breadcrumb-item'},item)))));
  const actions=el('div',{className:'context-location-actions'});if(here){actions.append(here.page.id!==id?link('Szülőoldal: '+here.page.title,href(here.page.id)):btn('Szülőtémakör: '+here.group.title,()=>context.select('topic')));if(sectionPanel)actions.append(btn('Ugrás az oldal szakaszaihoz',()=>context.select('sections')));}
  actions.append(btn('Teljes oldaltérkép',()=>context.select('map')));panel.append(actions);
  if(here){const resumeY=ui.positions.get(id);if(!returning&&resumeY>=160&&!location.hash.includes('/szakasz/')){const group=el('div',{className:'context-location-actions'});group.append(btn('Olvasás folytatása',()=>{context.close();requestAnimationFrame(()=>window.scrollTo({top:resumeY,behavior:'instant'}));}),btn('Olvasási hely törlése',()=>{ui.positions.delete(id);readingTouched=false;lastY=0;saveView(ui);group.remove();}));panel.append(group);}panel.append(el('h3',{text:here.page.id!==id?'További oldalak ezen a szinten':'További oldalak a témakörben'}),siblingPanel());}
  return panel;
 }
 const provideContext=e=>{if(!e.detail)return;const context=e.detail;currentHelpContext=context;context.views=[{id:'location',label:'Itt jársz',render:()=>locationPanel(context)},...(sectionPanel?[{id:'sections',label:'Szakaszok',filter:true,render:()=>sectionPanel}]:[]),...(here?[{id:'topic',label:'Témakör',filter:true,render:()=>el('section',{className:'context-topic'},el('h3',{text:'Szülőtémakör: '+here.group.title}),topicPanel())}]:[]),{id:'map',label:'Oldaltérkép',filter:true,render:mapPanel}];};
 document.addEventListener('csanadi:help-context',provideContext);
 const articleSpyCleanup=here?mountArticleScrollspy(main,{handheld}):()=>{};
 return ()=>{articleSpyCleanup();document.removeEventListener('csanadi:help-context',provideContext);document.removeEventListener('csanadi:open-wayfinding',openFromHelp);persistPosition();window.removeEventListener('pagehide',persistPosition);if(entry!==null){positions.set(entry,lastY);if(positions.size>100)positions.delete(positions.keys().next().value);}window.removeEventListener('scroll',onPosition);window.removeEventListener('wheel',markReading);window.removeEventListener('touchmove',markReading);window.removeEventListener('keydown',keyReading);tocCleanup();destroyed=true;if(dialog.open)dialog.close();homeShortcut?.remove();if(crestWrap?.isConnected){const crest=crestWrap.querySelector('.shell-crest-toggle');if(crest)crestWrap.before(crest);crestWrap.remove();}sectionWarning?.remove();dialog.remove();crumbs?.remove();end?.remove();notice?.remove();main.querySelector('.wayfinding-side')?.remove();main.querySelector('.wayfinding-toc')?.remove();};
}
