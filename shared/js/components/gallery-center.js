import {bindCommittedSearch} from "./search-text.js?v=5.9.113";
import {registerAdaptiveState} from "../state/component-state.js?v=5.9.113";
import { element } from "../dom.js?v=5.9.113";
import { checkedMediaCenter, mediaResults, hasDocumentedRights } from "../media-data.js?v=5.9.113";
import { createGalleryDialog } from "../gallery-dialog.js?v=5.9.113";
import { createAlbumControls, groupedCards, cardImage, allowLocalMediaEditor, createPremiumAlbumShowcase } from "../gallery-ui.js?v=5.9.113";
import { createMediaEditor } from "../media-editor.js?v=5.9.113";
const el=element;
export function createMediaCenter(config,platform){
  const settings=checkedMediaCenter(config);
  let destroyed=false,adaptiveRestored=false,category="all",query="",limit=settings[platform+"InitialCount"];
  const selections={sport:"all",schoolYear:"all",event:"all",groupBy:"none",rights:"all"};
  // Külső, előnézeti oldalról nyitott album engedélyezett azonosítóval indul.
  const incoming=new URLSearchParams(location.search).get("album")||"";
  const initial=/^(sport|schoolYear|event):([a-z0-9-]+)$/.exec(incoming);
  if(initial && config.mediaCenter.albums[initial[1]].some(a=>a.id===initial[2]&&a.coverId))
    selections[initial[1]]=initial[2];
  const desktop=platform==="desktop";
  const section=el("section",{className:`${platform}-media-center`,attributes:{"aria-label":"Képgaléria és médiaközpont"}});
  const gallery=createGalleryDialog(section,platform,()=>search);
  const live=node=>!destroyed&&section.isConnected&&section.contains(node);
  const resultCount=el("p",{className:desktop?"desktop-media-counter":"mobile-media-count",attributes:{role:"status","aria-live":"polite"}});
  const search=el("input",{className:`${platform}-media-search form-control`,attributes:{type:"search",...(desktop?{id:"desktop-media-search",autocomplete:"off"}:{}),placeholder:settings.searchPlaceholder,"aria-label":settings.searchLabel}});
  const categories=el("div",{className:`${platform}-media-filters`,attributes:{role:"group","aria-label":"Képkategóriák"}});
  const cards=el("div",{className:`${platform}-media-grid`});
  const more=el("button",{className:`${platform}-media-more btn`,text:"További képek",attributes:{type:"button"}});
  const rightsFilter=el("select",{className:"media-rights-filter",attributes:{"aria-label":"Képek forrás- és jogállása"}},...[["all","Minden kép"],["documented","Dokumentált eredetű képek"],["unconfirmed","Jogállás ellenőrzendő"]].map(([value,text])=>el("option",{text,attributes:{value}})));
  const reset=()=>{limit=settings[platform+"InitialCount"];render();};
  const showcase=createPremiumAlbumShowcase(config,platform,selection=>{
    if(destroyed)return;
    for(const key of Object.keys(selections))selections[key]=key==="groupBy"?"none":"all";
    category="all";query="";search.value="";rightsFilter.value="all";
    if(selection)selections[selection.dimension]=selection.id;
    for(const [key,field] of Object.entries(albums.fields))field.value=selections[key];
    const u=new URL(location.href);
    if(selection)u.searchParams.set("album",`${selection.dimension}:${selection.id}`);
    else u.searchParams.delete("album");
    history.replaceState(history.state,"",u);reset();
    if(selection)cards.scrollIntoView?.({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"nearest"});
  });
  rightsFilter.addEventListener("change",()=>{if(!live(rightsFilter))return;selections.rights=rightsFilter.value;reset();});
  const albums=createAlbumControls(config,platform,(key,value)=>{
    if(destroyed)return;
    if(key==="reset")for(const dim in selections)selections[dim]=dim==="groupBy"?"none":"all";else selections[key]=value;
    const active=showcase.getActive();
    // The active album title and share URL must agree with the actual filters.
    if(key==="reset"||(active&&key===active.dimension&&value!==active.id)){
      showcase.clear();const u=new URL(location.href);u.searchParams.delete("album");history.replaceState(history.state,"",u);
    }
    rightsFilter.value=selections.rights;reset();
  });
  for(const c of settings.categories) {
    const button=el("button",{className:`${platform}-media-filter`,text:c.label,attributes:{type:"button","data-category":c.id,"aria-pressed":String(category===c.id)}});
    button.addEventListener("click",()=>{if(!live(button))return;category=c.id;reset();}); categories.append(button);
  }
  bindCommittedSearch(search,value=>{if(!live(search))return;query=value;reset();});
  more.addEventListener("click",()=>{if(!live(more)||more.hidden)return;const seen=new Set([...cards.querySelectorAll("[data-media-record127]")].map(b=>b.dataset.mediaRecord127));limit+=settings.loadStep;render();const item=[...cards.querySelectorAll("[data-media-record127]")].find(b=>!seen.has(b.dataset.mediaRecord127));(item||search).focus({preventScroll:true});item?.scrollIntoView({block:"nearest"});});
  const filterSummary=el("div",{className:"media99-summary",attributes:{"aria-label":"Aktív képszűrők"}});
  const clearAll=el("button",{className:"media99-clear",text:"Minden képszűrő törlése",attributes:{type:"button"}});
  function syncControls(){search.value=query;rightsFilter.value=selections.rights;for(const [key,field] of Object.entries(albums.fields))field.value=selections[key];}
  function clearActiveAlbum(){showcase.clear();const u=new URL(location.href);u.searchParams.delete("album");history.replaceState(history.state,"",u);}
  clearAll.addEventListener("click",()=>{if(!live(clearAll)||clearAll.disabled)return;category="all";query="";for(const key of Object.keys(selections))selections[key]=key==="groupBy"?"none":"all";clearActiveAlbum();syncControls();reset();search.focus();});
  function renderFilters(){const entries=[];if(query.trim())entries.push(["Keresés: "+query,()=>{query="";}]);if(category!=="all")entries.push([settings.categories.find(c=>c.id===category)?.label||category,()=>{category="all";}]);for(const dim of ["sport","schoolYear","event"]){if(selections[dim]!=="all")entries.push([settings.albums[dim].find(a=>a.id===selections[dim])?.label||selections[dim],()=>{const active=showcase.getActive();selections[dim]="all";if(active?.dimension===dim)clearActiveAlbum();}]);}if(selections.rights!=="all")entries.push([selections.rights==="documented"?"Dokumentált eredet":"Jogállás ellenőrizendő",()=>{selections.rights="all";}]);if(selections.groupBy!=="none")entries.push(["Csoportosítás",()=>{selections.groupBy="none";}]);filterSummary.replaceChildren(el("span",{className:"media99-label",text:entries.length?`${entries.length} aktív beállítás`:"Minden kép"}));for(const [label,remove] of entries){const b=el("button",{className:"media99-chip",text:label+" ×",attributes:{type:"button","aria-label":"Képszűrő eltávolítása: "+label}});b.addEventListener("click",()=>{if(!live(b))return;remove();syncControls();reset();search.focus();});filterSummary.append(b);}clearAll.disabled=!entries.length;}
  function render(){
    renderFilters();
    const results=mediaResults(config,{category,query,...selections}),shown=results.slice(0,limit);
    categories.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.category===category)));
    cards.replaceChildren(...groupedCards(config,results,shown,selections.groupBy,(item,i)=>{
      const caption=desktop?el("span",{className:"desktop-media-card-caption"},el("strong",{text:item.title}),el("small",{text:settings.categories.find(c=>c.id===item.category)?.label||""})):el("span",{className:"mobile-media-tile-text",text:item.title});
      const button=el("button",{className:desktop?"desktop-media-card":"mobile-media-tile",attributes:{type:"button","data-media-record127":item.id,"aria-label":`Kép megnyitása: ${item.title}`}},cardImage(item),caption);
      const sourceLabel=hasDocumentedRights(item)?"Dokumentált eredetű kép":"Jogállás ellenőrzendő";button.append(el("span",{className:"media-provenance-label",text:sourceLabel}));button.addEventListener("click",()=>{if(live(button))gallery.show(results,i,button);});return button;
    }));
    if(!results.length)cards.append(el("p",{className:`${platform}-media-empty`,text:desktop?"Nincs a keresésnek megfelelő kép. Próbálj másik kifejezést vagy albumot.":"Nincs ilyen kép. Válassz másik kategóriát vagy albumot!"}));
    resultCount.textContent=`${shown.length} / ${results.length} kép`;more.hidden=shown.length>=results.length;
  }
  const controls=desktop?[el("div",{className:"desktop-media-toolbar"},el("label",{className:"visually-hidden",text:settings.searchLabel,attributes:{for:"desktop-media-search"}}),search,categories)]:[search,categories];
  section.append(showcase.wrapper,el("section",{className:`${platform}-media-browser`,attributes:{"aria-label":"Képek keresése és szűrése"}},el("h2",{className:"media-browser-title",text:"Képek keresése és szűrése"}),...controls,el("div",{className:"media-rights-toolbar"},rightsFilter,el("p",{className:"media-source-note",text:"Helyi fejlesztési galéria. Az eredetre vonatkozó címkék tájékoztató jellegűek; a képek helyben megtekinthetők és letölthetők."})),albums.group,el("div",{className:"media99-toolbar"},filterSummary,clearAll),resultCount,cards,more));
  const editor=allowLocalMediaEditor()?createMediaEditor(section,config,reset):null;
  render();if(initial)showcase.openById(initial[1],initial[2]);
  const direct=/^#\/oldal\/sports-gallery\/kep\/([a-z0-9-]+)$/.exec(location.hash)?.[1];
  if(direct){const all=mediaResults(config),at=all.findIndex(i=>i.id===direct);if(at>=0)queueMicrotask(()=>{if(!destroyed&&!adaptiveRestored&&section.isConnected){const visible=mediaResults(config,{category,query,...selections}),index=visible.findIndex(i=>i.id===direct);if(index>=limit){limit=index+1;render();}const trigger=[...cards.querySelectorAll('button')].find(b=>b.dataset.mediaRecord127===all[at].id);gallery.show(all,at,trigger);}});}
  registerAdaptiveState(section,'gallery',{canSwitch:()=>!section.querySelector('.media-editor-dialog[open]'),snapshot:()=>({category,query,limit,selections:{...selections},showcase:showcase.snapshot(),gallery:gallery.snapshot(),editor:editor?.snapshot()}),restore:state=>{if(destroyed||!state||typeof state!=="object")return;adaptiveRestored=true;category=settings.categories.some(c=>c.id===state.category)?state.category:"all";query=typeof state.query==="string"?state.query:"";limit=Number.isSafeInteger(state.limit)&&state.limit>0?state.limit:settings[platform+"InitialCount"];const restored=state.selections;for(const dim of ["sport","schoolYear","event"])selections[dim]=settings.albums[dim].some(a=>a.id===restored?.[dim])?restored[dim]:"all";selections.groupBy=["none","sport","schoolYear","event"].includes(restored?.groupBy)?restored.groupBy:"none";selections.rights=["all","documented","unconfirmed"].includes(restored?.rights)?restored.rights:"all";rightsFilter.value=selections.rights;search.value=query;for(const [k,field] of Object.entries(albums.fields))field.value=selections[k];if(state.showcase)showcase.restoreState(state.showcase);render();editor?.restore(state.editor);if(state.gallery){let data=mediaResults(config,{category,query,...selections});
    // A direct image link may open a record outside the active album/filter.
    if(!data.some(i=>i.id===state.gallery.id))data=mediaResults(config);
    const trigger=[...cards.querySelectorAll('button')].find(b=>b.dataset.mediaRecord127===state.gallery.id);gallery.restoreState(state.gallery,data,trigger);}}});
  return {section,destroy(){if(destroyed)return;destroyed=true;gallery.destroy();editor?.destroy();}};
}
