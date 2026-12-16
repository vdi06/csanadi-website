import {downloadLocal} from "./components/local-files.js?v=5.9.123";
import {packMediaCatalog} from "./data/media-catalog.js?v=5.9.123";
import { element } from "./dom.js?v=5.9.123";
import { checkedMediaCenter } from "./media-data.js?v=5.9.123";
const el=element;
/** Csak localhost + ?media-editor=1 esetén hívott, offline JSON-exportáló szerkesztő. */
export function createMediaEditor(scope,config,onUpdate){
  let destroyed=false;
  let draft={...config,mediaCenter:structuredClone(config.mediaCenter)};
  const original=JSON.stringify(config.mediaCenter);
  const toolbar=el("div",{className:"media-editor-launch"});
  const open=el("button",{text:"Szerkesztői médiaellenőrzés",attributes:{type:"button"}});
  toolbar.append(open,el("a",{text:"Teljes média- és dokumentumkezelő",attributes:{href:"./tools/"}}),el("p",{text:config.mediaCenter.editorNotice}));scope.append(toolbar);
  const dialog=el("dialog",{className:"media-editor-dialog",attributes:{"aria-labelledby":"media-editor-heading"}});
  const heading=el("h2",{text:"Médiatár szerkesztői ellenőrzése",attributes:{id:"media-editor-heading"}});
  const itemSelect=el("select",{className:"form-control",attributes:{"aria-label":"Szerkesztendő kép"}});
  for(const item of draft.mediaCenter.items)itemSelect.append(el("option",{text:`${item.id} – ${item.title}`,attributes:{value:item.id}}));
  const preview=el("img",{className:"media-editor-preview",attributes:{alt:"Kép előnézete"}});
  const status=el("p",{className:"media-editor-status",attributes:{role:"status","aria-live":"polite"}});
  const fields={};
  const form=el("form",{className:"media-editor-form"});
  const textFields=[['title','Kép címe','text'],['alt','Alternatív szöveg','text'],['caption','Képleírás','textarea']];
  for(const [field,label,kind] of textFields){
    const input=el(kind==='textarea'?'textarea':'input',{className:"form-control",attributes:kind==='textarea'?{rows:3,maxlength:350,required:""}:{type:"text",maxlength:350,required:""}});
    fields[field]=input;form.append(el("label",{},el("span",{text:label}),input));
  }
  const dropdowns=[
    ['category','Kategória',draft.mediaCenter.categories.filter(x=>x.id!=='all')],
    ...[['sport','Sportág'],['schoolYear','Tanév'],['event','Rendezvény']].map(([k,label])=>[k,label,draft.mediaCenter.albums[k].filter(x=>x.id!=='all')]),
    ['href','Kapcsolódó oldal',draft.menu.items.flatMap(x=>x.children).map(x=>({id:`#/oldal/${x.id}`,label:x.label}))]
  ];
  for(const [field,label,options] of dropdowns){
    const input=el("select",{className:"form-control",attributes:{"aria-label":label}});
    for(const item of options)input.append(el("option",{text:item.label,attributes:{value:item.id}}));
    fields[field]=input;form.append(el("label",{},el("span",{text:label}),input));
  }
  const save=el("button",{text:"Adatok ellenőrzése és mentése a munkapéldányba",attributes:{type:"submit"}});
  const exportButton=el("button",{text:"Ellenőrzött médiakatalógus letöltése",attributes:{type:"button"}});
  const dismiss=el("button",{text:"Bezárás",attributes:{type:"button"}});
  form.append(save);
  const live=node=>!destroyed&&scope.isConnected&&scope.contains(dialog)&&dialog.open&&dialog.contains(node)&&node.isConnected&&!node.closest("[hidden],[inert]");
  let selected;
  const getItem=()=>draft.mediaCenter.items.find(i=>i.id===itemSelect.value);
  function load(){
    if(destroyed)return;
    const item=getItem();if(!item)return;selected=item.id;
    preview.src=item.responsive['400'];preview.alt=item.alt;
    for(const key of ['title','alt','caption','category','href'])fields[key].value=item[key];
    for(const key of ['sport','schoolYear','event'])fields[key].value=item.album[key];
    status.textContent='Csak helyi szerkesztés; az éles honlap nem változik.';
  }
  function apply(){
    const candidate={...draft,mediaCenter:structuredClone(draft.mediaCenter)};
    const item=candidate.mediaCenter.items.find(i=>i.id===itemSelect.value);
    if(!item)throw new Error("Nincs kiválasztott kép.");
    for(const key of ['title','alt','caption','category','href'])item[key]=fields[key].value.trim();
    for(const key of ['sport','schoolYear','event'])item.album[key]=fields[key].value;
    checkedMediaCenter(candidate);const before=draft;draft=candidate;try{onUpdate?.();}catch(error){draft=before;throw error;}
    const option=[...itemSelect.children].find(o=>o.getAttribute("value")===item.id);if(option)option.textContent=`${item.id} – ${item.title}`;
    status.textContent='Sikeresen ellenőrizve. Az exportálás külön művelet, feltöltés nem történt.';
  }
  itemSelect.addEventListener('change',()=>{if(!live(itemSelect)||!getItem()){itemSelect.value=selected??'';return;}load();});
  form.addEventListener('submit',ev=>{ev.preventDefault();if(!live(form))return;try{apply();}catch(e){status.textContent=`Hibás adat: ${e.message}`;}});
  exportButton.addEventListener('click',()=>{
    if(!live(exportButton))return;
    try{apply();if(!live(exportButton))return;downloadLocal('catalog.json',JSON.stringify({release:config.release,id:'media',schema:'domain-1',data:packMediaCatalog(draft.mediaCenter)},null,2)+'\n');
    status.textContent='Médiakatalógus létrehozva (shared/data/media/catalog.json). Ellenőrzés, képi variánsépítés és kézi telepítés szükséges.';}catch(e){status.textContent=`Exportálási hiba: ${e.message}`;}
  });
  dismiss.addEventListener('click',()=>{if(live(dismiss))dialog.close();});
  open.addEventListener('click',()=>{if(destroyed||dialog.open||!open.isConnected||!scope.contains(open)||open.closest('[hidden],[inert]')||!scope.contains(dialog))return;load();dialog.showModal();});
  dialog.append(heading,el('p',{text:'A fájlok és képek csak ellenőrizhetők, a képfeltöltés nem automatikus. A szerkesztés a kiadott ZIP-et nem módosítja.'}),
    el('label',{},el('span',{text:'Kép kiválasztása'}),itemSelect),preview,form,status,
    el('div',{className:'media-editor-actions'},exportButton,dismiss));
  scope.append(dialog);load();
  return {dialog,snapshot(){return {media:structuredClone(draft.mediaCenter),selected:itemSelect.value,values:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])),status:status.textContent,open:dialog.open};},restore(state){if(destroyed||!state)return;const candidate={...config,mediaCenter:structuredClone(state.media)};checkedMediaCenter(candidate);draft=candidate;const previous=itemSelect.value;itemSelect.replaceChildren(...draft.mediaCenter.items.map(item=>el("option",{text:`${item.id} – ${item.title}`,attributes:{value:item.id}})));itemSelect.value=draft.mediaCenter.items.some(i=>i.id===state.selected)?state.selected:draft.mediaCenter.items.some(i=>i.id===previous)?previous:draft.mediaCenter.items[0].id;load();for(const [k,v] of Object.entries(state.values||{}))if(Object.hasOwn(fields,k)&&typeof v==='string')fields[k].value=v;status.textContent=state.status||status.textContent;},destroy(){if(destroyed)return;destroyed=true;dialog.close?.();dialog.remove();toolbar.remove();},hasChanges(){return original!==JSON.stringify(draft.mediaCenter);}};
}
