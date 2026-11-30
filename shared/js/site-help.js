import {optionalData} from "./data/optional-data.js?v=4.0-r20";
import { element as el } from './dom.js?v=4.0-r20';
import { openContentDialog, closeContentDialog } from './content-expansion.js?v=4.0-r20';
import { menuPageHref } from './menu-data.js?v=4.0-r20';
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('hu-HU');
export function bindSiteHelp(config,toggle,beforeOpen){
 const data=config.home.help;
 function open(){beforeOpen?.();if(openContentDialog({title:document.documentElement.dataset.route==='page'?'Súgó és tájékozódás':data.title,trigger:toggle,large:true,initialFocus:'.context-help-tabs button[aria-pressed=true],.site-help input',restore:()=>toggle.setAttribute('aria-expanded','false'),views:[()=>{
  const context={views:[],close:closeContentDialog,select:id=>{select(id);[...tabs.children].find(b=>b.dataset.contextView===id)?.focus();}};document.dispatchEvent(new CustomEvent('csanadi:help-context',{detail:context}));
  const map=el('button',{className:'content-action',text:'További navigációs eszközök',attributes:{type:'button'}});map.addEventListener('click',()=>{closeContentDialog();document.dispatchEvent(new CustomEvent('csanadi:open-wayfinding'));});
  const views=[...context.views,{id:'guide',label:'Használati útmutató',render:()=>lazyHelp(config,data)}];
  const tabs=el('div',{className:'context-help-tabs',attributes:{role:'group','aria-label':'Súgó és tájékozódás'}}),body=el('div',{className:'context-help-body'});let active=null,guide=null;
  const queries=new Map(),filter=el('input',{className:'personal-widget-input context-help-search',attributes:{type:'search','aria-label':'Keresés a tájékozódási listában',placeholder:'Oldal vagy szakasz keresése…',autocomplete:'off',maxlength:120}}),clear=el('button',{className:'content-action',text:'Szűrés törlése',attributes:{type:'button'}}),status=el('p',{className:'context-help-count',attributes:{role:'status','aria-live':'polite'}}),tools=el('div',{className:'context-help-filter'},el('div',{className:'context-help-filter-row'},filter,clear),status);
  function apply(){const terms=norm(filter.value).trim().split(/\s+/).filter(Boolean);let total=0,visible=0;for(const item of body.querySelectorAll('.wayfinding-list>li,.context-help-sections>ol>li')){total++;const group=item.closest('.context-map-group');const match=terms.every(t=>norm(item.textContent+' '+(group?.querySelector('summary')?.textContent||'')).includes(t));item.hidden=!match;if(match)visible++;}for(const group of body.querySelectorAll('.context-map-group')){group.hidden=!group.querySelector('li:not([hidden])');if(terms.length&&!group.hidden)group.open=true;}status.textContent=visible?`${visible} / ${total} találat`:'Nincs megfelelő találat.';clear.disabled=!filter.value;}
  filter.addEventListener('input',()=>{queries.set(active,filter.value);apply();});clear.addEventListener('click',()=>{filter.value='';queries.delete(active);apply();filter.focus();});
  function select(id){if(id===active)return;const view=views.find(v=>v.id===id);if(!view)return;active=id;for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.contextView===id));body.replaceChildren(id==='guide'?(guide??=view.render()):view.render());tools.hidden=!view.filter;map.hidden=id!=='map';if(view.filter){filter.value=queries.get(id)||'';apply();}body.scrollTop=0;}
  for(const v of views){const b=el('button',{className:'content-action',text:v.label,attributes:{type:'button','aria-pressed':'false','data-context-view':v.id}});b.addEventListener('click',()=>select(v.id));tabs.append(b);}
  select(context.views[0]?.id||'guide');return el('section',{className:'context-help'},tabs,tools,map,body);
 }]}))toggle.setAttribute('aria-expanded','true');}
 toggle.addEventListener('click',open);return()=>{toggle.removeEventListener('click',open);if(toggle.getAttribute('aria-expanded')==='true')closeContentDialog();};
}
function helpView(data){
 const input=el('input',{className:'personal-widget-input',attributes:{type:'search','aria-label':'Keresés a használati útmutatóban',placeholder:'Pl. menü, galéria, widget…',autocomplete:'off'}});
 const category=el('select',{className:'personal-widget-input',attributes:{'aria-label':'Súgótéma kiválasztása'}},el('option',{text:'Minden témakör',attributes:{value:''}}),...data.categories.map(c=>el('option',{text:c,attributes:{value:c}})));
 const count=el('p',{className:'personal-widget-status',attributes:{role:'status','aria-live':'polite'}}),list=el('div',{className:'site-help-list'});
 const root=el('div',{className:'site-help'},el('p',{text:data.intro}),el('div',{className:'site-help-filters'},input,category),count,list);
 function render(){const words=norm(input.value).split(/\s+/).filter(Boolean);const items=data.topics.filter(t=>(!category.value||category.value===t.category)&&words.every(w=>norm([t.title,t.category,t.keywords,...t.steps].join(' ')).includes(w)));count.textContent=`${items.length} / ${data.topics.length} útmutató`;list.replaceChildren();for(const t of items){const details=el('details',{className:'site-help-topic'},el('summary',{},el('span',{className:'site-help-topic-title'},el('strong',{text:t.title}),el('small',{text:t.category}))),el('div',{className:'site-help-steps'},el('ol',{},...t.steps.map(s=>el('li',{text:s}))),t.page?el('a',{text:'Kapcsolódó oldal megnyitása',attributes:{href:menuPageHref(t.page)}}):null));list.append(details);}if(!items.length)list.append(el('p',{text:'Nincs találat. Próbálj másik kifejezést vagy válassz másik témakört.'}));}
 input.addEventListener('input',render);category.addEventListener('change',render);render();return root;
}

function lazyHelp(config,data){
 if(Array.isArray(data.topics))return helpView(data);
 const root=el('div',{className:'site-help'});const status=el('p',{text:'A használati útmutató betöltése…',attributes:{role:'status',tabindex:'-1'}});root.append(status);
 const load=(retrying=false)=>{
  root.replaceChildren(status);status.textContent='A használati útmutató betöltése…';if(retrying&&root.isConnected)status.focus();
  optionalData(config,'help').then(record=>{
   const focused=root.isConnected&&document.activeElement===status;
   // The guide may be detached while another help tab is active. Populate it
   // anyway so returning to that tab never leaves a permanent loading view.
   root.replaceChildren(helpView({...data,topics:record.topics}));if(focused)root.querySelector('input')?.focus();
  }).catch(()=>{
   const focused=root.isConnected&&document.activeElement===status;
   status.textContent='A súgó átmenetileg nem tölthető be.';const retry=el('button',{text:'Újrapróbálás',attributes:{type:'button'}});retry.addEventListener('click',()=>load(true));root.append(retry);if(focused)retry.focus();
  });
 };load();return root;
}
