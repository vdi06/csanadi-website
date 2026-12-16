import {newsVisible} from "./data/news-lifecycle.js?v=5.9.123";
import {newsStoryHref} from './news-panel.js?v=5.9.123';
import {calendarEntries} from './calendar-data.js?v=5.9.123';
/** Topic groups explicitly correspond to existing record tags/categories. No inference of official status. */
export function relatedRecords(config,group){
 const tags={school:['community'],education:['studies'],admission:['admission'],sports:['sports'],news:['community','event'],information:['announcement']};
 if(typeof group!=='string'||!Object.hasOwn(tags,group))return {news:[],events:[],documents:[]};
 const categories={school:['school','community'],education:['exam'],admission:['admission'],sports:['sports'],news:['community'],information:['parent','notice','holiday']};
 const docCategories={school:['organization'],education:['education','study-guides'],admission:['admission'],information:['rules','privacy','guides']};
 const news=(config.publicNews||[]).filter(n=>newsVisible(n)&&n.verification==='verified'&&!n.tags.includes('demo')&&n.tags.some(t=>tags[group]?.includes(t))).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)).slice(0,3).map(n=>({title:n.title,date:n.date,href:newsStoryHref(config,n)}));
 const events=(config.home?.calendar?calendarEntries(config):[]).filter(e=>categories[group]?.includes(e.category)).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)).slice(0,3).map(e=>({title:e.title,date:e.date,href:'#/oldal/news-calendar/esemeny/'+e.id}));
 const documents=(config.documentCenter?.items||[]).filter(d=>docCategories[group]?.includes(d.category)).sort((a,b)=>Number(b.status==='available')-Number(a.status==='available')||a.title.localeCompare(b.title,'hu')).slice(0,3).map(d=>({title:d.title,status:d.status==='available'?'Megtekinthető':'Feltöltésre vár',href:'#/oldal/information-documents/dokumentum/'+d.id}));
 return {news,events,documents};
}
/** Editorial relevance first, then centrally ranked institutional priorities. No random sampling. */
export function recommendationRoutes(config){
 return [...config.menu.items.flatMap(g=>g.children.map(p=>p.id)),...(config.pagePreview.localPages||[]).map(p=>p.id)];
}
export function recommendationTopics(config,id){
 if(typeof id!=='string'||!recommendationRoutes(config).includes(id))return undefined;
 return (config.pagePreview.catalog?.[id]||config.pagePreview.pages[id])?.contentMeta?.related ?? config.pagePreview.localPages?.find(p=>p.id===id)?.related;
}
export function validateRecommendations(config){
 const r=config.contentExpansion?.recommendations,ids=recommendationRoutes(config),all=new Set(ids);
 if(!r||r.schema!=='1.0'||r.topicCount!==3||r.priorityCount!==2||!Array.isArray(r.priorityOrder)||r.priorityOrder.length!==ids.length||new Set(r.priorityOrder).size!==ids.length||r.priorityOrder.some(id=>!all.has(id)))throw Error('Hibás oldalajánló fontossági sorrend.');
 for(const k of ['title','topic','priority','preview','topicDetail','priorityDetail'])if(typeof r.labels?.[k]!=='string'||!r.labels[k].trim())throw Error('Hiányzó oldalajánló felirat: '+k);
 for(const id of ids){const t=recommendationTopics(config,id);if(!Array.isArray(t)||t.length!==r.topicCount||new Set(t).size!==t.length||t.some(x=>x===id||!all.has(x)))throw Error('Hibás tematikus oldalajánló: '+id);}
 return r;
}
export function recommendPages(config,id){
 const r=config.contentExpansion.recommendations,topics=recommendationTopics(config,id);
 if(!topics)return {topic:[],priority:[]};
 const seen=new Set([id,...topics]);
 return {topic:[...topics],priority:r.priorityOrder.filter(x=>!seen.has(x)).slice(0,r.priorityCount)};
}
export function recommendationPreview(config,id){
 if(typeof id!=='string'||!recommendationRoutes(config).includes(id))return null;
 const local=config.pagePreview.localPages?.find(p=>p.id===id),raw=config.pagePreview.pages[local?.parentId||id]||config.pagePreview.catalog?.[local?.parentId||id];
 if(!raw)return null;
 const card=local?raw.items?.[local.cardIndex]:null;
 const title=local?.title||config.menu.items.flatMap(g=>g.children).find(p=>p.id===id)?.label;
 const activity=config.contentExpansion.activities?.[id];
 const highlights=[activity?.title,...(card?(card.groups||[]).map(g=>g.title):(local?.preview?.highlights||raw.highlights||(raw.items||[]).map(i=>i.title)))].filter(Boolean);
 return {title,intro:card?.summary||local?.preview?.summary||raw.intro,highlights:[...new Set(highlights)].slice(0,3)};
}
