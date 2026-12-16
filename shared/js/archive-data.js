import { orderedSportSuccesses, featuredSportSuccesses } from "./successes-data.js?v=5.9.123";
import { searchSportSuccessIds } from "./search-index.js?v=5.9.123";

const KEY = "csanadi-sports-archive-2.25";
const defaults = Object.freeze({ query:"", sport:"", year:"", order:"newest", page:1, size:6 });
let memory = null;

function normalizeState(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  return {
    query:typeof input.query === "string" ? input.query.slice(0, 120) : "",
    sport:typeof input.sport === "string" ? input.sport.slice(0, 120) : "",
    year:typeof input.year === "string" && /^\d{4}$/.test(input.year) ? input.year : "",
    order:input.order === "oldest" ? "oldest" : "newest",
    page:Number.isSafeInteger(input.page) && input.page > 0 ? input.page : 1,
    size:[6,12,24,48].includes(input.size) ? input.size : 6
  };
}

export function readArchiveState() {
  if (!memory) {
    try { memory = normalizeState(JSON.parse(sessionStorage.getItem(KEY))); }
    catch { memory = { ...defaults }; }
  }
  return { ...memory };
}

export function saveArchiveState(next) {
  memory = normalizeState(next);
  try { sessionStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* Nincs tárhely: memóriában marad. */ }
  return { ...memory };
}

export function resetArchiveState() {
  memory = { ...defaults };
  try { sessionStorage.removeItem(KEY); } catch { /* A visszaállítás így is működik. */ }
}

export function archiveOptions(config) {
  const all = orderedSportSuccesses(config);
  return optionsFrom(all);
}
function optionsFrom(all){
  return {
    sports:[...new Set(all.map((item) => item.sport))].sort((a,b) => a.localeCompare(b,"hu")),
    years:[...new Set(all.map((item) => item.date.slice(0,4)))].sort().reverse()
  };
}

export function archiveView(config, rawState) {
  const state = normalizeState(rawState);
  const all = orderedSportSuccesses(config);
  const featured = new Set(all.slice(0,6).map((item) => item.id));
  const options = optionsFrom(all);
  if (!options.sports.includes(state.sport)) state.sport = "";
  if (!options.years.includes(state.year) || options.years.length < 2) state.year = "";
  const filtering = Boolean(state.query.trim() || state.sport || state.year);
  const hits = state.query.trim() ? new Set(searchSportSuccessIds(config,state.query)) : null;
  const items = all.filter((item) =>
    (filtering || !featured.has(item.id)) &&
    (!hits || hits.has(item.id)) &&
    (!state.sport || item.sport === state.sport) &&
    (!state.year || item.date.startsWith(state.year)));
  if (state.order === "oldest") items.reverse();
  const pageCount = Math.max(1,Math.ceil(items.length / state.size));
  state.page = Math.min(state.page,pageCount);
  const start = (state.page - 1) * state.size;
  return { state, items, visible:items.slice(start,start+state.size), featured,
    total:items.length, pageCount, start, filtering, options };
}

/** Export the actual filtered results, not just the current six-item page. Retain the source status. */
export function archiveExport(view){return view.items.map(x=>({id:x.id,date:x.date,sport:x.sport,result:x.result,competition:x.competition,name:x.name,verified:x.verified===true,source:typeof x.source==='string'?x.source:'',href:x.href}));}
export function archiveCSV(view){const fields=['id','date','sport','result','competition','name','verified','source','href'];const quote=x=>'"'+String(x??'').replace(/^(?:[\s\u0000-\u001f]*[=+@＝＋＠－-]|[\t\r\n])/,m=>"'"+m).replace(/"/g,'""')+'"';return '\ufeff'+['Azonosító;Dátum;Sportág;Eredmény;Verseny;Név;Ellenőrzött;Forrás;Hivatkozás',...archiveExport(view).map(x=>fields.map(k=>quote(x[k])).join(';'))].join('\r\n')+'\r\n';}
