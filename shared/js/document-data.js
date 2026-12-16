import {fold} from "./components/search-text.js?v=5.9.135";
/** Kiadás előtt ellenőrzött helyi dokumentumregiszter, nem külső dokumentumlinkek. */
const label=(v,max=500)=>typeof v==="string"&&v.trim().length>0&&v.length<=max;
const id=v=>typeof v==="string"&&/^[a-z0-9-]{1,120}$/.test(v);
const localFile=/^\.\/shared\/assets\/documents\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:pdf|txt|png|jpg|webp)$/;
const validDate=(date)=>typeof date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(date||"") &&
!Number.isNaN(Date.parse(`${date}T12:00:00Z`)) &&
new Date(`${date}T12:00:00Z`).toISOString().startsWith(date);
export function checkedDocumentCenter(config) {
const src=config.documentCenter;
if (!src||!label(src.eyebrow,100)||!label(src.intro,1000)||!label(src.searchPlaceholder,100)||
!Array.isArray(src.categories)||src.categories.length<2||!Array.isArray(src.items)||
!Number.isSafeInteger(src.desktopPageSize)||src.desktopPageSize<1||
!Number.isSafeInteger(src.mobilePageSize)||src.mobilePageSize<1||
!["title","date"].includes(src.defaultSort)) throw new Error("Hibás dokumentumközpont-beállítás.");
const cats=new Set(), ids=new Set();
for (const cat of src.categories) {
if(!cat||!id(cat.id)||cats.has(cat.id)||!label(cat.label,80))throw new Error("Érvénytelen dokumentumkategória.");
cats.add(cat.id);
}
if(!cats.has("all"))throw new Error("Az összes dokumentum kategória hiányzik.");
for(const item of src.items){
if(!item||!id(item.id)||ids.has(item.id)||!cats.has(item.category)||item.category==="all"||
!label(item.title,160)||!label(item.summary,900)||!["pdf","txt","png","jpg","webp"].includes(item.kind)||
!["available","pending"].includes(item.status)||!Array.isArray(item.tags)||item.tags.length<1||
Array.from(item.tags).some((t)=>!label(t,70))) throw new Error(`Érvénytelen dokumentum: ${item?.id||"ismeretlen"}`);
if(item.status==="available") {
if((item.pageTextSource!==undefined&&(item.pageTextSource!==true||item.kind!=="pdf"||!Number.isSafeInteger(item.pageCount)||item.pageCount<1))||typeof item.file!=="string"||!localFile.test(item.file)||!item.file.endsWith(`.${item.kind}`)||!validDate(item.date)||
(item.pages!==undefined&&(item.kind!=="pdf"||!Array.isArray(item.pages)||!item.pages.length||
Array.from(item.pages).some((p)=>typeof p!=="string"||!/^\.\/shared\/assets\/documents\/previews\/[a-z0-9_-]+\.webp$/.test(p))||
item.pageCount!==item.pages.length)) ||
(item.pageCount!==undefined&&(item.kind!=="pdf"||!Number.isSafeInteger(item.pageCount)||item.pageCount<1))||
(item.pageTexts!==undefined && (item.kind!=="pdf"||!Array.isArray(item.pageTexts)||item.pageTexts.length!==(item.pageCount||item.pages?.length)||
Array.from(item.pageTexts).some((t)=>!label(t,30000))))) throw new Error(`Hibás közzétett dokumentum: ${item.id}`);
} else if(item.file!==undefined||item.pages!==undefined||item.pageTextSource!==undefined||item.pageTexts!==undefined||item.pageCount!==undefined||item.date!==undefined) {
throw new Error(`Feltöltésre váró dokumentumhoz nem tartozhat közzétett fájl: ${item.id}`);
}
if(item.versions!==undefined){
if(!Array.isArray(item.versions)||item.versions.length>50)throw Error(`Érvénytelen dokumentumverzió-lista: ${item.id}`);
const files=new Set(item.file?[item.file]:[]);
for(const v of item.versions){if(!v||!label(v.title,160)||!validDate(v.date)||!['pdf','txt','png','jpg','webp'].includes(v.kind)||typeof v.file!=='string'||!localFile.test(v.file)||!v.file.endsWith('.'+v.kind)||files.has(v.file)||v.pageCount!==undefined&&(v.kind!=='pdf'||!Number.isSafeInteger(v.pageCount)||v.pageCount<1))throw Error(`Érvénytelen dokumentumverzió: ${item.id}`);files.add(v.file);}
}
ids.add(item.id);
}
for(const item of src.items)if(item.relatedIds!==undefined&&(!Array.isArray(item.relatedIds)||item.relatedIds.length>100||new Set(item.relatedIds).size!==item.relatedIds.length||Array.from(item.relatedIds).some(ref=>!id(ref)||ref===item.id||!ids.has(ref))))throw Error(`Érvénytelen dokumentumkapcsolat: ${item.id}`);
return src;
}
const titleOrder=new Intl.Collator("hu");
export const normalizedDocumentText=(s)=>fold(s).trim();
/** Validate once for a mounted view. Rebuild when its document data is replaced.
 * Precompute both stable sort orders, and lazily fold text only on the first nonempty query.
 * No global cache: a destroyed view releases its index and a fresh mount validates again. */
export function createDocumentQuery(config){
const data=checkedDocumentCenter(config),categories=new Map(data.categories.map(c=>[c.id,c.label]));
const byTitle=[...data.items].sort((a,b)=>titleOrder.compare(a.title,b.title));
const byDate=[...data.items].sort((a,b)=>(b.date||"").localeCompare(a.date||"")||titleOrder.compare(a.title,b.title));
let index;
return ({query="",category="all",status="all",sort}={})=>{
if(!["title","date"].includes(sort))sort=data.defaultSort;
if(!categories.has(category))category="all";
if(!["all","available","pending"].includes(status))status="all";
const terms=normalizedDocumentText(query).split(/\s+/).filter(Boolean).slice(0,12);
if(terms.length&&!index)index=new Map(data.items.map(d=>[d,normalizedDocumentText([d.title,d.summary,d.category,categories.get(d.category),...d.tags].join(" "))]));
return (sort==="date"?byDate:byTitle).filter(d=>(category==="all"||d.category===category)&&(status==="all"||status===d.status)&&(!terms.length||terms.every(t=>index.get(d).includes(t))));
};
}
// Preserve the one-shot API and its validation semantics for external callers.
export function documentResults(config,options){return createDocumentQuery(config)(options);}
export function documentById(config,id){ return checkedDocumentCenter(config).items.find((d)=>d.id===id)||null; }
