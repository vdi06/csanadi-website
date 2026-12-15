import {getMenuPage} from '../menu-data.js?v=5.9.113';
import {element as el} from '../dom.js?v=5.9.113';
import {ensurePage} from '../data/page-loader.js?v=5.9.113';
import {recommendationPreview} from '../recommendations.js?v=5.9.113';
const KEY='csanadi.companion.session.v1';
const histories=new WeakMap();
export function cleanCompanionState(raw,allowed,first){
 const source=Array.isArray(raw?.ids)?raw.ids.slice(-20):[];
 const oldIndex=Number.isInteger(raw?.index)?Math.max(0,Math.min(raw.index-(Array.isArray(raw.ids)?Math.max(0,raw.ids.length-20):0),source.length-1)):source.length-1;
 const ids=source.filter(x=>typeof x==='string'&&allowed.has(x));
 const index=source.slice(0,oldIndex+1).filter(x=>typeof x==='string'&&allowed.has(x)).length-1;
 const expanded=Object.create(null);
 if(raw?.expanded&&typeof raw.expanded==='object'&&!Array.isArray(raw.expanded))for(const id of allowed){
  const value=raw.expanded[id];if(Array.isArray(value))expanded[id]=[...new Set(value.filter(x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/.test(x)))].slice(0,100);
 }
 const offsets=Object.create(null);if(raw?.offsets&&typeof raw.offsets==='object'&&!Array.isArray(raw.offsets))for(const id of allowed){const v=raw.offsets[id];if(Number.isFinite(v)&&v>=0&&v<=1000000)offsets[id]=Math.round(v);}
 return {ids:ids.length?ids:[allowed.has(first)?first:allowed.values().next().value].filter(Boolean),index:ids.length?Math.max(0,Math.min(index,ids.length-1)):0,expanded,offsets};
}
function readState(allowed,first){let raw=null;try{raw=JSON.parse(sessionStorage.getItem(KEY)||'null');}catch{}return cleanCompanionState(raw,allowed,first);}
function saveState(state){try{sessionStorage.setItem(KEY,JSON.stringify(state));}catch{/* memory fallback */}}
export function createCompanionNavigator(config){
 const pages=[...config.menu.items.flatMap(g=>g.children.map(p=>({id:p.id,title:p.label}))),...config.pagePreview.localPages.map(p=>({id:p.id,title:p.title}))];
 const allowed=new Set(pages.map(p=>p.id));let state=histories.has(config)?cleanCompanionState(histories.get(config),allowed,pages[0]?.id):readState(allowed,pages[0]?.id);histories.set(config,state);let serial=0,displayedId=null,restoring=false,disposed=false,frame=0;
 const owned=node=>!disposed&&histories.get(config)===state&&panel.contains(node)&&node.isConnected;
 const live=node=>owned(node)&&!node.disabled&&!node.closest('[hidden],[inert],dialog:not([open])');
 const select=el('select',{className:'form-control',attributes:{'aria-label':'Második panel oldala'}},...pages.map(p=>el('option',{text:p.title,attributes:{value:p.id}})));
 const content=el('div',{className:'segment-preview',attributes:{'aria-live':'polite'}}),position=el('p',{className:'segment-position',attributes:{role:'status'}});
 const button=(text,handler)=>{const b=el('button',{text,attributes:{type:'button'}});b.addEventListener('click',()=>{if(live(b))handler();});return b;};
 const prev=button('Előző oldal a második panelen',()=>{if(state.index>0){state.index--;draw();}}),next=button('Következő oldal a második panelen',()=>{if(state.index<state.ids.length-1){state.index++;draw();}});
 function rememberOffset(){if(displayedId&&!restoring&&histories.get(config)===state&&Number.isFinite(content.scrollTop)){state.offsets[displayedId]=Math.min(1000000,Math.max(0,Math.round(content.scrollTop)));saveState(state);}}
 content.addEventListener('scroll',()=>{if(live(content))rememberOffset();},{passive:true});
 function navigate(id){if(!allowed.has(id)||state.ids[state.index]===id)return;state.ids=state.ids.slice(0,state.index+1);state.ids.push(id);if(state.ids.length>20)state.ids.shift();state.index=state.ids.length-1;draw();}
 function remember(id,body,version){if(version!==serial||!content.contains(body)||!live(body))return;state.expanded[id]=[...body.querySelectorAll('details[open]')].map(d=>d.dataset.sectionId).filter(Boolean).slice(0,100);saveState(state);}
 async function draw(){
  if(disposed||histories.get(config)!==state)return;rememberOffset();if(frame)cancelAnimationFrame(frame);frame=0;restoring=true;const version=++serial,id=state.ids[state.index];displayedId=id;saveState(state);select.value=id;position.textContent=`Előzmények: ${state.index+1} / ${state.ids.length}`;prev.disabled=state.index===0;next.disabled=state.index===state.ids.length-1;
  if(!id){restoring=false;select.disabled=true;content.replaceChildren(el('p',{text:'Nincs elérhető oldal.'}));return;}
  const info=recommendationPreview(config,id),body=el('div',{className:'segment-reading-body',attributes:{'aria-busy':'true'}},el('p',{attributes:{role:'status'}},el('span',{className:'spinner-border spinner-sm',attributes:{'data-csanadi-component':'publicSpinner','aria-hidden':'true'}}),el('span',{text:'Oldaltartalom betöltése…'})));
  content.replaceChildren(el('h3',{text:info?.title||'Oldalbetekintés'}),el('p',{text:info?.intro||'Nincs előnézet.'}),el('a',{text:'Megnyitás a fő panelen',attributes:{href:'#/oldal/'+id}}),body);
  try{await ensurePage(config,id);if(version!==serial||!owned(content))return;
   const page=getMenuPage(config,id);if(!page)throw Error('Ismeretlen oldal.');
   const pointNode=point=>el('div',{},el('strong',{text:point.title}),el('ul',{},...(point.details||[]).map(t=>el('li',{text:t}))),point.href?.startsWith('#/oldal/')&&allowed.has(point.href.slice(8))?button('Kapcsolódó oldal',()=>navigate(point.href.slice(8))):null);
   const groupNode=g=>el('section',{},el('h4',{text:g.title}),...(g.points||[]).map(pointNode));
   body.replaceChildren(...page.items.filter(Boolean).map((card,i)=>{const sectionId=card.sectionId||'card-'+(i+1);const details=el('details',{attributes:{'data-section-id':sectionId}},el('summary',{text:card.title}),el('p',{text:card.summary}),...(card.groups||[]).map(groupNode));details.open=state.expanded[id]?.includes(sectionId)||false;details.addEventListener('toggle',()=>{if(body.contains(details))remember(id,body,version);});return details;}));
   body.setAttribute('aria-busy','false');resume();
  }catch(e){if(version===serial&&owned(content)){restoring=false;body.setAttribute('aria-busy','false');body.replaceChildren(el('p',{text:'A második panel oldala nem tölthető be.'}),button('Újrapróbálás',draw));}}
 }
 function resume(){if(!restoring||frame||!live(content)||content.querySelector('[aria-busy="true"]'))return;const version=serial,id=displayedId;frame=requestAnimationFrame(()=>{frame=0;if(version!==serial||!live(content))return;content.scrollTop=state.offsets[id]||0;restoring=false;});}
 const expand=button('Minden rész kibontása',()=>{content.querySelectorAll('details').forEach(d=>d.open=true);}),collapse=button('Minden rész összecsukása',()=>{content.querySelectorAll('details').forEach(d=>d.open=false);});
 const reset=button('Második panel alaphelyzetbe',()=>{displayedId=null;state=cleanCompanionState(null,allowed,pages[0]?.id);histories.set(config,state);draw();});
 select.addEventListener('change',()=>{if(!live(select))return;if(!allowed.has(select.value)){select.value=state.ids[state.index]||'';return;}navigate(select.value);});const panel=el('section',{},el('h2',{text:'Független olvasópanel'}),el('label',{},el('span',{text:'Oldal kiválasztása'}),select),el('div',{className:'utility-actions'},prev,next,expand,collapse,reset),position,content);panel.resumeCompanion=resume;panel.destroyCompanion=()=>{if(disposed)return;rememberOffset();disposed=true;serial++;if(frame)cancelAnimationFrame(frame);frame=0;};draw();return panel;
}
