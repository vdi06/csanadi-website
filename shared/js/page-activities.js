import {ASSET_REVISION} from "./data/release-check.js?v=5.9.138";
import {fetchJSON} from "./data/json-transport.js?v=5.9.138";
import { element as el } from './dom.js?v=5.9.138';
import { openContentDialog } from './content-expansion.js?v=5.9.138';
const kindLabels={tiles:'Felfedezőpanel',steps:'Lépésenkénti útmutató',timeline:'Idővonal',quiz:'Interaktív tudáspróba',checklist:'Saját ellenőrzőlista',calculator:'Szemléltető kalkulátor'};
const active=node=>node.isConnected&&!node.disabled&&!node.closest('[hidden],[inert],[aria-hidden=true],details:not([open]),dialog:not([open])');
const button=(text)=>el('button',{text,className:'btn activity-button',attributes:{type:'button'}});
const cache=new WeakMap();
function mapFor(config){if(!cache.has(config))cache.set(config,new Map());return cache.get(config);}
const validId=id=>typeof id==='string'&&/^[a-z0-9-]+$/.test(id);
const known=(records,id)=>validId(id)&&Object.hasOwn(records??{},id);
const calculatorLimits=Object.freeze([21,180]);
const validCalculatorValue=(text,index)=>typeof text==='string'&&/^\d+$/.test(text)&&Number.isSafeInteger(Number(text))&&Number(text)<=calculatorLimits[index];
function activityContext(config,id){
const expansion=config?.contentExpansion;
if(!known(expansion?.activities,id))return null;
const meta=expansion.activities[id];
if(!meta||typeof meta!=='object'||Array.isArray(meta)||!known(kindLabels,meta.kind)||meta.path!==`activities/${id}.json`)return null;
return {release:config.release,meta,activities:expansion.activities,sources:expansion.sources};
}
function sameActivityContext(a,b){return !!a&&!!b&&a.release===b.release&&a.meta===b.meta&&a.activities===b.activities&&a.sources===b.sources;}
function validActivity(d,id,context){
const {meta,sources,activities}=context;
const validText=v=>typeof v==='string'&&v.trim().length>0&&v.length<1200;
if(!d||d.id!==id||d.kind!==meta.kind||d.title!==meta.title||!known(kindLabels,d.kind)||!known(sources,d.source))throw Error('Érvénytelen modul');
if(d.kind==='quiz'){
if(!validText(d.question)||!Array.isArray(d.options)||d.options.length!==3||d.options.some(o=>!o||!validText(o.label)||!validText(o.explanation)||typeof o.correct!=='boolean')||d.options.filter(o=>o.correct).length!==1||new Set(d.options.map(o=>o.label.trim())).size!==3)throw Error('Érvénytelen tudáspróba');
}else if(!Array.isArray(d.items)||d.items.length<2||d.items.length>8||d.items.some(i=>!i||!validText(i.label)||!validText(i.detail)||i.related!==undefined&&!known(activities,i.related)))throw Error('Érvénytelen moduladat');
if(d.kind==='calculator'&&(d.items.length!==3||!validCalculatorValue(d.items[0].detail,0)||!validCalculatorValue(d.items[1].detail,1)))throw Error('Érvénytelen kalkulátor');
return d;
}
export async function loadActivity(config,id,settingsUrl){
const context=activityContext(config,id);if(!context)return null;
let url;try{url=new URL(context.meta.path,settingsUrl);url.searchParams.set('v',ASSET_REVISION);}catch{return null;}
const m=mapFor(config),cached=m.get(id);
if(cached&&sameActivityContext(cached.context,context)&&cached.url===url.href)return cached.value;
const entry={context,url:url.href,value:null};
const task=(async()=>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),5000);try{const {data}=await fetchJSON(url,{signal:controller.signal,maxBytes:100000});return validActivity(data,id,context);}catch{return null;}finally{clearTimeout(timer);}})().then(value=>{
// Minden együtt várakozó hívó ugyanazt az érvényesített eredményt kapja.
// A korábbi kérés nem írhatja felül az újabb forráshoz tartozó bejegyzést.
if(m.get(id)!==entry)return null;
if(!sameActivityContext(context,activityContext(config,id))||!value){m.delete(id);return null;}
entry.value=value;return value;
});
entry.value=task;m.set(id,entry);return task;
}
const titleFor=(id)=>id;
function detailView(item){return el('div',{className:'activity-detail'},el('p',{text:item.detail}),item.related?el('a',{className:'btn activity-button',text:'Kapcsolódó oldal megnyitása',attributes:{href:'#/oldal/'+item.related}}):null);}
function cards(data,platform){
const grid=el('div',{className:`activity-grid ${data.kind==='timeline'||data.kind==='steps'?'activity-sequence':''}`});
for(const [ix,item] of data.items.entries()){
const index=el('span',{className:'activity-index',text:data.kind==='timeline'?item.label:String(ix+1).padStart(2,'0')});
const tile=el('button',{className:'activity-tile card',attributes:{type:'button','aria-haspopup':'dialog'}},index,
data.kind==='timeline'?null:el('strong',{text:item.label}),el('span',{className:'activity-summary',text:item.detail}),el('span',{className:'activity-open',text:'Részletek'}));
tile.addEventListener('click',()=>{if(active(tile))openContentDialog({title:item.label,trigger:tile,views:[()=>detailView(item)]});});grid.append(tile);
}return grid;
}
function checklist(data){
const count=el('output',{className:'activity-score',attributes:{'aria-live':'polite'}}),bar=el('progress',{className:'activity-progress',attributes:{max:data.items.length,value:0,'aria-label':'Elkészült teendők'}}),list=el('div',{className:'activity-checklist list-group'}),reset=button('Alaphelyzet');const inputs=[];
for(const item of data.items){const input=el('input',{className:'check',attributes:{type:'checkbox'}});inputs.push(input);const label=el('label',{className:'activity-check list-group-item'},input,el('span',{},el('strong',{text:item.label}),el('small',{text:item.detail})));list.append(label);input.addEventListener('change',()=>{if(active(input))update();});}
function update(){const done=inputs.filter(i=>i.checked).length;count.value=`${done} / ${inputs.length} kész`;bar.value=done;}
reset.addEventListener('click',()=>{if(!active(reset))return;inputs.forEach(i=>i.checked=false);update();});update();return el('div',{},el('div',{className:'activity-progress-head'},count,reset),bar,list);
}
function quiz(data){
const status=el('p',{className:'activity-feedback',attributes:{role:'status','aria-live':'polite'}}),group=el('div',{className:'activity-quiz',attributes:{role:'group','aria-label':data.question}}),reset=button('Újrapróbálom');reset.hidden=true;
const options=data.options.map(o=>{const b=button(o.label);b.addEventListener('click',()=>{if(!active(b))return;options.forEach((n,i)=>{n.disabled=true;n.dataset.result=data.options[i].correct?'correct':n===b?'wrong':'';});status.textContent=(o.correct?'Helyes! ':'Gondold át! ')+o.explanation+(o.correct?'':' Helyes válasz: '+data.options.find(x=>x.correct).label+'.');reset.hidden=false;reset.focus({preventScroll:true});});return b;});group.append(...options);reset.addEventListener('click',()=>{if(!active(reset))return;options.forEach(n=>{n.disabled=false;delete n.dataset.result;});status.textContent='';reset.hidden=true;options[0].focus();});return el('div',{},el('p',{className:'activity-question',text:data.question}),group,status,reset);
}
function calculator(data){
const controls=data.items.slice(0,2).map((item,i)=>{const input=el('input',{className:'form-control',attributes:{type:'number',min:0,max:calculatorLimits[i],step:1,value:item.detail,inputmode:'numeric'}});return {input,label:el('label',{className:'activity-number'},el('span',{text:item.label}),input)};});const out=el('output',{className:'activity-metric',attributes:{'aria-live':'polite'}});const update=()=>{if(controls.some(c=>!c.input.checkValidity()||c.input.value==='')){out.textContent='Adj meg érvényes egész számokat.';return;}out.textContent=`${Number(controls[0].input.value)*Number(controls[1].input.value)} perc / hét`;};controls.forEach(c=>c.input.addEventListener('input',()=>{if(active(c.input))update();}));update();return el('div',{},el('div',{className:'activity-number-grid'},...controls.map(c=>c.label)),out,el('p',{className:'activity-note',text:data.items[2].detail}));
}
export function activityView(config,id,platform){
const context=activityContext(config,id);if(!context)return null;const {meta}=context;
const section=el('section',{className:`page-activity activity-${platform} activity-${meta.kind}`,attributes:{'data-activity':id,'aria-label':meta.title}});
const build=(data,pending=false)=>{const header=el('header',{className:'activity-heading'},el('span',{className:'activity-kicker',text:kindLabels[meta.kind]}),el('h2',{text:meta.title}),el('p',{className:'activity-note',text:data?.source==='generated'?'Saját készítésű gyakorlati segédanyag · nem hivatalos előírás':data?'Források alapján összeállított válogatás':pending?'A tartalom betöltése…':'A modul átmenetileg nem tölthető be.'}));let body;
if(pending){body=el('p',{className:'activity-feedback',text:'Adatok ellenőrzése…',attributes:{role:'status'}});}
else if(!data){const retry=button('Újrapróbálás');retry.addEventListener('click',async()=>{if(!active(retry))return;retry.disabled=true;const result=await loadActivity(config,id,new URL('../data/site.json',import.meta.url));if(section.isConnected&&sameActivityContext(context,activityContext(config,id)))build(result);});body=retry;}
else body=data.kind==='quiz'?quiz(data):data.kind==='checklist'?checklist(data):data.kind==='calculator'?calculator(data):cards(data,platform);
section.replaceChildren(header,body);
};
const cached=mapFor(config).get(id),value=sameActivityContext(cached?.context,context)?cached.value:null;if(value&&typeof value.then!=='function')build(value);else{build(null,true);const request=value||loadActivity(config,id,new URL('../data/site.json',import.meta.url));Promise.resolve(request).then(result=>{if(section.isConnected&&sameActivityContext(context,activityContext(config,id)))build(result);});}return section;
}
