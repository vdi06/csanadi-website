import {attachWindowTools} from "./components/window-tools30.js?v=5.9.143";
import { element as el } from './dom.js?v=5.9.143';
const norm = x => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('hu-HU');
const btn = (text,cl='content-action')=>el('button',{text,className:cl,attributes:{type:'button'}});
import { validateRecommendations, recommendPages, recommendationPreview, recommendationRoutes } from './recommendations.js?v=5.9.143';
const expansionRecord=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const expansionText=v=>typeof v==='string'&&v.trim().length>0;
const expansionId=v=>typeof v==='string'&&/^[a-z0-9-]+$/.test(v);
const known=(records,id)=>expansionId(id)&&Object.hasOwn(records,id);
export function validateExpansion(config){
 const e=config.contentExpansion;if(!e||e.schema!=='1.0'||!['sources','collections','pageManifest'].every(k=>expansionRecord(e[k])))throw new Error('Hiányzó tartalombővítési adatok.');
 const ids=new Set(config.menu.items.flatMap(g=>g.children.map(p=>p.id)));
 const used=new Set();
 const routes=new Set(recommendationRoutes(config));
 validateRecommendations(config);
 if(e.pageCount!==ids.size||Object.keys(e.pageManifest).length!==ids.size)throw new Error('Hibás oldaljegyzék.');
 for(const id of ids){
  const p=config.pagePreview.catalog?.[id]||config.pagePreview.pages[id],m=p?.contentMeta;
  if(!Object.hasOwn(e.pageManifest,id)||e.pageManifest[id]!==`pages/${id}.json`||!m||!Array.isArray(m.sources)||!m.sources.length||m.sources.some(s=>!known(e.sources,s))||!Array.isArray(m.related)||m.related.some(r=>!routes.has(r))||p.collectionId!=null&&!known(e.collections,p.collectionId))throw new Error('Hibás tartalomkapcsolat: '+id);
 }
 for(const [key,coll] of Object.entries(e.collections)){
  if(!expansionId(key)||!expansionRecord(coll)||!['articles','quiz','stats'].includes(coll.kind)||!expansionText(coll.title)||!Array.isArray(coll.items)||!coll.items.length)throw new Error('Hibás gyűjtemény: '+key);
  for(const item of coll.items){
   if(!expansionRecord(item)||!expansionId(item.id)||used.has(item.id)||!['title','summary','category'].every(k=>expansionText(item[k]))||!known(e.sources,item.source)||!ids.has(item.relatedPage))throw new Error('Hibás gyűjteményi elem: '+item?.id);
   if(coll.kind==='quiz'&&(!Array.isArray(item.options)||item.options.length!==3||!item.options.every(expansionText)||new Set(item.options).size!==3||!Number.isInteger(item.correct)||item.correct<0||item.correct>=3||!expansionText(item.explanation)))throw new Error('Hibás tudáspróba: '+item.id);
   if(coll.kind==='stats'&&(!Number.isFinite(item.minutes)||item.minutes<0||!Number.isSafeInteger(item.sessions)||item.sessions<0||item.source!=='demo'))throw new Error('Hibás mintaadatsor: '+item.id);
   used.add(item.id);
  }
 }
 return e;
}
let current=null, counter=0;
export function closeContentDialog(){ current?.finish(false); }
/** One native modal; history entry uses same URL so closing does not re-render the SPA. */
export function openContentDialog({title,views,trigger,restore,large=false,initialFocus=null,initialIndex=0,windowControls=true}){
 if(current||document.querySelector('dialog[open]')||!Array.isArray(views)||!views.length||views.some(view=>typeof view!=='function'))return false;
 views=views.slice();
 const id=`content-dialog-${++counter}`, historyId=id;
 const home=trigger?.closest('.mobile-home,.desktop-home')||document.querySelector('.mobile-home,.desktop-home');
 const dialog=el('dialog',{className:`content-dialog${large?' content-dialog-large':''}`,attributes:{'aria-labelledby':id,'aria-modal':'true','data-theme':home?.dataset.theme||'dark'}});
 if(home)for(const k of ['background','surface','text','muted','accent'])dialog.style.setProperty('--'+k,getComputedStyle(home).getPropertyValue('--'+k));
 const heading=el('h2',{text:title,attributes:{id,tabindex:'-1'}}),close=btn('Bezárás ×','content-dialog-close');
 const body=el('div',{className:'content-dialog-body'}),prev=btn('Előző'),next=btn('Következő'),status=el('span',{attributes:{role:'status','aria-live':'polite'}});
 let ix=Number.isInteger(initialIndex)?Math.max(0,Math.min(initialIndex,views.length-1)):0,finished=false;
 function display(){body.replaceChildren(views[ix]());prev.disabled=ix===0;next.disabled=ix===views.length-1;status.textContent=`${ix+1} / ${views.length}`;body.scrollTop=0;}
 const nav=el('nav',{className:'content-dialog-nav',attributes:{'aria-label':'Részletek lapozása'}},prev,status,next);nav.hidden=views.length===1;
 const header=el('header',{className:'content-dialog-head'},heading,close);dialog.append(header,body,nav);const windowTools=windowControls?attachWindowTools(dialog,header,{kind:'content',resizable:true}):{apply(){},destroy(){}};
 const old=document.body.style.overflow, oldScroll=window.scrollY;document.body.append(dialog);document.body.style.overflow='hidden';
 const priorState=history.state;let hasHistory=false;
 function finish(pop){if(finished)return;finished=true;current=null;windowTools.destroy();window.removeEventListener('popstate',onPop);window.removeEventListener('hashchange',onHash);document.body.style.overflow=old;try{dialog.close();}catch{}dialog.remove();try{restore?.();}catch(error){console.error('Tartalom visszaállítása sikertelen.',error);}if(trigger?.isConnected){trigger.focus({preventScroll:true});window.scrollTo({top:oldScroll,behavior:'instant'});}if(!pop&&hasHistory&&history.state?.contentDialog===historyId){history.replaceState(priorState,'',location.href);}}
 function onPop(){finish(true);}
 function onHash(){finish(true);}
 function dismiss(){if(finished)return;if(hasHistory&&history.state?.contentDialog===historyId){finish(true);history.back();}else finish(true);}
 current={finish};try{display();dialog.showModal();windowTools.apply();}catch(e){finish(false);return false;}
 try{history.pushState({...priorState,contentDialog:historyId},'',location.href);hasHistory=true;}catch{}
 window.addEventListener('popstate',onPop);window.addEventListener('hashchange',onHash);
 dialog.addEventListener('keydown',event=>{if(finished)return;if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dismiss();return;}if(event.key!=='Tab')return;const focusables=[...dialog.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])')].filter(n=>n.tabIndex>=0 && !n.closest('[hidden],[inert]') && n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden');if(!focusables.length){event.preventDefault();heading.focus();return;}const first=focusables[0],last=focusables.at(-1),active=document.activeElement;if(!dialog.contains(active)||event.shiftKey&&(active===first||!focusables.includes(active))||!event.shiftKey&&(active===last||!focusables.includes(active))){event.preventDefault();(event.shiftKey?last:first).focus({preventScroll:true});}});
 close.addEventListener('click',dismiss);dialog.addEventListener('close',()=>{if(!finished&&!dialog.open)dismiss();});dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();}});
 dialog.addEventListener('click',e=>{const a=e.target.closest('a[href]');const href=a?.getAttribute('href');if(finished){if(href)e.preventDefault();return;}if(href?.startsWith('#/')&&(e.button===undefined||e.button===0)&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();const destination=new URL(location.href);destination.hash=href;finish(false);if(hasHistory)location.replace(destination.href);else location.hash=href;}});
 function navigate(step){if(finished)return;const target=ix+step;if(target<0||target>=views.length)return;const previous=ix;ix=target;try{display();}catch{ix=previous;return;}heading.focus({preventScroll:true});}prev.addEventListener('click',()=>navigate(-1));next.addEventListener('click',()=>navigate(1));(initialFocus ? dialog.querySelector(initialFocus) || close : close).focus({preventScroll:true});return true;
}
/** Existing closed content panels keep their real DOM; no cloned handlers or lost state. */
export function installMobilePanelDialogs(root){
 const selectors=['.mobile-feature-program','.mobile-feature-event','.mobile-admission-event','.mobile-admission-process','.mobile-admission-sources','.school-news-story-details','.mobile-timetable-bells','.mobile-info-bell-details','.home-news-more'];
 const handler=e=>{const summary=e.target.closest('summary');const details=summary?.parentElement;if(!details||!selectors.some(s=>details.matches(s)))return;
  const title=details.closest('.school-news-story')?.querySelector('h2')?.textContent||summary.textContent.trim();
  const nodes=[...details.children].filter(n=>n!==summary);if(!nodes.length)return;
  e.preventDefault();details.open=false;const wrap=el('div',{className:'content-transferred'});nodes.forEach(n=>wrap.append(n));
  if(!openContentDialog({title,trigger:summary,views:[()=>wrap],restore:()=>details.append(...nodes)}))details.append(...nodes);
 };
 root.addEventListener('click',handler);return()=>{root.removeEventListener('click',handler);closeContentDialog();};
}
function itemView(config,item,kind){
 const body=el('div',{className:'content-item-detail'},el('p',{className:'content-kicker',text:item.source==='demo'?'MINTA · nem intézményi eredmény':'Saját készítésű tudásanyag'}));
 if(kind==='quiz'){
  const feedback=el('p',{className:'content-feedback',attributes:{role:'status','aria-live':'polite'}});const opts=el('div',{className:'content-quiz-options'});
  item.options.forEach((v,i)=>{const b=btn(v);b.addEventListener('click',()=>{feedback.textContent=(i===item.correct?'Helyes! ':'Nem ez a helyes válasz. ')+item.explanation;[...opts.children].forEach((n,j)=>{n.disabled=true;n.dataset.result=j===item.correct?'correct':j===i?'wrong':'';});});opts.append(b);});body.append(opts,feedback);
 }else if(kind==='stats')body.append(el('div',{className:'content-metrics'},el('div',{},el('strong',{text:item.minutes+' perc'}),el('span',{text:'Gyakorlási idő'})),el('div',{},el('strong',{text:item.sessions}),el('span',{text:'Alkalom'}))),el('p',{text:'Szemléltető, fiktív adat; nem használható valódi sportolói teljesítmény értékelésére.'}));
 else body.append(el('p',{text:item.summary}));
 return body;
}
export function collectionView(config,collectionId,platform,onEdit=null){
 const data=config.contentExpansion?.collections?.[collectionId];if(!data)return null;
 const section=el('section',{className:`content-collection content-collection-${platform}`,attributes:{'aria-label':data.title}});
 const query=el('input',{attributes:{type:'search','aria-label':'Keresés a gyűjteményben',placeholder:'Keresés…',autocomplete:'off'}}),category=el('select',{attributes:{'aria-label':'Kategória szűrése'}}),sort=el('select',{attributes:{'aria-label':'Rendezés'}});
 const options=['Összes',...new Set(data.items.map(i=>i.category))];options.forEach((v,i)=>category.append(el('option',{text:v,attributes:{value:i===0?'all':v}})));
 [['relevance','Relevancia / eredeti sorrend'],['title','Cím szerint A–Z'],['reverse','Cím szerint Z–A']].forEach(([v,t])=>sort.append(el('option',{text:t,attributes:{value:v}})));
 const count=el('p',{className:'content-count',attributes:{role:'status','aria-live':'polite'}}),grid=el('div',{className:'content-grid'}),more=btn('További elemek'),step=platform==='mobile'?8:12;
 let limit=step;
 const index=data.items.map(item=>({item,search:norm(item.title+' '+item.category+' '+item.summary),title:norm(item.title)})),collator=new Intl.Collator('hu');
 function render(){
  const words=norm(query.value).split(/\s+/).filter(Boolean);let matches=index.filter(({item,search})=>(category.value==='all'||item.category===category.value)&&words.every(w=>search.includes(w)));
  if(sort.value!=='relevance')matches.sort((a,b)=>(sort.value==='reverse'?-1:1)*collator.compare(a.item.title,b.item.title));else if(words.length)matches.sort((a,b)=>words.filter(w=>b.title.includes(w)).length-words.filter(w=>a.title.includes(w)).length);
  matches=matches.map(x=>x.item);
  count.textContent=`${matches.length} találat · ${Math.min(matches.length,limit)} megjelenítve`;
  const focusedId=document.activeElement?.dataset?.itemId;
  const cards=matches.slice(0,limit).map(item=>{const b=el('button',{className:'content-tile',attributes:{type:'button','data-item-id':item.id,'aria-haspopup':'dialog'}},el('span',{className:'content-kicker',text:item.category}),el('strong',{text:item.title}),el('span',{className:'content-tile-summary',text:data.kind==='quiz'?'Tudáspróba':item.summary}),el('span',{className:'content-tile-arrow',text:'Megnyitás'}));b.addEventListener('click',()=>{if(section.isConnected&&grid.contains(b))openContentDialog({title:item.title,trigger:b,views:[()=>itemView(config,item,data.kind)]});});if(typeof onEdit==='function'&&item.source==='generated'&&['articles','quiz'].includes(data.kind)){const edit=btn('Elem szerkesztése');edit.dataset.collectionEdit=item.id;edit.addEventListener('click',()=>{if(section.isConnected&&grid.contains(edit))onEdit(item.id);});return el('div',{className:'content-collection-editable'},b,edit);}return b;});
  grid.replaceChildren(...cards);if(!matches.length)grid.append(el('p',{className:'content-empty',text:'Nincs találat. Próbálj másik kifejezést vagy kategóriát.'}));more.hidden=matches.length<=limit;
  if(focusedId)grid.querySelector(`[data-item-id="${focusedId}"]`)?.focus({preventScroll:true});
 }
 [query,category,sort].forEach(input=>input.addEventListener(input===query?'input':'change',()=>{limit=step;render();}));more.addEventListener('click',()=>{if(!section.isConnected||more.hidden)return;limit+=step;render();});
 section.append(el('header',{className:'content-collection-head'},el('p',{className:'content-kicker',text:data.kind==='stats'?'DEMONSTRÁCIÓS ADATOK':'TUDÁSTÁR · SAJÁT KÉSZÍTÉSŰ ANYAGOK'}),el('h2',{text:data.title}),el('p',{text:`${data.items.length} különböző elem · keresés, kategória és rendezés`})),el('div',{className:'content-filters'},query,category,sort),count);
 if(data.kind==='stats'){
  const graph=el('div',{className:'content-chart',attributes:{role:'img','aria-label':'Az első 10 fiktív hét gyakorlási ideje, percben'}});
  for(const i of data.items.slice(0,10))graph.append(el('div',{className:'content-bar-row'},el('span',{text:i.title.split('–')[0]}),el('span',{className:'content-bar',attributes:{style:`--bar:${i.minutes/270*100}%`}}),el('strong',{text:String(i.minutes)})));
  section.append(el('h3',{text:'Első tíz mintahét · perc'}),graph);
 }
 section.append(grid,more);render();return section;
}
export function relatedView(config,id){
 const groups=recommendPages(config,id),labels=config.contentExpansion.recommendations.labels;
 if(!groups.topic.length)return null;
 const nav=el('nav',{className:'content-related',attributes:{'aria-label':labels.title}},el('h2',{text:labels.title}));
 for(const kind of ['topic','priority']){
  const grid=el('div',{className:'content-recommendations',attributes:{'data-recommendation-group':kind}});
  nav.append(el('h3',{className:'recommendation-group-title',text:labels[kind]}),grid);
  for(const r of groups[kind]){
   const page=recommendationPreview(config,r);
   const card=el('button',{className:'content-recommendation card',attributes:{type:'button','aria-haspopup':'dialog','data-recommended-page':r,'data-recommendation-kind':kind}},
    el('strong',{text:page.title}),el('span',{className:'recommendation-preview-label',text:labels.preview}));
   card.addEventListener('click',()=>openContentDialog({title:page.title,trigger:card,views:[()=>el('div',{className:'recommendation-detail'},
    el('p',{className:'content-kicker',text:labels[kind]}),el('p',{className:'recommendation-intro',text:page.intro}),
    page.highlights.length?el('section',{},el('h3',{text:'Ezen az oldalon'}),el('ul',{className:'recommendation-highlights'},...page.highlights.map(t=>el('li',{text:t})))):null,
    el('a',{className:'content-action recommendation-visit',text:'Teljes oldal megnyitása',attributes:{href:'#/oldal/'+r}}))]}));
   grid.append(card);
  }
 }
 return nav;
}

export function practicalView(config,id){const n=config.pagePreview.pages[id]?.practicalNote;if(!n)return null;return el('aside',{className:'content-practical'},el('p',{className:'content-kicker',text:'GYAKORLATI ÚTMUTATÓ'}),el('h2',{text:n.title}),el('p',{text:n.text}));}

/** 95: Local section guide for longer article pages. No route/hash changes. */
export function articleGuide(cards,items,platform){
 if(!Array.isArray(items)||items.length<3||cards.length!==items.length)return null;
 const list=el('div',{className:'campus95-guide-list'}),details=el('details',{className:'campus95-guide'},el('summary',{text:'Az oldal tartalma · '+items.length+' szakasz'}));
 const query=el('input',{className:'campus96-guide-query',attributes:{type:'search',maxlength:'160',placeholder:'Szakasz keresése…','aria-label':'Keresés az oldal szakaszai között'}}),reset=el('button',{className:'campus96-guide-reset',text:'Törlés',attributes:{type:'button'}}),status=el('p',{className:'campus96-guide-status',attributes:{role:'status','aria-live':'polite'}}),entries=[];
 details.append(el('div',{className:'campus96-guide-controls'},query,reset),status,list);
 const filter=()=>{const words=norm(query.value).split(/\s+/).filter(Boolean);let count=0;for(const {b,search} of entries){b.hidden=!words.every(w=>search.includes(w));if(!b.hidden)count++;}status.textContent=count?`${count} / ${entries.length} szakasz`:'Nincs megfelelő szakasz.';reset.disabled=!query.value;};query.addEventListener('input',filter);reset.addEventListener('click',()=>{query.value='';filter();query.focus();});
 if(platform==='desktop')details.setAttribute('open','');
 items.forEach((item,i)=>{const card=cards[i],target=platform==='desktop'?card.querySelector('h2'):card.querySelector('button.content-tile');if(!target)return;
 const b=el('button',{className:'campus95-guide-link',attributes:{type:'button'}},el('span',{className:'campus95-guide-number',text:String(i+1).padStart(2,'0')}),el('span',{text:item.title}),el('span',{className:'campus95-guide-arrow',text:'↘',attributes:{'aria-hidden':'true'}}));
 b.addEventListener('click',()=>{if(!target.isConnected)return;if(platform!=='desktop')details.removeAttribute('open');if(platform==='desktop')target.setAttribute('tabindex','-1');target.focus({preventScroll:true});card.scrollIntoView?.({block:'start',behavior:'instant'});});list.append(b);entries.push({b,search:norm([item.title,item.summary].join(' '))});});filter();
 return details;
}

/** 125: distinct page context, content counts and a direct first-section jump.
 * Does not change the route, protected homepage, content or source metadata. */
export function pageContext125(config,id,page,cards,platform){
 const groups=config.menu.items,gi=groups.findIndex(g=>g.children?.some(c=>c.id===id));
 const group=groups[gi],pi=group?.children.findIndex(c=>c.id===id)??-1;
 const kind=page.items?.[0]?.kind||'card';
 const box=el('aside',{className:'campus125-context',attributes:{'aria-label':'Oldal áttekintése','data-context-page':id,'data-context-group':String(Math.max(0,gi+1)),'data-context-kind':kind}});
 const serial=pi>=0?String(gi+1).padStart(2,'0')+'.'+String(pi+1).padStart(2,'0'):'CS';
 const context=el('div',{className:'campus125-context-text'},el('span',{className:'campus125-context-category',text:group?.label||group?.title||'Iskolai információ'}),el('strong',{text:page.title}));
 box.append(el('span',{className:'campus125-context-number',text:serial,attributes:{'aria-hidden':'true'}}),context);
 if(cards.length){const count=page.items.reduce((n,item)=>n+(item.groups?.length||0),0);const metrics=el('div',{className:'campus125-context-metrics'},el('span',{text:cards.length+' tartalmi szakasz'}),el('span',{text:count+' témacsoport'}));context.append(metrics);
 const target=platform==='desktop'?cards[0].querySelector('h2'):cards[0].querySelector('button.content-tile');if(target){const jump=btn('Első szakasz','campus125-context-jump');jump.addEventListener('click',()=>{if(!target.isConnected)return;if(platform==='desktop')target.tabIndex=-1;target.focus({preventScroll:true});cards[0].scrollIntoView?.({block:'start',behavior:'instant'});});box.append(jump);}}
 return box;
}
