import {ASSET_REVISION} from "./data/release-check.js?v=5.9.136";
import {fetchJSON} from "./data/json-transport.js?v=5.9.136";
import {fold,foldedOffsets} from "./components/search-text.js?v=5.9.136";
import { checkedFeatureCenters } from "./feature-centers-data.js?v=5.9.136";
import { getMenuPage, menuPageHref, pagePreviewSearchText } from "./menu-data.js?v=5.9.136";
import { orderedSportSuccesses } from "./successes-data.js?v=5.9.136";
import { calendarEntries } from "./calendar-data.js?v=5.9.136";
import {newsVisible,budapestDay,isISODate,newsTagSearchText} from "./data/news-lifecycle.js?v=5.9.136";
import { newsStoryHref } from "./news-panel.js?v=5.9.136";
import { checkedAdmissions } from "./admission-data.js?v=5.9.136";

/** A kereső az aktuálisan betöltött, ellenőrzött site.json-ból épít indexet.
 * A két külön kereső ugyanazt a találati sorrendet használja. */

export function normalizeSearchText(value) {
  return fold(value).replace(/[^a-z0-9]+/g, " ").trim();
}

const tokenize = (value) => normalizeSearchText(value).split(" ").filter(Boolean);
const indexCache = new WeakMap();
const searchLabelOrder = new Intl.Collator('hu');
const resultCache = new WeakMap();
const projections=new WeakMap(), pendingSearch=new WeakMap();
const projectionContext=config=>[config.release,config.pagePreview?.schema,config.pagePreview?.catalog,config.pagePreview?.localPages,config.structure3,config.structure3?.sections];
const sameContext=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
// A két előre elkészített index együtt, csak a saját forrásállapotában használható.
function projectionFor(config){const p=projections.get(config);return p&&config.pagePreview?.schema==="split-1"&&sameContext(p.context,projectionContext(config))?p:null;}
const livePageOverrides=new WeakMap();
// A statikus indexet is érvényteleníteni kell, ha valamely adatkör cserélődik.
const indexInputs=config=>({release:config.release,site:config.site,home:config.home,menu:config.menu,menuItems:config.menu?.items,pagePreview:config.pagePreview,
  searchSettings:config.home?.search,searchCategories:config.home?.search?.categories,searchSynonyms:config.home?.search?.synonyms,searchAliases:config.home?.search?.routeAliases,
  header:config.home?.header,headerSocial:config.home?.header?.social,footer:config.home?.footer,
  sportSuccesses:config.home?.sportSuccesses,sportItems:config.home?.sportSuccesses?.items,projection:projectionFor(config),
  pageCatalog:config.pagePreview?.catalog,pages:config.pagePreview?.pages,localPages:config.pagePreview?.localPages,
  admission:config.admissionCenter,centers:config.featureCenters,expansion:config.contentExpansion,
  documents:config.documentCenter,documentItems:config.documentCenter?.items,documentCategories:config.documentCenter?.categories,media:config.mediaCenter,mediaItems:config.mediaCenter?.items,mediaCategories:config.mediaCenter?.categories,
  mediaAlbums:config.mediaCenter?.albums,mediaSportAlbums:config.mediaCenter?.albums?.sport,mediaYearAlbums:config.mediaCenter?.albums?.schoolYear,mediaEventAlbums:config.mediaCenter?.albums?.event,news:config.publicNews,newsSpotlight:config.home?.newsSpotlight,newsTagLabels:config.home?.newsSpotlight?.tagLabels,newsMaxAge:config.home?.newsSpotlight?.maxAgeDays,calendar:config.home?.calendar,
  calendarEvents:config.home?.calendar?.events,calendarCategories:config.home?.calendar?.categories,calendarUndated:config.home?.calendar?.undated,calendarFirstMonth:config.home?.calendar?.firstMonth,calendarMonthCount:config.home?.calendar?.monthCount,calendarMonths:config.home?.calendar?.monthNames,calendarWeekdays:config.home?.calendar?.weekdayNames,
  structure:config.structure3,settings:config.settings3,routes:config.routes});
const currentIndex=(cached,config,day)=>!!cached&&cached.lifecycleDay===day&&Object.entries(indexInputs(config)).every(([key,value])=>cached[key]===value);
// Fresh, validated page text takes precedence over its older offline projection.
export function invalidateLiveSearch(config,pageId){
 if(pageId){if(!livePageOverrides.has(config))livePageOverrides.set(config,new Map());
  livePageOverrides.get(config).set(pageId,{release:config.release,catalog:config.pagePreview?.catalog,meta:config.pagePreview?.catalog?.[pageId],page:config.pagePreview?.pages?.[pageId]});}
 indexCache.delete(config);resultCache.delete(config);
}
// A régi katalógushoz tartozó felülírás nem rejtheti el az új katalógus indexét.
function liveOverride(config,id){const entry=livePageOverrides.get(config)?.get(id);return !!entry&&!!entry.page&&entry.release===config.release&&entry.catalog===config.pagePreview?.catalog&&entry.meta===config.pagePreview?.catalog?.[id]&&entry.page===config.pagePreview?.pages?.[id];}
function liveSections(config){
 const ids=new Set([...(livePageOverrides.get(config)?.keys()||[])].filter(id=>liveOverride(config,id)));const result=(projectionFor(config)?.details?.sections||[]).filter(r=>!ids.has(r.page));
 for(const id of ids){if(!config.pagePreview.pages[id])continue;const page=getMenuPage(config,id);if(!page)continue;
  for(const card of page.items)for(const item of [card,...card.groups])if(item.sectionId){
   const text=item===card?pagePreviewSearchText([card]):[item.title,...item.points.flatMap(p=>[p.title,...p.details.map(d=>typeof d==='string'?d:'')])].join(' ');
   result.push({page:id,key:item.sectionId,alias:item.sectionAlias,title:item.title,summary:item.summary||page.label||page.title,text:text.slice(0,16000)});
  }
 }return result;
}
export function searchIndexReady(config){return config.pagePreview?.schema!=="split-1"||Boolean(projectionFor(config));}
export function validateSearchDetails(data,config){
 if(data?.schema!=='search-details-3.0'||data.release!==config.release||!Array.isArray(data.sections)||data.sections.length>10000||!data.documents||typeof data.documents!=='object'||Array.isArray(data.documents))throw Error('Hibás részletes keresőindex.');
 const expected=config.structure3?.sections||{};const keys=new Set();const text=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max;
 for(const row of data.sections){if(!row||typeof row.page!=='string'||typeof row.key!=='string'||!Object.hasOwn(expected,row.page)||!Object.hasOwn(expected[row.page],row.key)||expected[row.page][row.key]!==row.alias||!text(row.title,500)||!text(row.summary,1500)||!text(row.text,16000)||keys.has(row.page+'/'+row.key))throw Error('Érvénytelen kereshető szakasz.');keys.add(row.page+'/'+row.key);}
 if(keys.size!==Object.values(expected).reduce((n,v)=>n+Object.keys(v).length,0))throw Error('Hiányos szakaszindex.');
 for(const [id,value] of Object.entries(data.documents))if(!/^[a-z0-9-]+$/.test(id)||!text(value,100000))throw Error('Hibás dokumentumszöveg.');
 // A régi indexfájl olvasható marad, de nem igazolt dokumentumszövege nem kereshető.
 if(data.documentSources!==undefined){
  const sources=data.documentSources;
  if(!sources||typeof sources!=='object'||Array.isArray(sources)||Object.keys(sources).length!==Object.keys(data.documents).length)throw Error('Hiányos dokumentumforrás-jegyzék.');
  for(const [id,source] of Object.entries(sources))if(!Object.hasOwn(data.documents,id)||!validDocumentSource(source))throw Error('Hibás dokumentumforrás.');
 }
 return data;
}
function validDocumentSource(source){return !!source&&typeof source==='object'&&!Array.isArray(source)&&typeof source.file==='string'&&/^\.\/shared\/assets\/documents\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.pdf$/.test(source.file)&&isISODate(source.date)&&Number.isSafeInteger(source.pageCount)&&source.pageCount>0;}
function documentSearchText(config,doc){
 if(doc.status!=='available'||doc.kind!=='pdf')return '';
 if(Array.isArray(doc.pageTexts)&&doc.pageTexts.length===doc.pageCount&&doc.pageTexts.every(t=>typeof t==='string'&&t.trim()&&t.length<=30000))return doc.pageTexts.join(' ');
 if(doc.pageTextSource!==true)return '';
 const detail=projectionFor(config)?.details,source=detail?.documentSources?.[doc.id];
 return detail&&Object.hasOwn(detail.documents,doc.id)&&Object.hasOwn(detail.documentSources||{},doc.id)&&validDocumentSource(source)&&source.file===doc.file&&source.date===doc.date&&source.pageCount===doc.pageCount?detail.documents[doc.id]:'';
}
export async function prepareSearchIndex(config){
 if(searchIndexReady(config))return;
 const context=projectionContext(config),previous=pendingSearch.get(config);
 if(previous&&sameContext(previous.context,context))return previous.task;
 const entry={context,task:null};pendingSearch.set(config,entry);
 const current=()=>pendingSearch.get(config)===entry&&sameContext(context,projectionContext(config));
 entry.task=(async()=>{const ctl=new AbortController();const timeout=setTimeout(()=>ctl.abort(),8000);try{
 const load=async path=>{const u=new URL('../data/search/'+path,import.meta.url);u.searchParams.set('v',ASSET_REVISION);return (await fetchJSON(u,{signal:ctl.signal,maxBytes:4000000})).data;};
 const [data,detail]=await Promise.all([load('page-terms.json'),context[4]?load('details.json'):Promise.resolve(null)]);
 if(!current())throw Error('Elavult keresőindex-betöltés.');
 const ids=[...Object.keys(config.pagePreview.catalog),...config.pagePreview.localPages.map(p=>p.id)];
 if(data?.release!==config.release||!data.terms||typeof data.terms!=="object"||Array.isArray(data.terms)||Object.keys(data.terms).length!==ids.length||ids.some(id=>!Object.hasOwn(data.terms,id)||typeof data.terms[id]!=="string"||data.terms[id].length>100000))throw Error("Hibás keresőindex.");
 const details=context[4]?validateSearchDetails(detail,config):null;
 projections.set(config,{context,terms:data.terms,details});indexCache.delete(config);resultCache.delete(config);
 }finally{ctl.abort();clearTimeout(timeout);}})();
 try{return await entry.task;}finally{if(pendingSearch.get(config)===entry)pendingSearch.delete(config);}
}

/** Elütéstűrő, sávosan korlátozott Damerau–Levenshtein (OSA).
 * Az előző megoldás minden szópárhoz teljes négyzetes mátrixot foglalt le.
 * Itt csak a megengedett legfeljebb 1–2 eltéréshez szükséges sávot számoljuk. */
function editDistanceAtMost(a, b, limit) {
  const n = a.length, m = b.length;
  if (Math.abs(n - m) > limit) return false;
  if (a === b) return true;
  if (!n || !m) return Math.max(n, m) <= limit;
  const beyond = limit + 1;
  let previous2 = new Uint16Array(m + 1).fill(beyond);
  let previous = new Uint16Array(m + 1).fill(beyond);
  for (let j = 0; j <= Math.min(m, limit); j++) previous[j] = j;
  let current = new Uint16Array(m + 1).fill(beyond);
  for (let i = 1; i <= n; i++) {
    const low = Math.max(1, i - limit);
    const high = Math.min(m, i + limit);
    // Only the active band and its boundaries can be read in the next rows.
    current[low - 1] = low === 1 && i <= limit ? i : beyond;
    if (high < m) current[high + 1] = beyond;
    let rowMinimum = beyond;
    for (let j = low; j <= high; j++) {
      const substitution = a[i-1] === b[j-1] ? 0 : 1;
      let cost = Math.min(previous[j] + 1, current[j-1] + 1,
        previous[j-1] + substitution);
      if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) {
        cost = Math.min(cost, previous2[j-2] + 1);
      }
      current[j] = Math.min(cost, beyond);
      rowMinimum = Math.min(rowMinimum, current[j]);
    }
    if (rowMinimum > limit) return false;
    const reusable = previous2;
    previous2 = previous;
    previous = current;
    current = reusable;
  }
  return previous[m] <= limit;
}

export function tokenScore(queryToken, candidate) {
  if (queryToken === candidate) return 100;
  if (candidate.startsWith(queryToken) && queryToken.length >= 2) return 76;
  if (queryToken.length >= 3 && candidate.includes(queryToken)) return 58;
  const tolerance = queryToken.length >= 7 ? 2 : queryToken.length >= 4 ? 1 : 0;
  if (tolerance && editDistanceAtMost(queryToken, candidate, tolerance)) {
    return tolerance === 2 ? 24 : 34;
  }
  return 0;
}

function createIndex(config) {
  // A változásfigyelő lenyomat az azonos objektumon végzett JSON-adatfrissítést
  // is észreveszi. Ezzel az adatot szerkesztéskor sem kell kézzel újraindexelni.
  const cached = indexCache.get(config), lifecycleDay=budapestDay();
  // A HTTPS-ről betöltött, validált kiadás a következő oldalfrissítésig változatlan.
  // Ennél minden billentyűleütésnél elhagyható a nagy JSON újraszerializálása.
  // Szerkesztési/teszt-konfigurációnál a lenyomat továbbra is észleli az adatváltozást.
  if (cached && config.__staticContent === true && currentIndex(cached,config,lifecycleDay)) return cached.entries;
  const signature = JSON.stringify([config.release, config.site, config.home, config.menu,
    config.pagePreview, config.publicNews, config.admissionCenter, config.featureCenters, config.contentExpansion,config.documentCenter,config.structure3,config.mediaCenter,config.settings3,config.routes,lifecycleDay]);
  if (cached?.signature === signature && cached.projection===projectionFor(config)) {Object.assign(cached,indexInputs(config));return cached.entries;}
  const entries = [];
  const uniqueEntries = new Set();
  const categories = config.home.search.categories;
  const synonymGroups = config.home.search.synonyms.map(group=>group.flatMap(tokenize));
  const add = ({ label, short = label, summary = "", category, href, details = "", aliases = [] }) => {
    const identity = `${normalizeSearchText(label)}|${href}`;
    if (uniqueEntries.has(identity)) return; // Ugyanaz a hír/oldal csak egyszer szerepelhet.
    uniqueEntries.add(identity);
    const routeAliases=Array.isArray(aliases)?aliases.filter(x=>typeof x==='string'&&x.length<=120).slice(0,12):[];
    const headline = new Set(tokenize(`${label} ${short} ${routeAliases.join(' ')}`));
    const description = new Set(tokenize(`${summary} ${category}`));
    const extra = new Set(tokenize(details));
    const vocabulary = new Set([...headline, ...description, ...extra]);
    const synonyms = new Set();
    for (const groupTerms of synonymGroups) {
      if (groupTerms.some((word) => vocabulary.has(word))) {
        for (const word of groupTerms) synonyms.add(word);
      }
    }
    entries.push({
      label, short, summary, category, href,
      headline:[...headline], description:[...description], extra:[...extra],
      synonyms:[...synonyms], exactLabel:normalizeSearchText(label), normalizedSummary:normalizeSearchText(summary), routeAliases:routeAliases.map(normalizeSearchText), previewSource:String(details).slice(0,12000)
    });
  };

  // 2.43: a négy külön központból az alaptartalmakat a globális kereső is indexeli.
  // A találatok mindig működő menüoldalra vezetnek, nem nem létező részoldalra.
  const centers = checkedFeatureCenters(config);
  for (const p of centers.education.programs) add({
    label:p.name, summary:p.summary, details:`${p.level} ${p.points.join(' ')}`,
    category:'Képzési út', href:menuPageHref('education-programs')
  });
  for (const p of centers.sports.topics) add({
    label:p.name, summary:p.summary, category:'Sportági bemutató',
    href:menuPageHref('sports-disciplines')
  });
  for (const p of centers.sports.facilities) add({
    label:p.title, summary:p.description, category:'Sporthelyszín információ',
    href:menuPageHref('sports-facilities')
  });
  // Országosan ellenőrzött felvételi határidők: a menübeli részletes oldalra vezetnek.
  const admissions = checkedAdmissions(config);
  for (const milestone of admissions.milestones) add({
    label:milestone.title, short:milestone.title,
    category:"Felvételi határidő",
    summary:`${milestone.start}${milestone.end !== milestone.start ? ` – ${milestone.end}` : ""}`,
    details:`${milestone.detail} ${admissions.programs.find(p=>p.id===milestone.program)?.label || ""}`,
    href:menuPageHref(milestone.link)
  });

  // A gyorsválasztó négy külső elérhetősége továbbra is kereshető.
  const { header, footer } = config.home;
  for (const item of header.social) add({
    label:item.label, short:item.searchShort, summary:item.searchSummary,
    category:item.icon === "kreta" ? header.searchDiaryCategory : header.searchSocialCategory,
    href:item.url
  });
  add({ label:footer.contactTitle, short:footer.contactTitle,
    summary:`${header.searchEmailSummary} · ${footer.email} · ${footer.address}`,
    category:header.searchContactCategory, href:`mailto:${footer.email}` });

  // Minden tényleges, saját útvonallal rendelkező menüvégpont.
  function visit(node, parents = []) {
    if (node.children?.length) {
      for (const child of node.children) visit(child, [...parents, node.label]);
      return;
    }
    const page = getMenuPage(config, node.id);
    if (!page) return;
    add({ label:page.title, category:categories.page, href:menuPageHref(node.id), aliases:[...(config.home.search.routeAliases?.[node.id]||[]),...Object.values(config.structure3?.primary||{}).filter(x=>x.defaultTopic===node.id&&x.id!==node.id).map(x=>x.title)],
      summary:parents.join(" · "),
      details:`${page.intro} ${liveOverride(config,node.id)?"":projectionFor(config)?.terms?.[node.id]||""} ${pagePreviewSearchText(page.items)} ${(config.pagePreview.catalog?.[node.id]||config.pagePreview.pages[node.id])?.practicalNote?.text||""} ${config.contentExpansion?.activities?.[node.id]?.search||""}` });
  }
  for (const root of config.menu.items) visit(root);
  if(config.settings3?.access)add({label:config.settings3.access.title,category:categories.page,href:menuPageHref('information-access'),summary:footer.address,details:'megközelítés cím útvonaltervezés térkép'});
  // A menüből kivett, de saját oldalcímmel megtartott képzési témák is
  // kereshetők; a menüben ettől nem jelenik meg harmadik szint.
  for (const local of config.pagePreview.localPages || []) {
    const page = getMenuPage(config, local.id);
    if (!page) continue;
    add({ label:page.title, category:categories.page,
      href:menuPageHref(local.id), summary:local.parentId,
      details:`${page.intro} ${liveOverride(config,local.parentId)?"":projectionFor(config)?.terms?.[local.id]||""} ${pagePreviewSearchText(page.items)} ${config.contentExpansion?.activities?.[local.id]?.search||""}` });
  }

  for (const coll of Object.values(config.contentExpansion?.collections || {})) {
    for (const item of coll.items) add({label:item.title, summary:item.summary, details:item.category,
      category:categories.page,href:menuPageHref(item.relatedPage)});
  }
  // Kattintásra valódi sportsiker-részletező nyílik, névre is kereshető.
  const orderedSuccesses = orderedSportSuccesses(config);
  const recentIds = new Set(orderedSuccesses.slice(0, 6).map((item) => item.id));
  for (const success of orderedSuccesses) add({
    label:success.verified ? success.name : `${config.home.sportSuccesses.verificationLabel} · ${success.name}`, short:success.name,
    category:recentIds.has(success.id) ? categories.success : categories.archive,
    href:recentIds.has(success.id)
      ? `${config.routes.home}/sportsiker/${success.id}`
      : `#/oldal/sports-results/sportsiker/${success.id}`,
    summary:`${success.verified ? "" : "Nem hitelesített mintabejegyzés · "}${success.sport} · ${success.result} · ${success.competition}`,
    details:`${success.summary} ${success.details.join(" ")} ${success.date} ${config.home.sportSuccesses.title}`
  });
  // Az egyedi JSON-hírek közvetlenül a megfelelő részletes oldalra vezetnek.
  for (const news of config.publicNews) if(newsVisible(news)) add({
    label:news.title, short:news.title, summary:news.summary,
    category:news.tags.includes("announcement") ? "Közlemény" : "Iskolai hír",
    href:newsStoryHref(config,news),
    details:`${news.details.join(" ")} ${newsTagSearchText(news,config.home?.newsSpotlight?.tagLabels)} ${news.date}`
  });
  // Section routes are canonical keys, never duplicate the alternative slug for the same section.
  for(const section of liveSections(config))add({label:section.title,summary:section.summary,category:'Oldalszakasz',href:`#/oldal/${section.page}/szakasz/${section.key}`,details:section.text});
  const mediaCatalog=config.mediaCenter;
  const mediaCategories=new Map((mediaCatalog?.categories||[]).map(c=>[c.id,c.label]));
  const mediaAlbumLabels=['sport','schoolYear','event'].map(d=>[d,new Map((mediaCatalog?.albums?.[d]||[]).map(a=>[a.id,a.label]))]);
  for(const media of mediaCatalog?.items||[])if([undefined,'published'].includes(media.publication))add({label:media.title,summary:media.alt,category:'Média',href:`#/oldal/sports-gallery/kep/${media.id}`,details:[media.caption,media.sourceNote||'',media.category,mediaCategories.get(media.category),...mediaAlbumLabels.map(([d,labels])=>labels.get(media.album?.[d]))].join(' ')});
  // Loaded, validated records only; pending documents are marked, never treated as downloadable.
  const documentCategoryLabels=new Map((config.documentCenter?.categories||[]).map(c=>[c.id,c.label]));
  for(const doc of config.documentCenter?.items||[]) add({label:doc.title,short:doc.title,summary:(doc.status==='available'?'Megtekinthető · ':'Feltöltésre vár · ')+doc.summary,category:'Dokumentum',href:'#/oldal/information-documents/dokumentum/'+doc.id,details:[doc.category,documentCategoryLabels.get(doc.category)||'',...doc.tags,doc.date||'',documentSearchText(config,doc)].join(' ')});
  // Az események keresőtalálatai a saját napjukhoz és részleteikhez vezetnek.
  for (const event of calendarEntries(config)) add({
    label:event.title,
    short:event.title,
    summary:`${event.date}${event.time ? ` · ${event.time}` : ""} · ${event.categoryLabel}`,
    details:`${event.summary} ${event.details.join(" ")} ${event.endDate || ""}`,
    category:categories.calendar,
    href:`#/kezdolap/esemeny/${event.id}`
  });
  for (const slide of config.home.desktopHero.slides) add({
    label:slide.title, category:categories.headline, href:menuPageHref(slide.pageId),
    summary:`${slide.eyebrow} · ${slide.summary}`
  });
  const story = config.home.mobileStory;
  for (const topic of story.topics) add({
    label:topic.title, category:categories.story, href:config.routes.home,
    summary:topic.subtitle, details:story.ariaLabel
  });
  for (const state of [
    [story.introTitle,story.introSubtitle],[story.outroTitle,story.outroSubtitle]
  ]) add({ label:state[0], summary:state[1], category:categories.story,
    href:config.routes.home });

  // A tájékoztatási betűgombok szövegei is valóban megnyitható találatok.
  for (const notice of footer.notices) add({
    label:notice.title, summary:notice.body.slice(0, 140), details:notice.body,
    category:categories.notice,
    href:`${config.routes.home}/tajekoztatas/${notice.id}`
  });
  resultCache.delete(config);
  indexCache.set(config, { signature, entries, ...indexInputs(config), lifecycleDay });
  return entries;
}

// A kategóriák az eredeti tartalomtípust jelzik, nem menütörténetet.
export const SEARCH_CATEGORIES = Object.freeze([
  { id:"all", label:"Összes" },
  { id:"pages", label:"Oldalak" },
  { id:"news", label:"Hírek és közlemények" },
  { id:"documents", label:"Dokumentumok" },
  { id:"events", label:"Események" },
  { id:"sports", label:"Sport" },
  { id:"media", label:"Média" },
  { id:"education", label:"Képzés és felvételi" },
  { id:"contact", label:"Elérhetőségek" },
  { id:"other", label:"További tartalmak" }
]);

function categoryId(entry) {
  const type = normalizeSearchText(entry.category);
  if (/\/kep\//.test(entry.href)) return "media";
  if (/\/dokumentum\//.test(entry.href)) return "documents";
  if (/\/hir\//.test(entry.href) || /kozlemeny|iskolai hir/.test(type)) return "news";
  if (/\/esemeny\//.test(entry.href) || type.includes("esemeny")) return "events";
  if (/sportsiker\//.test(entry.href) || /sportagi|sporthelyszin|sportsiker|sporteredmeny/.test(type)) return "sports";
  if (/kepzesi ut|felveteli/.test(type)) return "education";
  if (/^mailto:|^https?:/.test(entry.href)) return "contact";
  if (type.includes("oldal")) return "pages";
  return "other";
}

export function searchPreview(text,words){const raw=String(text||'').replace(/\s+/g,' ').trim();if(!raw)return '';const offsets=foldedOffsets(raw);if(!offsets)return raw.slice(0,180)+(raw.length>180?'…':'');const normalized=offsets.folded;let first=Infinity;for(const w of words){const i=normalized.indexOf(w);if(i>=0&&i<first)first=i;if(first===0)break;}const pos=Number.isFinite(first)?offsets.start(first):0;let start=Math.max(0,pos-40);if(start){const i=raw.indexOf(' ',start);if(i>=0&&i<pos)start=i+1;}const end=Math.min(raw.length,start+180);return (start?'…':'')+raw.slice(start,end)+(end<raw.length?'…':'');}
function matchingEntries(config, query, sportsOnly = false) {
  const words = [...new Set(tokenize(query))].slice(0, 8);
  if (!words.length) return [];
  const index = createIndex(config);
  const phrase = normalizeSearchText(query);
  const matches = [];
  const scores=new Map(words.map(w=>[w,new Map()]));
  const combinedPhrase=words.join(' ');
  const cachedScore=(word,token)=>{const m=scores.get(word);if(m.has(token))return m.get(token);const v=tokenScore(word,token);if(m.size<4000)m.set(token,v);return v;};
  for (const entry of index) {
    if (sportsOnly && !/\/sportsiker\/[a-z0-9-]+$/.test(entry.href)) continue;
    const fields=[[entry.headline,4],[entry.description,2],[entry.extra,1],[entry.synonyms,1.7]];
    let score = 0;
    let allMatched = true;
    for (const word of words) {
      // Ne képezzünk nagy argumentumlistát és ideiglenes pontszámtömböket.
      // A hosszú, többoldalas dokumentumok szókincse meghaladhatja a JS hívási korlátját.
      let best = 0;
      for (const [tokens, weight] of fields) {
        if (best >= 100 * weight) continue;
        for (const token of tokens) {
          best = Math.max(best, cachedScore(word,token) * weight);
          if (best >= 100 * weight) break;
        }
      }
      if (!best) { allMatched = false; break; }
      score += best;
    }
    if (allMatched) {
      if(entry.routeAliases.includes(phrase))score+=650;
      if (entry.exactLabel === phrase) score += 500;
      else if (entry.exactLabel.startsWith(phrase)) score += 220;
      else if (entry.exactLabel.includes(phrase)) score += 160;
      if(words.every(word=>entry.headline.some(token=>token===word)))score+=40;
      const summary=entry.normalizedSummary;if(phrase.length>=3&&summary.includes(phrase))score+=25;
      if(words.length>1&&entry.exactLabel.includes(combinedPhrase))score+=55;
      if(phrase.length>=3&&summary.startsWith(phrase))score+=12;
      matches.push({ entry, score });
    }
  }
  matches.sort((a, b) => b.score - a.score || searchLabelOrder.compare(a.entry.label,b.entry.label));
  return matches.map(({ entry }) => ({
    label:entry.label, short:entry.short, summary:entry.summary,
    category:entry.category, href:entry.href, group:categoryId(entry), preview:searchPreview(entry.previewSource,words)
  }));
}

/** Teljes találatszám és minden kategória darabszáma a lapozás előtt.
 * A találati lista csak megjelenítéskor rövidül; az index nem vág le eredményeket. */
export function searchSiteResults(config, query, { category = "all" } = {}) {
  const key=normalizeSearchText(query);let matches;
  if(config.__staticContent===true){if(!currentIndex(indexCache.get(config),config,budapestDay()))resultCache.delete(config);let cache=resultCache.get(config);if(!cache){cache=new Map();resultCache.set(config,cache);}if(cache.has(key)){matches=cache.get(key);cache.delete(key);}else {matches=matchingEntries(config,query);cache=resultCache.get(config)??new Map();}cache.set(key,matches);resultCache.set(config,cache);while(cache.size>8)cache.delete(cache.keys().next().value);}else matches=matchingEntries(config,query);
  const counts = Object.fromEntries(SEARCH_CATEGORIES.map(item => [item.id, 0]));
  counts.all = matches.length;
  for (const entry of matches) counts[entry.group]++;
  const items = (category === "all" ? matches : matches.filter(item => item.group === category)).map(item=>({...item}));
  return { items, total:items.length, allTotal:matches.length,
    facets:SEARCH_CATEGORIES.filter(item => item.id === "all" || counts[item.id] > 0)
      .map(item => ({...item,count:counts[item.id]})) };
}

export function searchSite(config, query) {
  return searchSiteResults(config, query).items.slice(0, 50);
}

/** Az archív kereső kizárólag a sportsikereket, de mind a harmincat vizsgálja. */
export function searchSportSuccessIds(config, query) {
  return matchingEntries(config, query, true).map((entry) => entry.href.split("/").at(-1));
}
