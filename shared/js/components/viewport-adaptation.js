import {createCompanionNavigator} from './companion-navigator.js?v=5.9.113';
import {element as el} from '../dom.js?v=5.9.113';
export function viewportState({width,height,visualHeight,visualWidth,scale=1,editing=false,segments=[]}){
 const positive=(n,fallback)=>Number.isFinite(n)&&n>0?n:fallback; width=positive(width,1);height=positive(height,1);visualWidth=positive(visualWidth,width);visualHeight=positive(visualHeight,height);
 const keyboard=editing&&Math.abs(scale-1)<.05&&height-visualHeight>=120&&visualHeight<height*.8;
 const validPair=Array.isArray(segments)&&segments.length===2&&segments.every(s=>s&&Number.isFinite(s.width)&&Number.isFinite(s.height)&&Number.isFinite(s.left)&&Number.isFinite(s.top)&&s.width>0&&s.height>0);
 const horizontal=validPair&&(()=>{const [a,b]=segments;return a.left+a.width<=b.left||b.left+b.width<=a.left;})();
 const vertical=validPair&&(()=>{const [a,b]=segments;return a.top+a.height<=b.top||b.top+b.height<=a.top;})();
 const split=horizontal||vertical;
 return {keyboard,visibleHeight:Math.max(1,Math.min(height,visualHeight||height)),visibleWidth:Math.max(1,Math.min(width,visualWidth||width)),segmented:split,segmentAxis:split?(horizontal?'horizontal':'vertical'):'none',segmentWidth:split?Math.min(...segments.map(s=>s.width)):width};
}
export function mountViewportAdaptation(root,config){
 const html=document.documentElement,v=window.visualViewport;let frame=0,compact=false,companion=null,navigatorPanel=null,disposed=false;
 const removeCompanion=()=>{navigatorPanel?.destroyCompanion();navigatorPanel=null;companion?.remove();companion=null;};
 function updateCompanion(state,segments){
  const main=root.querySelector('main');const pair=state.segmentAxis==='horizontal'?[...segments].sort((a,b)=>a.left-b.left):[];const right=pair[1];const usable=main&&right&&right.width>=220&&right.height>=160&&right.left>=0&&right.left+right.width<=innerWidth+2;
  if(!usable){removeCompanion();return;}
  if(!companion){companion=el('aside',{className:'segment-companion',attributes:{'aria-label':'Második kijelzőpanel'}},el('h2',{text:'Gyorselérés'}),el('p',{text:'A fő tartalom az első kijelzőpanelen marad.'}),el('nav',{},...[["Kezdőlap","#/kezdolap"],["Órarend","#/oldal/information-timetable"],["Naptár","#/oldal/news-calendar"],["Dokumentumok","#/oldal/information-documents"],["Kapcsolat","#/oldal/information-contact"]].map(([text,href])=>el('a',{text,attributes:{href}}))));if(config&&!config.gateOnly){navigatorPanel=createCompanionNavigator(config);companion.append(navigatorPanel);}root.append(companion);}
  companion.style.setProperty('--segment-left',Math.round(right.left)+'px');companion.style.setProperty('--segment-top',Math.round(Math.max(0,right.top||0))+'px');companion.style.setProperty('--segment-panel-width',Math.round(right.width)+'px');companion.style.setProperty('--segment-panel-height',Math.round(Math.min(right.height,state.visibleHeight))+'px');navigatorPanel?.resumeCompanion?.();
 }
 function update(){frame=0;if(disposed)return;let segments=[];try{segments=Array.from(v?.segments||window.getWindowSegments?.()||[]);}catch{}
 const active=document.activeElement,editing=!!active?.matches('input:not([type=button]):not([type=checkbox]):not([type=radio]):not([type=file]),textarea,[contenteditable=true]');
 const state=viewportState({width:innerWidth,height:innerHeight,visualHeight:v?.height||innerHeight,visualWidth:v?.width||innerWidth,scale:v?.scale||1,editing,segments});
 html.dataset.virtualKeyboard=String(state.keyboard);html.dataset.viewportSegments=state.segmentAxis;html.dataset.fullscreen=String(!!document.fullscreenElement);updateCompanion(state,segments);
 html.style.setProperty('--visible-height',Math.round(state.visibleHeight)+'px');html.style.setProperty('--segment-width',Math.round(state.segmentWidth)+'px');
 // Use hysteresis, so a change in the header height cannot oscillate the state.
 if(scrollY>160)compact=true;else if(scrollY<72)compact=false;html.dataset.compactHeader=String(compact);
 }
 function schedule(){if(!disposed&&!frame)frame=requestAnimationFrame(update);}
 const listeners=[[window,'resize'],[window,'scroll'],[document,'focusin'],[document,'focusout'],[document,'fullscreenchange'],[window,'orientationchange']];if(v)listeners.push([v,'resize'],[v,'scroll']);
 const registered=[];
 const destroy=()=>{if(disposed)return;disposed=true;for(const [target,event] of registered)target.removeEventListener(event,schedule);if(frame)cancelAnimationFrame(frame);frame=0;removeCompanion();delete html.dataset.fullscreen;delete html.dataset.virtualKeyboard;delete html.dataset.viewportSegments;delete html.dataset.compactHeader;html.style.removeProperty('--visible-height');html.style.removeProperty('--segment-width');};
 try{for(const [target,event] of listeners){target.addEventListener(event,schedule,{passive:true});registered.push([target,event]);}update();}catch(error){try{destroy();}catch{/* Az eredeti inicializálási hiba marad. */}throw error;}
 return destroy;
}
