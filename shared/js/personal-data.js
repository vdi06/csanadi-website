import { reservedWidgetPages } from "./carousel-data.js?v=5.9.113";
/** Validate the local dashboard and help configuration before mounting either platform. */
export function validatePersonalData(config){
 const ids=new Set([...config.menu.items.flatMap(g=>g.children.map(p=>p.id)),...config.pagePreview.localPages.map(p=>p.id)]);
 reservedWidgetPages(config); // A főfülek és a deklarált útvonalak korai ellenőrzése.
 const w=config.home.widgets,h=config.home.help,header=config.home.header;
 const text=(v,max=400)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
 if(!w||!text(w.title,60)||!text(w.intro)||!Number.isInteger(w.maxItems)||w.maxItems<1||w.maxItems>24||!Array.isArray(w.defaults)||w.defaults.length>w.maxItems||new Set(w.defaults).size!==w.defaults.length||w.defaults.some(id=>!ids.has(id))||!config.menu.items.every(g=>text(w.icons?.[g.id],12)))throw Error('Hibás személyes kezdőlap konfiguráció.');
 const helpIds=['navigation','personal','content','appearance','contact'];
 const steps=v=>Array.isArray(v)&&v.length===2&&v.every(s=>text(s,220));
 if(!h||!text(h.title,80)||!text(header.helpGlyph,12)||!text(header.helpLabel,100)||!Array.isArray(h.topics)||h.topics.length!==helpIds.length||new Set(h.topics.map(t=>t?.id)).size!==helpIds.length||h.topics.some(t=>!t||!helpIds.includes(t.id)||!text(t.title,80)||(t.byDevice?Object.keys(t.byDevice).length!==3||!['desktop','tablet','mobile'].every(k=>steps(t.byDevice[k]))||t.steps!==undefined:!steps(t.steps))))throw Error('Hibás kompakt használati útmutató konfiguráció.');
 return true;
}
