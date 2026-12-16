import {awaitAbortable,cancelBody} from './data/json-transport.js?v=5.9.138';
import {CONTENT_RELEASE} from './data/release-check.js?v=5.9.138';
// Closed role vocabulary: JSON cannot set selectors, URLs, HTML, handlers or plugin options.
const kinds=Object.freeze({badge:['badge','badge-subtle','theme-secondary'],accordionItem:['accordion-item'],button:['btn-outline','theme-secondary'],field:['form-control'],select:['form-control'],card:['card'],alert:['alert'],tooltip:[],spinner:['spinner-border','spinner-sm'],stack:['vstack'],horizontalStack:['hstack'],list:['list-group'],stepper:['stepper'],close:['btn-close'],iconLink:['icon-link'],check:['check'],nav:['nav'],grid:['row'],chip:['chip'],progress:['progress'],toast:['toast'],popover:[],dialog:['dialog'],drawer:['drawer'],menu:[],tab:['nav-link'],collapse:['collapse'],datepicker:[],range:['form-range'],combobox:[],toggler:[],scrollspy:[],carousel:['carousel'],navOverflow:['nav-overflow'],breadcrumb:['breadcrumb'],navbar:['navbar'],table:['table'],pagination:['pagination'],placeholder:['placeholder'],focusRing:['focus-ring'],hoverLift:['hover-lift'],stretchedLink:['stretched-link'],verticalRule:['vr'],truncate:['text-truncate'],hidden:['visually-hidden'],gutters:['g-3'],submenu:['submenu']});
const roles=Object.freeze({recordStatus:'badge',documentDisclosure:'accordionItem',editorButton:'button',editorField:'field',editorSelect:'select',editorPanel:'card',editorStatus:'alert',editorHelp:'tooltip',editorBusy:'spinner',editorStack:'horizontalStack',editorLog:'list',editorWorkflow:'stepper',editorClose:'close',editorLink:'iconLink',editorCheck:'check',editorNav:'nav',editorGrid:'grid',editorChip:'chip',editorProgress:'progress',editorToast:'toast',editorPopover:'popover',editorDialog:'dialog',editorDrawer:'drawer',editorMenu:'menu',editorTab:'tab',editorCollapse:'collapse',editorDate:'datepicker',editorRange:'range',editorCombobox:'combobox',editorToggler:'toggler',editorScrollspy:'scrollspy',editorCarousel:'carousel',editorOverflow:'navOverflow',publicCard:'card',publicTable:'table',publicList:'list',publicBreadcrumb:'breadcrumb',publicNavbar:'navbar',publicPagination:'pagination',publicPlaceholder:'placeholder',publicHelp:'tooltip',publicFocus:'focusRing',publicHover:'hoverLift',publicIconLink:'iconLink',publicStretched:'stretchedLink',publicSeparator:'verticalRule',publicTruncate:'truncate',publicHidden:'hidden',publicGrid:'grid',publicGutters:'gutters',publicStack:'stack',publicBadge:'badge',publicAlert:'alert',publicSpinner:'spinner',publicChip:'chip',publicClose:'close',editorSubmenu:'submenu',publicMenu:'menu',publicSubmenu:'submenu',publicOverflow:'navOverflow',publicAccordion:'accordionItem',publicDialog:'dialog',publicCombobox:'combobox',publicScrollspy:'scrollspy',publicPopover:'popover',publicTab:'tab'});
export function validateComponentConfig(raw){
if(!raw||raw.schema!=='csanadi-bootstrap-components-1'||raw.release!==CONTENT_RELEASE||!raw.roles||typeof raw.roles!=='object'||Array.isArray(raw.roles)||Object.keys(raw).some(k=>!['schema','release','roles'].includes(k)))throw Error('Érvénytelen komponenskonfiguráció.');
const clean=Object.create(null);for(const [role,kind] of Object.entries(raw.roles)){if(!Object.hasOwn(roles,role)||roles[role]!==kind||!Object.hasOwn(kinds,kind))throw Error('Nem engedélyezett komponensszerep: '+role);clean[role]=kind;}return Object.freeze(clean);
}
// Only explicitly marked, correctly structured elements receive a plugin.
// A JSON role never supplies arbitrary options, selectors or executable callbacks.
const pluginSpecs=Object.freeze({popover:['Popover',{html:false,sanitize:true,trigger:'click'}],dialog:['Dialog',{}],drawer:['Drawer',{}],menu:['Menu',{}],tab:['Tab',{}],collapse:['Collapse',{toggle:false}],datepicker:['Datepicker',{locale:'hu-HU',firstWeekday:1}],range:['Range',{}],combobox:['Combobox',{}],toggler:['Toggler',{}],scrollspy:['ScrollSpy',{}],carousel:['Carousel',{interval:false,ride:false}],toast:['Toast',{autohide:false}]});
const activeComponents=new WeakMap();
// The invoking module must possess the actual DOM node. No string selector or JSON-supplied method is evaluated.
export function invokeComponent(el,action,onError){
const record=activeComponents.get(el);if(!record||el.getAttribute('data-csanadi-component')!==record.role||el.getAttribute('data-csanadi-plugin')!==record.marker||!(record.root===el||record.root.contains(el))||!(['show','hide','toggle','refresh'].includes(action)||(record.kind==='carousel'&&['next','prev'].includes(action)))||typeof record.instance?.[action]!=='function')return false;
try{const result=record.instance[action]();if(result?.catch)result.catch(error=>{try{onError?.(error);}catch{}});return true;}catch{return false;}
}
// Only the registry that owns the element can dispose its plugin. Call after
// removing the element so the observer cannot recreate a retired component.
export function releaseDetachedComponent(el){const rec=activeComponents.get(el);if(!rec||rec.root===el||rec.root.contains(el))return false;rec.release();return true;}
export function syncComponentDate(el,value){const rec=activeComponents.get(el);if(rec?.marker!=='datepicker'||el.getAttribute('data-csanadi-component')!==rec.role||el.getAttribute('data-csanadi-plugin')!==rec.marker||!(rec.root===el||rec.root.contains(el))||typeof rec.instance?.setSelectedDates!=='function')return false;try{rec.instance.setSelectedDates(/^\d{4}-\d{2}-\d{2}$/.test(value)?[value]:[]);return true;}catch{return false;}}
function canOwn(Ctor,el){try{return !Ctor.getInstance?.(el);}catch{return false;}}
function pluginFor(el,kind,bootstrap){
const spec=pluginSpecs[kind],Ctor=spec&&bootstrap?.[spec[0]];if(typeof Ctor!=='function')return null;
// A second explicit marker is required: styling roles must not activate
// another controller on an already interactive school component.
if(el.getAttribute('data-csanadi-plugin')!==kind)return null;
if(kind==='carousel'&&(!el.querySelector('.carousel-inner')||el.querySelectorAll('.carousel-item').length<2))return null;
if((kind==='dialog'||kind==='drawer')&&el.tagName.toLowerCase()!=='dialog')return null;
if(kind==='popover'&&!el.getAttribute('data-csanadi-popover'))return null;
if(kind==='toggler'&&(el.getAttribute('data-bs-attribute')!=='class'||!/^[a-z][a-z0-9-]{0,40}$/.test(el.getAttribute('data-bs-value')||'')||el.hasAttribute('data-bs-target')))return null;
if(!canOwn(Ctor,el))return null; // Another owner must release its own instance.
const options={...spec[1]};if(kind==='scrollspy'){const target=el.getAttribute('data-bs-target');if(target!==null&&!/^#[a-zA-Z][a-zA-Z0-9_-]{0,80}$/.test(target))return null;if(target)options.target=target;options.smoothScroll=false;}if(kind==='popover')options.content=el.getAttribute('data-csanadi-popover');
try{return new Ctor(el,options);}catch{return null;}
}
export function mountComponentRegistry(root,config,{bootstrap=null,Observer=globalThis.MutationObserver}={}){
const enabled=validateComponentConfig(config),nodes=new Map();let stopped=false;
const scan=node=>{if(stopped||!node||(node!==root&&!root.contains(node)))return;const candidates=[node,...(node.querySelectorAll?.('[data-csanadi-component]')||[])];for(const el of candidates){let previous=nodes.get(el);const marker=el.getAttribute?.('data-csanadi-plugin'),target=marker==='scrollspy'?el.getAttribute('data-bs-target'):null,popoverText=marker==='popover'?el.getAttribute('data-csanadi-popover'):null,togglerSignature=marker==='toggler'?JSON.stringify(['data-bs-attribute','data-bs-value','data-bs-target'].map(k=>el.getAttribute(k))):null;if(previous&&(previous.marker!==marker||previous.target!==target||previous.popoverText!==popoverText||previous.togglerSignature!==togglerSignature)){dispose(el,previous);previous=null;}const role=el.getAttribute?.('data-csanadi-component'),kind=enabled[role];if(previous?.role===role)continue;if(previous)dispose(el,previous);if(!kind)continue;const added=[];for(const cls of kinds[kind])if(!el.classList.contains(cls)){el.classList.add(cls);added.push(cls);}let instance=null;const title=el.getAttribute('title');if(kind==='tooltip'&&title&&typeof bootstrap?.Tooltip==='function'&&canOwn(bootstrap.Tooltip,el)){try{instance=new bootstrap.Tooltip(el,{title,html:false,sanitize:true,trigger:'hover focus'});}catch{el.setAttribute('title',title);}}else if(kind==='navOverflow'&&typeof bootstrap?.NavOverflow==='function'&&canOwn(bootstrap.NavOverflow,el)){try{instance=new bootstrap.NavOverflow(el,{moreText:'Továbbiak'});}catch{/* Az egyszerű hivatkozások önállóan működnek. */}}else instance=pluginFor(el,kind,bootstrap);const rec={root,role,kind,marker,target,popoverText,togglerSignature,added,instance,title};rec.release=()=>dispose(el,rec);nodes.set(el,rec);if(instance)activeComponents.set(el,rec);}};
const dispose=(el,rec)=>{if(activeComponents.get(el)===rec)activeComponents.delete(el);try{rec.instance?.dispose();}catch{}if(rec.instance&&rec.kind==='tooltip'&&rec.title!=null&&el.getAttribute('title')===null)el.setAttribute('title',rec.title);for(const cls of rec.added)el.classList.remove(cls);nodes.delete(el);};
const sweep=()=>{for(const [el,rec] of nodes)if(el!==root&&!root.contains(el))dispose(el,rec);};
scan(root);const observer=typeof Observer==='function'?new Observer(records=>{if(stopped)return;const candidates=new Set();for(const record of records){if(record.type==="attributes")candidates.add(record.target);for(const node of record.addedNodes||[])if(node.nodeType===1||node.querySelectorAll)candidates.add(node);}for(const node of candidates){let covered=false;for(let parent=node.parentElement;parent;parent=parent.parentElement){if(candidates.has(parent)){covered=true;break;}if(parent===root)break;}if(!covered||(nodes.has(node)&&!node.getAttribute?.('data-csanadi-component')))scan(node);}sweep();}):null;observer?.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:["data-csanadi-component","data-csanadi-plugin","data-bs-target","data-csanadi-popover","data-bs-attribute","data-bs-value"]});
return {scan,sweep,destroy(){if(stopped)return;stopped=true;observer?.disconnect();for(const [el,rec] of nodes)dispose(el,rec);},get size(){return nodes.size;}};
}
export async function startComponentRegistry(root,{fetcher=globalThis.fetch,loadBootstrap=()=>import('csanadi-bootstrap'),Observer=globalThis.MutationObserver,signal,timeout=8000}={}){
if(!Number.isFinite(timeout)||timeout<=0||timeout>60000)throw Error('Érvénytelen komponensbetöltési időkorlát.');
const controller=new AbortController(),abort=()=>controller.abort(signal?.reason);
if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
const timer=setTimeout(()=>controller.abort(),timeout),wait=(operation,onLate)=>awaitAbortable(operation,controller.signal,onLate);
let response;
try{
response=await wait(()=>fetcher(new URL('../../json/bootstrap-components.json?v='+CONTENT_RELEASE,import.meta.url),{credentials:'same-origin',cache:'no-cache',signal:controller.signal}),late=>cancelBody(late?.body));
if(!response.ok)throw Error('Komponenskonfiguráció nem elérhető.');const config=await wait(()=>response.json());validateComponentConfig(config);
let bootstrap=null;try{bootstrap=await wait(()=>loadBootstrap());}catch(error){controller.signal.throwIfAborted();/* No local Bootstrap copy; native controls remain functional. */}
controller.signal.throwIfAborted();return mountComponentRegistry(root,config,{bootstrap,Observer});
}catch(error){cancelBody(response?.body);throw error;}
finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
