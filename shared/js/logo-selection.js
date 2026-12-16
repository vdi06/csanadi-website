import {withLocalPersonalLock} from './components/local-files.js?v=5.9.123';
import {CONTENT_RELEASE} from './data/release-check.js?v=5.9.123';
export const LOGO_KEY='csanadi.logo-selection.v1';
const safePath=p=>typeof p==='string'&&p===p.trim()&&/^\.\/shared\/assets\/media\/logo\/[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:svg|png|webp)$/i.test(p)&&!p.includes('..');
const label=(v,f)=>typeof v==='string'&&v.trim()&&v.length<=120?v:f;
const store=()=>{try{return globalThis.localStorage;}catch{return undefined;}};
export function logoOptions(config){const s=config?.site||{},o=s.logoSelection||{};return {enabled:o.enabled===true,available:o.enabled===true&&safePath(o.alternative)&&o.alternative!==s.crest&&o.alternative!==s.headerCrest,default:o.default==='alternative'?'alternative':'original',originalLabel:label(o.originalLabel,'Eredeti logó'),alternativeLabel:label(o.alternativeLabel,'Alternatív logó'),alternative:safePath(o.alternative)?o.alternative:null,display:safePath(o.alternative)&&o.preview?.source===o.alternative&&safePath(o.preview.path)&&/\.webp$/i.test(o.preview.path)&&/^[a-f0-9]{64}$/.test(o.preview.sourceSha256)&&/^[a-f0-9]{64}$/.test(o.preview.sha256)&&o.preview.path!==s.crest&&o.preview.path!==s.headerCrest?o.preview.path:o.alternative,alternativeAlt:label(o.alternativeAlt,s.crestAlt||'Iskolai címer')};}
export function selectedLogo(config,storage=store()){const o=logoOptions(config);let raw;try{raw=storage?.getItem(LOGO_KEY);}catch{}return o.available&&(raw==='alternative'||(raw!=='original'&&o.default==='alternative'))?'alternative':'original';}
export function logoSource(config,role='standard',selection=selectedLogo(config)){const s=config?.site||{},o=logoOptions(config),candidate=role==='header'?(s.headerCrest||s.crest):s.crest;const path=safePath(candidate)?candidate:'./shared/assets/media/logo/csanadi-crest-512.webp';const original=o.enabled?path+'?v='+CONTENT_RELEASE+'&logo=1':path;return selection==='alternative'&&o.available?{src:o.display+'?v='+CONTENT_RELEASE+'&logo=1',alt:o.alternativeAlt,original,originalAlt:s.crestAlt,unversioned:path}:{src:original,alt:s.crestAlt,original,originalAlt:s.crestAlt,unversioned:path};}
const states=new WeakMap(),registered=new WeakSet(),failedLogos=new WeakMap();
/** The stored choice is intent; the effective display can temporarily fall back. */
export function effectiveLogo(config){const selected=selectedLogo(config);return selected==='alternative'&&failedLogos.get(config)===logoSource(config,'standard','alternative').src?'original':selected;}
export function reportLogoFailure(config,source){const p=logoSource(config,'standard','alternative');if(p.src===p.original||source!==p.src||failedLogos.get(config)===source)return;failedLogos.set(config,source);notifyLogoChanged(config);}

export function applyLogo(node,config,role='standard',selection=selectedLogo(config)){
 const p=logoSource(config,role,selection),prior=states.get(node);if(!p.src)return;
 const fallback=p.src!==p.original&&failedLogos.get(config)===p.src,display=fallback?p.original:p.src,actual=node.getAttribute('src');
 if(prior?.config===config&&prior.role===role&&prior.requested===p.src&&prior.original===p.original&&prior.originalAlt===p.originalAlt&&prior.alt===p.alt&&(actual===display||(display===p.original&&actual===p.unversioned)))return;
 const state={config,role,selection,requested:p.src,original:p.original,originalAlt:p.originalAlt,unversioned:p.unversioned,alt:p.alt};states.set(node,state);
 node.removeAttribute('srcset');node.removeAttribute('sizes');node.setAttribute('alt',(fallback?p.originalAlt:p.alt)||'Iskolai címer');node.setAttribute('src',display);
}
export function registerLogo(node,config,role='standard'){
 node.setAttribute('data-csanadi-logo',role);
 if(!registered.has(node)){registered.add(node);node.addEventListener('error',()=>{const p=states.get(node);if(!p)return;const src=node.getAttribute('src');if(src===p.requested&&src!==p.original){node.setAttribute('src',p.original);node.setAttribute('alt',p.originalAlt||'Iskolai címer');if(node.isConnected)reportLogoFailure(p.config,src);}else if(src===p.original&&src!==p.unversioned){node.setAttribute('src',p.unversioned);}else if(src===p.unversioned&&src!=='./shared/assets/media/logo/csanadi-crest-512.webp'){node.setAttribute('src','./shared/assets/media/logo/csanadi-crest-512.webp');}});}
 applyLogo(node,config,role);return node;
}
export function refreshLogos(config,root=globalThis.document){if(!config?.site)return;for(const img of root?.querySelectorAll?.('img[data-csanadi-logo]')||[])applyLogo(img,config,img.getAttribute('data-csanadi-logo'));}
export function isLogoStorageEvent(e){return (e.key===LOGO_KEY||e.key===null)&&(!e.storageArea||e.storageArea===store());}
export function bindLogoUpdates(getConfig,onUpdate=()=>{}){const w=globalThis.window;let active=true;const update=()=>{if(!active)return;refreshLogos(getConfig());onUpdate();};const listener=e=>{if(active&&isLogoStorageEvent(e)){const config=getConfig();if(e.key===LOGO_KEY&&e.oldValue!==e.newValue||e.key===null)failedLogos.delete(config);refreshLogos(config);onUpdate();}};const restored=e=>{if(active&&e.persisted){failedLogos.delete(getConfig());update();}};w?.addEventListener('pageshow',restored);w?.addEventListener('storage',listener);w?.addEventListener('csanadi-logo-change',update);return()=>{if(!active)return;active=false;w?.removeEventListener('pageshow',restored);w?.removeEventListener('storage',listener);w?.removeEventListener('csanadi-logo-change',update);};}
export function notifyLogoChanged(config,storage=store(),{retry=false}={}){if(storage!==store())return;if(retry)failedLogos.delete(config);try{refreshLogos(config);globalThis.window?.dispatchEvent?.(new Event('csanadi-logo-change'));}catch{/* Storage commit is already verified; a detached view cannot undo it. */}}
export async function chooseLogo(config,selection,{storage=store(),nav=globalThis.navigator,isCurrent=()=>true}={}){
 if(!['original','alternative'].includes(selection)||!logoOptions(config).enabled||(selection==='alternative'&&!logoOptions(config).available))throw Error('A logóváltozat nem elérhető.');
 return withLocalPersonalLock(()=>{if(!logoOptions(config).enabled||(selection==='alternative'&&!logoOptions(config).available))throw Error('A logóváltozat nem elérhető.');if(!storage)throw Error('A logóválasztás nem menthető.');storage.setItem(LOGO_KEY,selection);if(storage.getItem(LOGO_KEY)!==selection)throw Error('A logóválasztás mentése nem igazolható.');failedLogos.delete(config);notifyLogoChanged(config,storage);return selection;},{nav,isCurrent});
}
