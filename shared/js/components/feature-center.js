import {element as el} from '../dom.js?v=5.9.143';
import {checkedFeatureCenters,createCenterEventQuery,createCenterSportQuery,centerDateLabel,centerHref,centerEventHref} from '../feature-centers-data.js?v=5.9.143';
const h=(tag,text,cl)=>el(tag,{text,className:cl||''});
const link=(text,id)=>el('a',{className:'feature-link',text,attributes:{href:centerHref(id)}});
const relatedLinks=(group,mobile=false)=>el('nav',{className:'feature-links',attributes:{'aria-label':mobile?'Kapcsolódó oldalak':'Kapcsolódó iskolai oldalak'}},...group.links.map(p=>link(p.label,p.pageId)));
const eventTime=e=>el('time',{text:centerDateLabel(e),attributes:{datetime:e.date}});
const eventLink=e=>el('a',{className:'feature-link',text:'Megnyitás a naptárban',attributes:{href:centerEventHref(e)}});
function sports(config,group,pageId,mobile,on){
const mode=mobile?'mobile':'desktop';
const wrap=el('div',{className:mode+'-feature-sports'});
if(pageId==='sports-facilities'){
const facilities=group.facilities.map(p=>el('article',mobile?{className:'mobile-feature-card'}:{},
h(mobile?'small':'span',p.status,'feature-status'),h('h3',p.title),h('p',p.description),link('Kapcsolódó oldal',p.pageId)));
if(mobile)wrap.append(...facilities,link('Sportági képes bemutató','sports-disciplines'));
else wrap.append(h('h3','Helyszínek és használati információk'),el('div',{className:'desktop-feature-facilities'},...facilities),link('Sportágak képes bemutatása','sports-disciplines'));
return wrap;
}
const query=createCenterSportQuery(config);
const input=el('input',{className:'feature-search',attributes:{type:'search',placeholder:mobile?'Sportág keresése':'Sportág vagy sporttémakör keresése','aria-label':mobile?'Sportágak szűrése':'Sportágak keresése',...(mobile?{}:{autocomplete:'off'})}});
const count=h('p','','feature-count');count.setAttribute('role','status');
const cards=el('div',{className:mobile?'mobile-feature-sport-list':'desktop-feature-sport-grid'});
function draw(){const results=query(input.value);count.textContent=`${results.length} ${mobile?'sporttémakör':'képes sporttémakör'}`;
cards.replaceChildren(...results.map(p=>el('article',{className:mobile?'mobile-feature-sport':'desktop-feature-sport-card'},
el('img',{attributes:{src:p.media.src,alt:p.media.alt,loading:'lazy',decoding:'async',width:1672,height:941}}),
el('div',{},h('h3',p.name),h('p',p.summary),h('small',mobile?'Illusztráció':'Illusztráció – nem igazolt szakosztályadat')))));
if(!results.length)cards.append(h('p',mobile?'Nincs találat.':'Nincs találat. Próbálj másik sportágat.'));
}
on(input,'input',draw);draw();
if(mobile)wrap.append(input,count,cards,link('Sporthelyszínek','sports-facilities'));
else wrap.append(el('div',{className:'feature-tools'},input,link('Sporthelyszínek és használat','sports-facilities')),count,cards);
return wrap;
}
function desktopEducation(config,group,on){
const pageLabels=new Map(config.menu.items.flatMap(m=>m.children).map(x=>[x.id,x.label]));
const chooser=el('div',{className:'desktop-feature-compare'});
const programCards=[];
const programButtons=[];
const controls=el('div',{className:'feature-education-controls',attributes:{role:'group','aria-label':'Összehasonlítandó képzések'}});
const options=[{id:'all',name:'Mindkét képzés'},...group.programs.map(p=>({id:p.id,name:p.name}))];
function choose(id){
for(const {id:programId,card} of programCards)card.hidden=id!=='all'&&id!==programId;
for(const {id:buttonId,button} of programButtons)button.setAttribute('aria-pressed',String(buttonId===id));
chooser.dataset.program=id;
}
for(const o of options){
const button=el('button',{className:'feature-filter',text:o.name,attributes:{type:'button','aria-pressed':'false'}});
on(button,'click',()=>choose(o.id));controls.append(button);programButtons.push({id:o.id,button});
}
for(const p of group.programs){
const card=el('article',{className:'desktop-feature-program'},
h('p',p.level,'feature-program-level'),h('h3',p.name),h('p',p.summary),
el('ul',{},...p.points.map(x=>h('li',x))),
el('nav',{className:'feature-links',attributes:{'aria-label':`${p.name} kapcsolódó oldalak`}},
link('Felvételi tudnivalók',p.pageId),...p.related.map(id=>link(pageLabels.get(id)||id,id))));
chooser.append(card);programCards.push({id:p.id,card});
}
choose('all');chooser.prepend(controls);
chooser.append(el('aside',{className:'desktop-feature-pillars'},
h('h3','Kapcsolódó lehetőségek'),
el('div',{className:'desktop-feature-pillar-grid'},...group.pillars.map(p=>el('article',{},h('h4',p.title),h('p',p.description),link('Tovább',p.pageId))))));
chooser.append(el('p',{className:'feature-source'},
el('a',{text:group.source.label,attributes:{href:group.source.url,rel:'noopener noreferrer',target:'_blank'}})));
return chooser;
}
function mobileEducation(config,group){
return el('div',{className:'mobile-feature-education'},
...group.programs.map(p=>el('details',{className:'mobile-feature-program'},
el('summary',{},h('span',p.name),h('small',p.level)),
el('div',{className:'mobile-feature-body'},h('p',p.summary),
el('ul',{},...p.points.map(x=>h('li',x))),link('Tovább a felvételi tudnivalókhoz',p.pageId)))),
h('h3','Kapcsolódó témák'),
...group.pillars.map(p=>el('article',{className:'mobile-feature-card'},h('h4',p.title),h('p',p.description),link('Tovább',p.pageId))),
el('a',{className:'feature-source',text:'Forrás: KSI sportiskolai együttműködés',attributes:{href:group.source.url,target:'_blank',rel:'noopener noreferrer'}}));
}
function desktopEvents(config,group,kind,on){
const queryEvents=createCenterEventQuery(config,kind);
let category='all',page=0;const pageSize=6;const outer=el('div',{className:'desktop-feature-events'});
const filters=el('div',{className:'feature-filters',attributes:{role:'group','aria-label':'Eseménytípus szűrése'}});
const input=el('input',{className:'feature-search',attributes:{type:'search',placeholder:'Események keresése',
'aria-label':'Események szöveges keresése'}});
const count=h('p','','feature-count');count.setAttribute('role','status');
const reset=el('button',{className:'feature-filter feature-event-reset',text:'Szűrés törlése',attributes:{type:'button'}});
on(reset,'click',()=>{category='all';input.value='';page=0;draw();input.focus();});
const results=el('ol',{className:'desktop-feature-event-list'});
const back=el('button',{className:'feature-filter',text:'Korábbi eseménycsoport',attributes:{type:'button'}}),next=el('button',{className:'feature-filter',text:'Következő eseménycsoport',attributes:{type:'button'}});
const pager=el('div',{className:'feature-event-pager',attributes:{role:'group','aria-label':'Eseménylista lapozása'}},back,next);
on(back,'click',()=>{page=Math.max(0,page-1);draw();if(back.disabled)next.focus();});on(next,'click',()=>{page++;draw();if(next.disabled)back.focus();});
function draw(){
const events=queryEvents({category,query:input.value});
const pages=Math.max(1,Math.ceil(events.length/pageSize));page=Math.min(page,pages-1);
count.textContent=events.length?`${events.length} esemény · ${page*pageSize+1}–${Math.min((page+1)*pageSize,events.length)}. tétel · ${page+1}/${pages}. lap`:`0 esemény`;
pager.hidden=pages<=1;back.disabled=page===0;next.disabled=page>=pages-1;reset.disabled=!input.value&&category==='all';
results.replaceChildren(...events.slice(page*pageSize,(page+1)*pageSize).map(e=>el('li',{className:'desktop-feature-event'},
el('div',{className:'feature-event-date'},eventTime(e),
h('span',e.categoryLabel,'feature-status')),
el('div',{},h('h3',e.title),h('p',e.summary),
eventLink(e)))));
if(!events.length)results.append(el('li',{},h('p','Nincs az adott szűrésnek megfelelő esemény.')));
filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===category)));
}
group.filters.forEach(f=>{const b=el('button',{className:'feature-filter',text:f.label,
attributes:{type:'button','data-category':f.id,'aria-pressed':String(category===f.id)}});
on(b,'click',()=>{category=f.id;page=0;draw()});filters.append(b);});
on(input,'input',()=>{page=0;draw();});
outer.append(el('div',{className:'feature-tools'},input,reset,filters),count,results,pager,
relatedLinks(group));
if(kind==='community'){
const media=config.mediaCenter.items.filter(m=>m.category==='kozosseg').slice(0,3);
outer.append(h('h3','Közösségi képtémák – illusztrációk'),el('div',{className:'desktop-feature-gallery'},
...media.map(m=>el('figure',{},el('img',{attributes:{src:m.src,alt:m.alt,loading:'lazy',width:1672,height:941}}),
el('figcaption',{text:m.title})))));
}
draw();return outer;
}
function mobileEvents(config,group,kind,on){
const queryEvents=createCenterEventQuery(config,kind);
let category='all',limit=8;const filter=el('select',{className:'feature-select',attributes:{'aria-label':'Eseménytípus szűrése'}},
...group.filters.map(f=>el('option',{text:f.label,attributes:{value:f.id}})));
const query=el('input',{className:'feature-search',attributes:{type:'search',placeholder:'Esemény keresése',
'aria-label':'Események keresése'}});
const count=h('p','','feature-count');count.setAttribute('role','status');
const reset=el('button',{className:'feature-filter feature-event-reset',text:'Szűrés törlése',attributes:{type:'button'}});
on(reset,'click',()=>{category='all';filter.value='all';query.value='';limit=8;draw();query.focus();});
const list=el('div',{className:'mobile-feature-event-list'});
const more=el('button',{className:'content-action',text:'További események',attributes:{type:'button'}});
function draw(preserve=false){const events=queryEvents({category,query:query.value});
const previous=[...list.querySelectorAll('details.mobile-feature-event')];
preserve=preserve&&previous.length<=events.length&&previous.every((node,i)=>node.dataset.eventId===events[i].id);
const start=preserve?previous.length:0;reset.disabled=!query.value&&category==='all';
count.textContent=`${events.length} találat · ${Math.min(limit,events.length)} megjelenítve`;more.hidden=events.length<=limit;
if(!preserve)list.replaceChildren();list.append(...events.slice(start,limit).map(e=>el('details',{className:'mobile-feature-event',attributes:{'data-event-id':e.id}},
el('summary',{},eventTime(e),h('strong',e.title)),
el('div',{className:'mobile-feature-body'},h('p',e.summary),h('small',e.categoryLabel),
eventLink(e)))));
if(!events.length)list.append(h('p','Nincs találat.'));
}
on(filter,'change',()=>{category=filter.value;limit=8;draw()});on(query,'input',()=>{limit=8;draw()});on(more,'click',()=>{const before=limit;limit+=8;draw(true);list.querySelectorAll('details>summary')[before]?.focus();});draw();
return el('div',{className:'mobile-feature-events'},el('div',{className:'feature-tools'},query,filter,reset),count,list,more,
relatedLinks(group,true),
...(kind==='community'?[link('Képek és galériák','sports-gallery')]:[]));
}
/** One route-owned template; only the requested center builds nodes or query indices. */
export function createFeatureCenter(config,kind,pageId,mode){
if(!['desktop','mobile'].includes(mode)||!['education','sports','exams','community'].includes(kind))throw Error('Érvénytelen központnézet.');
const data=checkedFeatureCenters(config)[kind],mobile=mode==='mobile';
const lifecycle=new AbortController();
const on=(node,event,handler)=>node.addEventListener(event,e=>{if(!lifecycle.signal.aborted&&!node.disabled&&!node.closest('[hidden],[inert],[aria-hidden="true"]'))handler(e);},{signal:lifecycle.signal});
try{
const head=el('header',{className:mode+'-feature-head'},h('p',data.eyebrow,'feature-eyebrow'),h('h2',data.title),h('p',data.intro,mobile?'':'feature-intro'));
const note=mobile?h('p',data.note,'feature-note'):el('p',{className:'feature-note',attributes:{role:'note'},text:data.note});
const body=kind==='education'?(mobile?mobileEducation:desktopEducation)(config,data,on):kind==='sports'?sports(config,data,pageId,mobile,on):(mobile?mobileEvents:desktopEvents)(config,data,kind,on);
const section=el('section',{className:`${mode}-feature-center feature-center feature-${kind}`,attributes:{'aria-label':data.title}},head,note,body);
return {section,destroy(){lifecycle.abort();}};
}catch(error){lifecycle.abort();throw error;}
}
