import {element as el} from '../dom.js?v=5.9.113';
/** Geometry is clamped to the available viewport; no hidden off-screen close button. */
export function clampWindow(rect,viewport,margin=8){
 const finite=(v,f)=>Number.isFinite(v)?v:f;const vw=Math.max(1,finite(viewport?.width,1)),vh=Math.max(1,finite(viewport?.height,1));const inset=Math.max(0,Math.floor(finite(margin,8))),mx=Math.min(inset,Math.floor((vw-1)/2)),my=Math.min(inset,Math.floor((vh-1)/2));
 const w=Math.min(vw-2*mx,Math.max(Math.min(300,vw-2*mx),finite(rect?.width,vw*.8))),h=Math.min(vh-2*my,Math.max(Math.min(180,vh-2*my),finite(rect?.height,vh*.8)));
 return {width:Math.round(w),height:Math.round(h),left:Math.round(Math.max(mx,Math.min(vw-mx-w,finite(rect?.left,(vw-w)/2)))),top:Math.round(Math.max(my,Math.min(vh-my-h,finite(rect?.top,(vh-h)/2))))};
}
const memory=new Map();
const button=(text,label)=>el('button',{className:'adaptive-control window-tool30',text,attributes:{type:'button','aria-label':label}});
export function attachWindowTools(dialog,toolbar,{kind='content',resizable=false}={}){
 const full=button('Teljes képernyő','Ablak teljes képernyős nézete'),reset=button('Ablak alapmérete','Ablak méretének és helyének visszaállítása'),move=button('Mozgatás','Ablak mozgatása nyílbillentyűkkel vagy húzással');
 const size=el('select',{className:'window-tool30',attributes:{'aria-label':'Ablak mérete'}},...Object.entries({compact:'Kompakt',normal:'Normál',wide:'Tágas'}).map(([value,text])=>el('option',{text,attributes:{value}})));
 const tools=el('div',{className:'window-tools30 utility-actions'},full,...(resizable?[size,move,reset]:[]));toolbar.append(tools);
 let state=memory.get(kind)||{full:false,geometry:null,size:'normal'},drag=null,destroyed=false;
 const viewport=()=>({width:window.innerWidth,height:window.innerHeight});
 const desktop=()=>document.documentElement.dataset.renderer==='desktop'&&window.innerWidth>=680&&window.innerHeight>=320;
 function save(){memory.set(kind,{...state,geometry:state.geometry&&{...state.geometry}});}
 function apply(){if(destroyed)return;const wide=desktop();dialog.dataset.windowFull30=String(state.full);full.textContent=state.full?'Ablaknézet':'Teljes képernyő';full.setAttribute('aria-pressed',String(state.full));size.hidden=move.hidden=reset.hidden=!wide||state.full;size.value=state.size;
  if(!state.full&&wide&&resizable&&state.geometry){const r=clampWindow(state.geometry,viewport());state={...state,geometry:r};dialog.dataset.windowGeometry30='true';for(const [k,v] of Object.entries(r))dialog.style.setProperty('--window-'+k,v+'px');}
  else{delete dialog.dataset.windowGeometry30;for(const k of ['width','height','left','top'])dialog.style.removeProperty('--window-'+k);}save();
 }
 const live=()=>!destroyed&&dialog.open&&dialog.isConnected;
 const resizeLive=()=>live()&&resizable&&desktop()&&!state.full;
 function current(){const r=dialog.getBoundingClientRect();return clampWindow({width:r.width,height:r.height,left:r.left,top:r.top},viewport());}
 function shift(dx,dy){if(!resizeLive())return;const r=state.geometry||current();state={...state,geometry:clampWindow({...r,left:r.left+dx,top:r.top+dy},viewport())};apply();}
 full.addEventListener('click',()=>{if(!live())return;drag=null;state={...state,full:!state.full};apply();});
 size.addEventListener('change',()=>{if(!resizeLive())return;const v=viewport(),factor={compact:.58,normal:.74,wide:.94}[size.value];if(!factor)return;state={...state,size:size.value,geometry:clampWindow({width:v.width*factor,height:v.height*(size.value==='wide'?.88:.75)},v)};apply();});
 reset.addEventListener('click',()=>{if(!resizeLive())return;drag=null;state={full:false,geometry:null,size:'normal'};apply();});
 move.addEventListener('keydown',e=>{const deltas={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]};if(resizeLive()&&deltas[e.key]){e.preventDefault();e.stopPropagation();shift(...deltas[e.key]);}});
 move.addEventListener('pointerdown',e=>{if(e.button!==0||!resizeLive())return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,r:state.geometry||current()};move.setPointerCapture?.(e.pointerId);});
 move.addEventListener('pointermove',e=>{if(!resizeLive()||drag?.id!==e.pointerId)return;state={...state,geometry:clampWindow({...drag.r,left:drag.r.left+e.clientX-drag.x,top:drag.r.top+e.clientY-drag.y},viewport())};apply();});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])move.addEventListener(name,()=>drag=null);
 const clearDrag=()=>{drag=null;};const resize=()=>{if(live()){if(!resizeLive())clearDrag();apply();}};dialog.addEventListener('close',clearDrag);window.addEventListener('resize',resize);apply();
 return {apply,destroy(){if(destroyed)return;destroyed=true;clearDrag();dialog.removeEventListener('close',clearDrag);window.removeEventListener('resize',resize);tools.remove();}};
}
