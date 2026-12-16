import {GALLERY_WIDTHS, galleryVariants} from "./data/media-catalog.js?v=5.9.123";
import {dataSaving, adaptiveBreakpoints} from "./layout-controller.js?v=5.9.123";
const validText=(s,max=350)=>typeof s==="string"&&s.trim().length>0&&s.length<=max;
const id=v=>typeof v==="string"&&/^[a-z0-9-]{1,120}$/.test(v);
const validDate=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const acceptedSource=/^\.\/shared\/assets\/media\/web\/(?:desktop-hero|mobile-story|sport-successes|imported)\/[a-z0-9-]+\.webp$/;
const variants=GALLERY_WIDTHS;
export const hasDocumentedRights=item=>item?.rightsConfirmed===true&&validText(item.license,500)&&validText(item.sourceNote,500)&&validDate(item.verifiedAt);
// Helyi fejlesztői előnézet: a forrásadatok megőrzése mellett minden publikált kép letölthető.
// A nem helyi tárhelyen a dokumentált jogállás ellenőrzése változatlan.
export function canDownloadMedia(item,hostname=globalThis.location?.hostname||"") {
  return Boolean(item&&[undefined,"published"].includes(item.publication)&&typeof item.src==="string"&&acceptedSource.test(item.src)&&((typeof hostname==="string"&&/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(hostname))||hasDocumentedRights(item)));
}
export const albumDimensions=["sport","schoolYear","event"];
/** A szerkesztési és a nyilvános megjelenítési adatokat ugyanaz a validátor ellenőrzi. */
export function checkedMediaCenter(config) {
  const media=config.mediaCenter;
  if (!media || !["eyebrow","searchLabel","searchPlaceholder","detailsLabel","note","albumInfo","editorNotice"]
    .every((key)=>validText(media[key],650)) ||
    !Array.isArray(media.categories) || media.categories.length<2 ||
    !Array.isArray(media.items) || media.items.length<6 ||
    !Number.isSafeInteger(media.desktopInitialCount)||media.desktopInitialCount<1||
    !Number.isSafeInteger(media.mobileInitialCount)||media.mobileInitialCount<1||
    !Number.isSafeInteger(media.loadStep)||media.loadStep<1) throw new Error("Érvénytelen médiaközpont.");
  const categories=new Set(), ids=new Set(), itemById=new Map(), albumKeys={};
  for (const cat of media.categories) {
    if (!cat||!id(cat.id)||categories.has(cat.id)||!validText(cat.label,60))
      throw new Error("Érvénytelen médiakategória.");
    categories.add(cat.id);
  }
  if (!categories.has("all")) throw new Error("Az összes kép kategória hiányzik.");
  for (const dimension of albumDimensions) {
    const opts=media.albums?.[dimension];
    if(!Array.isArray(opts)||opts.length<2)throw new Error(`Hiányzó albumlista: ${dimension}`);
    const keys=new Set();
    for(const entry of opts){
      if(!entry||!id(entry.id)||keys.has(entry.id)||!validText(entry.label,90))
        throw new Error(`Hibás albumlista: ${dimension}`);
      keys.add(entry.id);
    }
    if(!keys.has("all")||!keys.has("nincs"))throw new Error(`Hiányos albumlista: ${dimension}`);
    albumKeys[dimension]=keys;
    for(const entry of opts.filter(a=>a.id!=="all")) {
      if(entry.coverId!==undefined && (!id(entry.coverId)||!validText(entry.description,250)||typeof entry.featured!=="boolean"||
        entry.cover!==`./shared/assets/media/gallery/covers/${dimension}-${entry.id}.webp`))
        throw new Error(`Érvénytelen albumborító: ${dimension}/${entry.id}`);
    }
  }
  const pages=new Set(config.menu.items.flatMap((root)=>root.children?.map((p)=>`#/oldal/${p.id}`)||[]));
  for (const item of media.items) {
    if (!item||!id(item.id)||ids.has(item.id)||!categories.has(item.category)||
      item.category==="all"||!["title","alt","caption"].every((key)=>validText(item[key]))||
      typeof item.src!=="string"||!acceptedSource.test(item.src)||!pages.has(item.href)||!([undefined,"draft","published"].includes(item.publication))||!(["illustration","verified"].includes(item.provenance))||
      !item.album || typeof item.album!=="object" || Array.isArray(item.album) || albumDimensions.some((dimension)=>
        !albumKeys[dimension].has(item.album[dimension])||item.album[dimension]==="all")||
      !item.responsive||typeof item.responsive!=="object"||Array.isArray(item.responsive)||Object.keys(item.responsive).length!==variants.length||variants.some((w)=>!Object.hasOwn(item.responsive,String(w))||item.responsive[String(w)]!==
        galleryVariants(item.id)[String(w)])) {
      throw new Error(`Érvénytelen médiabejegyzés: ${item?.id||"ismeretlen"}`);
    }
    // A hiányzó publication mező a megjelenítésben is publikált állapotot jelent.
    if(item.provenance==="verified"&&item.publication!=="draft"&&!hasDocumentedRights(item))
      throw new Error(`A kép publikálásához forrás- és jogellenőrzés szükséges: ${item.id}`);
    if(item.rightsConfirmed===true&&(!validText(item.license,500)||!validText(item.sourceNote,500)||!validDate(item.verifiedAt))&&item.provenance==='illustration')throw new Error(`Hiányzó illusztrációs forrásadat: ${item.id}`);
    ids.add(item.id);itemById.set(item.id,item);
  }
  for(const dimension of albumDimensions)for(const entry of media.albums[dimension]){
    if(!entry.coverId)continue;
    const cover=itemById.get(entry.coverId);
    if(!cover||cover.album[dimension]!==entry.id||cover.publication==="draft")
      throw new Error(`Érvénytelen albumborító-hivatkozás: ${dimension}/${entry.id}`);
  }
  return media;
}
export function normalizeMediaText(value) {
  return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .toLocaleLowerCase("hu-HU").trim();
}
export function createMediaQuery(config) {
  const media=checkedMediaCenter(config);
  const categories=new Set(media.categories.map(c=>c.id));
  const labels=Object.fromEntries(albumDimensions.map(d=>[d,new Map(media.albums[d].map(a=>[a.id,a.label]))]));
  const categoryLabels=new Map(media.categories.map(c=>[c.id,c.label]));
  const rows=media.items.filter(item=>item.publication!=="draft").map(item=>({item,rights:hasDocumentedRights(item),text:null}));
  return ({category="all",query="",sport="all",schoolYear="all",event="all",rights="all"}={})=>{
    if(!categories.has(category))category="all";
    const selection={sport,schoolYear,event};
    for(const d of albumDimensions)if(!labels[d].has(selection[d]))selection[d]="all";
    const tokens=normalizeMediaText(query).split(/\s+/).filter(Boolean).slice(0,8);
    return rows.filter(row=>{const {item,rights:documented}=row;return (rights!=="documented"||documented)&&(rights!=="unconfirmed"||!documented)&&(category==="all"||item.category===category)&&albumDimensions.every(d=>selection[d]==="all"||item.album[d]===selection[d])&&(!tokens.length||tokens.every(term=>(row.text??=normalizeMediaText([item.title,item.alt,item.caption,item.category,categoryLabels.get(item.category),...albumDimensions.map(d=>labels[d].get(item.album[d]))].join(" "))).includes(term)));}).map(r=>r.item);
  };
}
export function mediaResults(config,options){return createMediaQuery(config)(options);}
/** A nézet albumcsoportjai ugyanazokból a szűrt képekből állnak. */
export function mediaGroups(config,items,groupBy="none"){
  const media=checkedMediaCenter(config);
  if(!albumDimensions.includes(groupBy))return [{id:"all",label:"Összes kép",items}];
  const buckets=new Map();for(const item of items){const key=item.album[groupBy];if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(item);}
  return media.albums[groupBy].filter(a=>a.id!=="all")
    .map(a=>({id:a.id,label:a.label,items:buckets.get(a.id)??[]}))
    .filter(a=>a.items.length>0);
}
export function responsiveImageAttributes(item,stage=false){
  const [small,mobile,tablet]=adaptiveBreakpoints();const candidates=dataSaving()?[400,800]:[400,800,1280];return {src:item.responsive[stage&&!dataSaving()?"1280":"400"],srcset:candidates.map(w=>`${item.responsive[String(w)]} ${w}w`).join(", "),sizes:stage?`(max-width: ${mobile-1}px) 94vw, (max-width: ${tablet-1}px) 78vw, 900px`:`(max-width: ${small-1}px) 95vw, (max-width: ${mobile-1}px) 47vw, (max-width: ${tablet-1}px) 43vw, 340px`,width:1280,height:720,decoding:"async"};
}

/** 2.46: csak ténylegesen publikálható képekhez készül borító és képszámláló. */
export function premiumAlbumCards(config,{featuredOnly=false,dimension="all"}={}){
  const media=checkedMediaCenter(config);
  return albumDimensions.filter(d=>dimension==="all"||d===dimension).flatMap(dim=>
    media.albums[dim].filter(a=>a.id!=="all"&&a.coverId&&(!featuredOnly||a.featured)).map(a=>{
      const items=media.items.filter(i=>i.album[dim]===a.id&&i.publication!=="draft");
      const cover=items.find(i=>i.id===a.coverId);
      return cover?{dimension:dim,id:a.id,label:a.label,description:a.description,featured:a.featured,
        count:items.length,cover,coverSrc:a.cover,sharePath:`./share/album/${dim}/${a.id}/`}:null;
    }).filter(Boolean).filter(a=>a.count>0));
}
