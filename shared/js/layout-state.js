import {captureComponents,restoreComponents} from "./state/component-state.js?v=4.0-r11";
/** Structural switching: never discard a live, opaque component's state. */
let dirty=false, reason='initial', swaps=0, deferred=0;
const normalized=s=>String(s||'').replace(/\b(?:desktop|mobile|tablet)-/g,'');
const visible=e=>e.getClientRects().length>0&&!e.closest('[hidden],[inert],[aria-hidden=true]')&&getComputedStyle(e).visibility!=='hidden';
const semantic=e=>[e.tagName,normalized(e.id),normalized(e.getAttribute('aria-label')),e.getAttribute('data-panel-type')||'',normalized(e.className),e.textContent?.trim().slice(0,100)||'',e.dataset?.sectionKey||e.dataset?.navSection||''];
export function resetSwitchState(){dirty=false;reason='route';}
export function trackLiveState(root){const track=e=>{if(!e.isTrusted)return;const t=e.target;if(!(t instanceof Element))return;if(t.closest('.adaptive-settings,.adaptive-settings-trigger,.shell-theme-toggle,.home-carousel-tab,.page-activity,.skip-to-content,.wayfinding-bar,.wayfinding-trail,.wayfinding-end,.wayfinding-dialog,[data-adaptive-state]'))return;if((t.closest('main,footer,[role=dialog],dialog')&&t.closest('button,a,input,select,textarea,summary,[role=button]'))||e.type==='input'||e.type==='change')dirty=true;};for(const type of ['click','input','change'])root.addEventListener(type,track,true);return ()=>{for(const type of ['click','input','change'])root.removeEventListener(type,track,true);};}
export function switchBlocked(root,route){if(route==='gate')return 'Kapu animációja';if([...document.querySelectorAll('dialog[open],[role=dialog][aria-modal=true]')].some(e=>visible(e)&&!(e.matches('.document-reader,.media-dialog,.desktop-search-dialog,.mobile-search-dialog')&&e.closest('[data-adaptive-state]'))))return 'Megnyitott párbeszédablak';if(root.querySelector('[aria-expanded=true].desktop-crest-toggle,[aria-expanded=true].mobile-crest-toggle'))return 'Nyitott navigáció';if([...root.querySelectorAll('[data-adaptive-state]')].some(e=>e.adaptiveCanSwitch?.()===false))return 'Aktív, csak a jelenlegi nézetben elérhető funkció';if(dirty)return 'Megkezdett, nem exportálható komponensművelet';return '';}
export function noteDeferred(why){reason=why;deferred++;}
export function switchDiagnostics(){return {structuralSwaps:swaps,deferredSwaps:deferred,structuralStatus:reason};}
export function captureState(root){const active=document.activeElement;const focus=active&&root.contains(active)?semantic(active):null;const main=root.querySelector('main');const landmarks=[...main?.querySelectorAll('h1,h2,h3,[data-activity],.home-feature-carousel,.home-data-strip')||[]].filter(visible);const candidates=landmarks.filter(e=>e.getBoundingClientRect().top<=Math.min(240,innerHeight/3));const anchor=candidates.at(-1);const tab=root.querySelector('.home-carousel-tab[aria-selected=true]');const index=tab?[...root.querySelectorAll('.home-carousel-tab')].indexOf(tab):0;const components=captureComponents(root);const expanded=[...root.querySelectorAll('main details')].filter(e=>e.open&&!e.closest('[data-adaptive-state],.page-activity')).map(e=>e.querySelector('summary')?.textContent?.trim()).filter(Boolean);return {components,expanded,focus,anchor:anchor?semantic(anchor):null,offset:anchor?.getBoundingClientRect().top||0,y:scrollY,index,activity:root.querySelector('.page-activity'),carousel:root.querySelector('.home-feature-carousel')?.adaptiveSnapshot?.()};}
/** Stable section IDs survive both translated titles and renderer-specific markup. */
export function bestSemanticMatch(keys,key){
 if(!key)return -1;
 if(key[6]){const stable=keys.findIndex(x=>x[6]===key[6]);if(stable>=0)return stable;return -1;}
 const compatible=x=>x[0]===key[0];
 const predicates=[x=>key[1]&&x[1]===key[1],x=>key[2]&&x[2]===key[2],x=>key[3]&&x[3]===key[3]&&x[5]===key[5],x=>key[5]&&x[5]===key[5]];
 for(const predicate of predicates){const i=keys.findIndex(x=>compatible(x)&&predicate(x));if(i>=0)return i;}
 // A shared class by itself is not a unique control identity.
 const matches=keys.map((x,i)=>compatible(x)&&key[4]&&x[4]===key[4]?i:-1).filter(i=>i>=0);return matches.length===1?matches[0]:-1;
}
function match(nodes,key){const candidates=[...nodes].filter(visible),index=bestSemanticMatch(candidates.map(semantic),key);return index>=0?candidates[index]:null;}

export function restoreState(root,s){if(s.activity){const fresh=root.querySelector('.page-activity');if(fresh&&fresh.dataset.activity===s.activity.dataset.activity){const platform=document.documentElement.dataset.platform;s.activity.classList.remove('activity-mobile','activity-desktop');s.activity.classList.add('activity-'+platform);fresh.replaceWith(s.activity);}}
restoreComponents(root,s.components);
for(const detail of root.querySelectorAll('main details')){if(!detail.closest('[data-adaptive-state],.page-activity')&&s.expanded?.includes(detail.querySelector('summary')?.textContent?.trim()))detail.open=true;}
const carousel=root.querySelector('.home-feature-carousel');if(carousel?.adaptiveRestore)carousel.adaptiveRestore(s.carousel||{index:s.index});else if(s.index)root.querySelectorAll('.home-carousel-tab')[s.index]?.click();
const anchor=match(root.querySelectorAll('main h1,main h2,main h3,[data-activity],.home-feature-carousel,.home-data-strip'),s.anchor);window.scrollTo({top:Math.max(0,anchor?scrollY+anchor.getBoundingClientRect().top-s.offset:s.y),behavior:'instant'});const focus=match(root.querySelectorAll('button,a,input,select,textarea,summary,[tabindex]'),s.focus);if(focus)focus.focus({preventScroll:true});swaps++;reason='Szerkezeti váltás, állapot visszaállítva';}
