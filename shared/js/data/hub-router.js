import {ASSET_REVISION} from "./release-check.js?v=5.9.113";
import {fetchJSON} from './json-transport.js?v=5.9.113';
const own=(o,k)=>Object.hasOwn(o||{},k);
const validId=id=>typeof id==='string'&&/^[a-z0-9-]+$/.test(id);
const label=value=>typeof value==='string'&&value.trim().length>0;
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const sectionKey=value=>validId(value)&&value.length<=80;
const root=new URL('../../../json/',import.meta.url);
export function validateStructure(s,legacy){
 if(s?.schema!=='csanadi-structure-3.0'||s.release!==legacy.release)throw Error('Érvénytelen navigációs kiadás.');
 const old=legacy.menu.items.flatMap(g=>g.children.map(p=>p.id));
 const locals=legacy.pagePreview.localPages.map(p=>p.id);
 const ids=Object.keys(s.primary||{});if(ids.length!==28||Object.keys(s.aliases||{}).length!==63||old.length!==63||locals.length!==3||Object.keys(s.localPages||{}).length!==3)throw Error('Hiányos útvonaljegyzék.');
 if(ids.some(id=>own(s.aliases,id)&&s.aliases[id]!==id)||locals.some(id=>own(s.primary,id)||own(s.aliases,id)))throw Error('Ütköző tartalmi útvonalazonosító.');
 const seen=new Set();for(const id of ids){const p=s.primary[id];if(!validId(id)||p.id!==id||p.href!==`#/oldal/${id}`||!label(p.title)||!Array.isArray(p.topics)||p.defaultTopic!==(p.topics[0]??null))throw Error('Hibás központ: '+id);if(!p.topics.length&&id!=='information-access')throw Error('Üres központ.');for(const t of p.topics){if(!old.includes(t)||seen.has(t)||s.aliases[t]!==id)throw Error('Hibás témahivatkozás: '+t);seen.add(t);}}
 if(seen.size!==63||!locals.every(id=>own(s.localPages,id)&&s.localPages[id]?.parent===legacy.pagePreview.localPages.find(x=>x.id===id).parentId&&label(s.localPages[id].title)&&s.localPages[id].href===`#/oldal/${id}`))throw Error('Hiányos témalefedettség.');
 if(!Array.isArray(s.groups)||s.groups.length!==6)throw Error('Hiányos főmenü.');
 const primaryMenu=new Set(),menuIds=new Set();for(const [i,g] of s.groups.entries()){if(g.id!==legacy.menu.items[i].id||!label(g.label)||!Array.isArray(g.children)||g.children.length!==6)throw Error('Hibás főmenü.');const unique=new Set();for(const c of g.children){if(!validId(c.id)||unique.has(c.id)||menuIds.has(c.id)||c.href!==`#/oldal/${c.id}`||!label(c.label))throw Error('Hibás menücél.');unique.add(c.id);menuIds.add(c.id);if(c.kind==='elsődleges'){if(!own(s.primary,c.id)||primaryMenu.has(c.id))throw Error('Hibás elsődleges cél.');primaryMenu.add(c.id);}else if(c.kind!=='témalink'||!own(s.aliases,c.id))throw Error('Hibás témalink.');}}
 const secondary=s.secondary;if(!Array.isArray(secondary)||secondary.length!==1)throw Error('Hiányos másodlagos céljegyzék.');
 for(const c of secondary){if(!own(s.primary,c.id)||primaryMenu.has(c.id)||!primaryMenu.has(c.parent)||c.href!==`#/oldal/${c.id}`||!label(c.label))throw Error('Hibás másodlagos menücél.');primaryMenu.add(c.id);}
 if(primaryMenu.size!==28)throw Error('Hiányzó menücél.');
 // The manifest must cover each original topic. Repeated historical aliases
 // remain legal (canonical section IDs are unique), but an alias must not
 // shadow another canonical ID or point outside the registered topic.
 if(!record(s.sections)||Object.keys(s.sections).length!==old.length||!old.every(id=>own(s.sections,id)))throw Error('Hiányos szakaszjegyzék.');
 for(const id of old){const sections=s.sections[id];if(!record(sections))throw Error('Hibás szakaszjegyzék: '+id);
  for(const [key,alias] of Object.entries(sections))if(!sectionKey(key)||!sectionKey(alias)||(key!==alias&&own(sections,alias)))throw Error('Hibás szakaszhivatkozás: '+id);
 }

 return s;
}
// A késve beérkező struktúra csak ahhoz a konfigurációhoz tartozhat,
// amelyből a kérés indult. A forrásreferenciák cseréje érvényteleníti.
export class ObsoleteStructureReadError extends Error{constructor(){super('Elavult navigációs adatlekérés.');this.name='ObsoleteStructureReadError';}}
export const structureContext=config=>[config.release,config.gateOnly,config.navigation30,config.menu,config.menu?.items,config.pagePreview,config.pagePreview?.localPages];
export const sameStructureContext=(config,context)=>structureContext(config).every((value,i)=>value===context[i]);
export async function readStructure(config,{refresh=false,signal}={}){
 if(config.gateOnly)return null;
 const load=async path=>{const url=new URL(path,root);url.searchParams.set('v',ASSET_REVISION);if(!refresh)url.searchParams.set('startup','1');return (await fetchJSON(url,{maxBytes:1000000,refresh,signal})).data;};
 const context=structureContext(config),settings=config.navigation30;if(settings?.schema!=='csanadi-config-3.0'||settings.release!==config.release||settings.structure!=='structure.json'||settings.access?.id!=='information-access'||settings.access.addressRef!=='home.footer.address')throw Error('Érvénytelen 3.0 konfiguráció.');
 const next=await load('structure.json');if(!sameStructureContext(config,context))throw new ObsoleteStructureReadError();
 return validateStructure(next,config);
}
export async function attachStructure(config){
 if(config.gateOnly)return config;
 const previous=config.structure3,context=structureContext(config),next=await readStructure(config);
 if(config.structure3!==previous||!sameStructureContext(config,context))throw new ObsoleteStructureReadError();
 config.structure3=next;config.settings3=config.navigation30;return config;
}
export function resolveHub(s,id){
 if(!s||!validId(id))return null;
 if(own(s.aliases,id))return {primary:s.aliases[id],topic:id};
 if(own(s.primary,id))return {primary:id,topic:id};
 if(own(s.localPages,id))return {primary:s.aliases[s.localPages[id].parent],topic:id};
 return null;
}
export function routeId(hash){return typeof hash==='string'?(/^#\/oldal\/([a-z0-9-]+)(?:\/|$)/.exec(hash)?.[1]||null):null;}
export function visibleMenu(config){return config.structure3?{...config.menu,items:config.structure3.groups}:config.menu;}
export function visibleMenuLocation(config,hash){
 const s=config.structure3,id=routeId(hash);if(!id)return null;
 const groups=visibleMenu(config).items;
 const legacy=config.menu.items.flatMap(g=>g.children||[]).find(c=>c.id===id);
 const local=config.pagePreview?.localPages?.find(c=>c.id===id);
 const r=resolveHub(s,id);if(s&&!r)return null;
 const candidates=[id,local?.parentId,s?.secondary?.find(c=>c.id===r?.primary)?.parent,r?.primary];
 const displayed=candidates.find(key=>key&&groups.some(g=>g.children.some(c=>c.id===key)));
 const group=groups.find(g=>g.children.some(c=>c.id===displayed));if(!group)return null;
 const item=group.children.find(c=>c.id===displayed);
 const title=s?.localPages?.[id]?.title||s?.primary?.[id]?.title||legacy?.label||local?.title||item.label;
 return {group,page:item,current:{id,title}};
}
/** The current route is independent from the category being explored. */
export function menuRouteState(config,hash){
 const here=visibleMenuLocation(config,hash);
 const home=typeof hash==='string'&&(hash===config.routes.home||hash.startsWith(config.routes.home+'/'));
 return {here,home,label:here?`Itt jársz: ${here.group.label} › ${here.current.title}`:home?`Itt jársz: ${config.menu.homeLabel}`:''};
}
export function markMenuRoute(node,value){
 node.classList.toggle('is-current-route',Boolean(value));
 if(value)node.setAttribute('aria-current',value);else node.removeAttribute('aria-current');
}
