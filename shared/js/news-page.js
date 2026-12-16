import {generateNewsFeeds} from "./data/news-feeds30.js?v=5.9.138";
import {newsVisible,newsTagSearchText} from "./data/news-lifecycle.js?v=5.9.138";
import {readLocalList,setLocalListMembership,downloadLocal} from "./components/local-files.js?v=5.9.138";
import { element } from "./dom.js?v=5.9.138";
import { menuPageHref } from "./menu-data.js?v=5.9.138";
import { newsDateLabel, newsStoryHref, publicNewsForPage, newsProvenance } from "./news-panel.js?v=5.9.138";
import { calendarEntries } from "./calendar-data.js?v=5.9.138";

/** Preserve usable filter values when the available categories or records change. */
export function normalizeNewsView(state,{categories=[],step=12,total=0,announcements=false}={}){
 const s=state&&typeof state==='object'?state:{};
 return {query:typeof s.query==='string'?s.query.slice(0,500):'',category:categories.includes(s.category)?s.category:'all',sort:['new','old','title'].includes(s.sort)?s.sort:'new',provenance:['verified','pending','demo','all'].includes(s.provenance)?s.provenance:'verified',limit:Math.max(step,Math.min(Math.max(step,total),Number.isSafeInteger(s.limit)?s.limit:step)),savedOnly:!announcements&&s.savedOnly===true,open:Array.isArray(s.open)?[...new Set(s.open.filter(id=>typeof id==='string'&&/^[a-z0-9-]+$/.test(id)))]:[]};
}

/** Shared data-only filtering for the news listing. */
export function newsResults(records,{query='',category='all',sort='new',provenance='verified',savedOnly=false,saved=new Set(),announcements=false,tagLabels={}}={}){
 const norm=x=>String(x).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const q=norm(query).split(/\s+/).filter(Boolean);
 const hits=records.filter(r=>(!savedOnly||announcements||saved.has(r.id))&&(provenance==="all"||newsProvenance(r)===provenance)&&(category==="all"||r.tags.includes(category))&&q.every(w=>norm([r.title,r.summary,...r.details,newsTagSearchText(r,tagLabels)].join(" ")).includes(w)));
 if(sort==="old")hits.sort((a,b)=>a.date.localeCompare(b.date));
 if(sort==="title")hits.sort((a,b)=>a.title.localeCompare(b.title,"hu"));
 return hits;
}

/** Ugyanazok a központi, ellenőrzött JSON-hírek jelennek meg a kezdőlapon és
 * a menüből elérhető részletes oldalakon. Mobilon és asztalon közös adatlogika,
 * platformonként külön hívott megjelenítővel. Soha nem értelmezünk JSON-szöveget HTML-ként. */
export function createNewsArchivePage(config, pageId, platform, selectedId = null) {
  if (!["news-latest", "news-announcements", "news-archive"].includes(pageId)) {
    throw new Error("Nem támogatott híroldal.");
  }
  const spot = config.home.newsSpotlight;
  const records = publicNewsForPage(config,pageId);
  const savedKey="csanadi.news-saved.v1",allowedNews=new Set(config.publicNews.map(r=>r.id));
  let saved=new Set(readLocalList(savedKey,allowedNews,allowedNews.size)),savedOnly=false,destroyed=false;
  const live=node=>!destroyed&&node.isConnected&&section.contains(node)&&!node.closest("[hidden],[inert],dialog:not([open])");
  const savedNotice=element("p",{className:"content-count",attributes:{role:"status"}});
  const requested=selectedId && config.publicNews.find((news)=>news.id===selectedId);
  if (newsVisible(requested) && !records.some((news)=>news.id===requested.id) &&
      ((pageId==="news-announcements")===requested.tags.includes("announcement"))) {
    records.unshift(requested); // Egy korábbi mélylink az archiválás után sem válik elérhetetlenné.
  }
  const linkedEvents=calendarEntries(config);
  const navItems = [
    ["news-latest", "Legfrissebb hírek"],
    ["news-announcements", "Fontos közlemények"],
    ["news-archive", "Korábbi hírek"],
    ["news-calendar", "Iskolai eseménynaptár"]
  ];
  const navigation = element("nav",{className:"school-news-navigation",attributes:{
    "aria-label":"Hírek és naptár menüpontjai"
  }},...navItems.map(([id,label])=>element("a",{
    className:`school-news-navigation-link${id===pageId?" is-current":""}`,text:label,
    attributes:{href:menuPageHref(id),...(id===pageId?{"aria-current":"page"}:{})}
  })));
  const list=element("div",{className:"school-news-page-grid"});
  const detailNodes=new Map(), cards=new Map();
  const dateOf=(record)=>record.endDate ? `${newsDateLabel(record.date)} – ${newsDateLabel(record.endDate)}`
    :newsDateLabel(record.date);
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Budapest",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  function cardFor(record) {
    if(cards.has(record.id)){const card=cards.get(record.id),save=card.querySelector('[data-news-save]');save.textContent=saved.has(record.id)?"Mentés törlése":"Hír mentése";save.setAttribute("aria-pressed",String(saved.has(record.id)));return card;}
    const tag=record.tags.find(t=>spot.tagLabels[t])??record.tags[0];
    const category=spot.tagLabels[tag]??tag;
    const end=record.endDate??record.date;
    const status=record.date>today?"upcoming":end<today?"past":"ongoing";
    const summary=element("summary",{text:"Részletes hír elolvasása"});
    const details=element("details",{className:"school-news-story-details"},summary,
      element("div",{className:"school-news-story-body"},
        ...record.details.map((text)=>element("p",{text})),
        element("a",{className:"school-news-story-share",text:"Hivatkozás erre a hírre",
          attributes:{href:newsStoryHref(config,record)}}),
        ...linkedEvents.filter((event)=>event.newsRef===record.id).map((event)=>
          element("a",{className:"school-news-story-share",
            text:`Kapcsolódó naptári esemény: ${newsDateLabel(event.date)}`,
            attributes:{href:`${menuPageHref("news-calendar")}/esemeny/${event.id}`}}))));
    detailNodes.set(record.id,details);
    const article=element("article",{className:"school-news-story",attributes:{
      "data-news-id":record.id,id:`school-news-${platform}-${record.id}`
    }},element("div",{className:"school-news-story-labels"},
      element("span",{className:"school-news-story-category",text:category}),
      ...(record.featured?[element("span",{className:"school-news-story-featured",text:spot.featuredLabel})]:[]),
      element("span",{className:"school-news-story-status",text:spot.stateLabels[status]})),
      element("time",{className:"school-news-story-date",text:dateOf(record),attributes:{datetime:record.date}}),
      element("h2",{text:record.title}),element("p",{className:"school-news-story-summary",text:record.summary}),
      details);
    const save=element("button",{className:"adaptive-control news-save",text:saved.has(record.id)?"Mentés törlése":"Hír mentése",attributes:{type:"button","aria-pressed":String(saved.has(record.id)),"data-news-save":record.id,"aria-label":"Mentés: "+record.title}});
    save.addEventListener("click",async()=>{const current=()=>live(save)&&list.contains(save);if(!current()||save.disabled)return;const include=save.getAttribute('aria-pressed')!=='true';save.disabled=true;save.setAttribute('aria-busy','true');try{const {stored}=await setLocalListMembership(savedKey,record.id,include,allowedNews,allowedNews.size,{isCurrent:current});if(!current())return;savedNotice.textContent=stored?"Mentett hírek frissítve.":"A mentés csak ebben a nézetben marad meg.";draw();(save.isConnected?save:savedToggle).focus();}catch{if(current())savedNotice.textContent='A mentés megszakadt vagy sikertelen.';}finally{save.disabled=false;save.setAttribute('aria-busy','false');}});
    article.append(save);cards.set(record.id,article);
    if(platform==="mobile")article.addEventListener("click",e=>{if(live(article)&&list.contains(article)&&!e.target.closest("a,button,summary,details"))summary.click();});
    return article;
  }
  const search=element("input",{className:"feature-search form-control",attributes:{type:"search",maxlength:500,placeholder:"Hír keresése…","aria-label":"Hírek keresése"}});
  const categoryFilter=element("select",{className:"form-control",attributes:{"aria-label":"Hírkategória"}},element("option",{text:"Minden kategória",attributes:{value:"all"}}),...[...new Set(records.flatMap(r=>r.tags))].map(t=>element("option",{text:spot.tagLabels[t]||t,attributes:{value:t}})));
  const provenance=element("select",{className:"form-control",attributes:{"aria-label":"Hírek hitelessége"}},...[["verified","Ellenőrzött hírek"],["pending","Ellenőrzésre váró hírek"],["demo","Bemutatóadatok"],["all","Minden bejegyzés (mintákkal)"]].map(([v,t])=>element("option",{text:t,attributes:{value:v}})));
  if(newsVisible(requested)) provenance.value=newsProvenance(requested);
  const sort=element("select",{className:"form-control",attributes:{"aria-label":"Hírek rendezése"}},...[["new","Legújabb elöl"],["old","Legrégebbi elöl"],["title","Cím szerint"]].map(([v,t])=>element("option",{text:t,attributes:{value:v}})));
  const count=element("p",{className:"content-count",attributes:{role:"status"}}),more=element("button",{className:"content-action",text:"További hírek",attributes:{type:"button"}});
  const savedToggle=element("button",{className:"adaptive-control",text:"Mentett hírek",attributes:{type:"button","aria-pressed":"false"}});
  savedToggle.hidden=pageId==="news-announcements";savedToggle.addEventListener("click",()=>{if(!live(savedToggle))return;savedOnly=!savedOnly;savedToggle.setAttribute("aria-pressed",String(savedOnly));limit=step;draw();});
  const step=platform==="mobile"?8:12;let limit=step;
  const fields=[search,categoryFilter,sort,provenance];
  let committed=fields.map(f=>f.value);
  const activeFilters=element("div",{className:"news100-filters",attributes:{"aria-label":"Aktív hírszűrők"}});
  const defaults=["","all","new","verified"];
  const resetFilters=element("button",{className:"adaptive-control news100-reset",text:"Összes szűrő törlése",attributes:{type:"button"}});
  const chips=element("div",{className:"news100-chips"});activeFilters.append(chips,resetFilters);
  function updateFilters(){chips.replaceChildren();for(const [i,v] of committed.entries()){if(v===defaults[i])continue;const text=i===0?`Keresés: ${v}`:[...fields[i].children].find(o=>o.getAttribute("value")===v)?.textContent||v;const b=element("button",{className:"news100-chip",text:text+" ×",attributes:{type:"button","aria-label":"Szűrő eltávolítása: "+text}});b.addEventListener("click",()=>{if(!live(b))return;committed[i]=defaults[i];limit=step;draw();fields[i].focus?.();});chips.append(b);}if(savedOnly){const b=element("button",{className:"news100-chip",text:"Mentett hírek ×",attributes:{type:"button","aria-label":"Szűrő eltávolítása: Mentett hírek"}});b.addEventListener("click",()=>{if(!live(b))return;savedOnly=false;savedToggle.setAttribute("aria-pressed","false");limit=step;draw();savedToggle.focus?.();});chips.append(b);}resetFilters.disabled=committed.every((v,i)=>v===defaults[i])&&!savedOnly;}
  resetFilters.addEventListener("click",()=>{if(!live(resetFilters))return;committed=[...defaults];savedOnly=false;savedToggle.setAttribute("aria-pressed","false");limit=step;draw();search.focus?.();});
  function draw(){if(destroyed)return;fields.forEach((f,i)=>{f.value=committed[i]});saved=new Set(readLocalList(savedKey,allowedNews,allowedNews.size));const hits=newsResults(records,{query:search.value,category:categoryFilter.value,sort:sort.value,provenance:provenance.value,savedOnly,saved,announcements:pageId==="news-announcements",tagLabels:spot.tagLabels});list.replaceChildren(...hits.slice(0,limit).map(cardFor));count.textContent=`${hits.length} találat · ${Math.min(hits.length,limit)} megjelenítve`;more.hidden=hits.length<=limit;if(hits.length>=3&&!pageId.endsWith("announcements"))list.classList.add("news100-editorial");else list.classList.remove("news100-editorial");updateFilters();if(!hits.length)list.append(element("p",{className:"school-news-empty",text:"Nincs találat a megadott szűrőkkel."}));}
  for(const [i,field] of fields.entries())field.addEventListener(field===search?"input":"change",()=>{if(!live(field)||field!==search&&![...field.children].some(o=>o.getAttribute("value")===field.value)){field.value=committed[i];return;}if(field===search)field.value=field.value.slice(0,500);committed[i]=field.value;limit=step;draw();});more.addEventListener("click",()=>{if(!live(more)||more.hidden)return;const seen=new Set(list.querySelectorAll(".school-news-story"));limit+=step;draw();const item=[...list.querySelectorAll(".school-news-story")].find(x=>!seen.has(x));(item?.querySelector("summary,button,a")||search).focus({preventScroll:true});item?.scrollIntoView({block:"nearest"});});
  const feedTools=element("div",{className:"utility-actions"});
  for(const kind of ["rss","atom"]){const b=element("button",{className:"adaptive-control",text:kind.toUpperCase()+" letöltése",attributes:{type:"button"}});b.addEventListener("click",()=>{if(!live(b)||!feedTools.contains(b))return;try{const base=new URL(location.href);base.hash="";base.search="";const feeds=generateNewsFeeds(config,{base:base.href});downloadLocal(kind+".xml",feeds[kind],"application/"+kind+"+xml;charset=utf-8");savedNotice.textContent=feeds.count+" hír a helyi hírcsatornában.";}catch(error){savedNotice.textContent="Hírcsatorna-hiba: "+error.message;}});feedTools.append(b);}
  const section=element("section",{className:`school-news-page school-news-page--${platform}${pageId==="news-announcements"?" school-news-page--announcements":""}`,attributes:{"aria-label":"Nyilvános intézményi hírek"}},navigation,feedTools,element("div",{className:"content-filters"},search,categoryFilter,sort,provenance,savedToggle),activeFilters,savedNotice,element("p",{className:"content-count",text:"A bemutatóadatok és ellenőrzésre váró bejegyzések külön szűrővel érhetők el. Nem hivatalos közlemények."}),count,list,more);draw();
  const showStory=(id)=>{
    if(destroyed)return false;
    const record=records.find(r=>r.id===id);
    if(!record)return false;
    cardFor(record);
    const detail=detailNodes.get(id);
    if(!detail)return false;
    if(!list.contains(detail)){savedOnly=false;savedToggle.setAttribute("aria-pressed","false");search.value="";categoryFilter.value="all";provenance.value=newsProvenance(records.find(r=>r.id===id));sort.value="new";const eligible=newsResults(records,{provenance:provenance.value,announcements:pageId==="news-announcements",tagLabels:spot.tagLabels});limit=Math.max(limit,eligible.findIndex(r=>r.id===id)+1);committed=fields.map(f=>f.value);draw();}
    if(!list.contains(detail))return false;
    const article=detail.parentNode;
    article.classList.add("is-targeted");
    // A hivatkozás célja szemantikus cím: közvetlenül az eredeti tartalomra lép a fókusz.
    const title=article.querySelector?.("h2");
    title?.setAttribute("tabindex","-1");
    title?.focus?.({preventScroll:true});
    article.scrollIntoView?.({block:"center",behavior:"instant"});
    detail.open=true;
    return true;
  };
  section.dataset.adaptiveState='news';section.adaptiveSnapshot=()=>({query:committed[0],category:committed[1],sort:committed[2],provenance:committed[3],limit,savedOnly,open:[...detailNodes].filter(([id,n])=>n.open).map(([id])=>id)});section.adaptiveRestore=state=>{if(destroyed)return;const restored=normalizeNewsView(state,{categories:[...categoryFilter.children].map(o=>o.getAttribute("value")),step,total:records.length,announcements:pageId==="news-announcements"});search.value=restored.query;categoryFilter.value=restored.category;sort.value=restored.sort;provenance.value=restored.provenance;committed=fields.map(f=>f.value);limit=restored.limit;savedOnly=restored.savedOnly;savedToggle.setAttribute("aria-pressed",String(savedOnly));draw();for(const [id,node] of detailNodes)node.open=restored.open.includes(id);};
  const onStorage=event=>{if(destroyed||!section.isConnected||(event.key!==null&&event.key!==savedKey))return;let store;try{store=globalThis.localStorage;}catch{return;}if(event.storageArea&&event.storageArea!==store)return;const active=document.activeElement;draw();if(active?.isConnected)active.focus?.({preventScroll:true});else if(savedOnly)savedToggle.focus?.({preventScroll:true});};
  window.addEventListener("storage",onStorage);
  return {section,showStory,destroy(){if(destroyed)return;destroyed=true;window.removeEventListener("storage",onStorage);}};
}
