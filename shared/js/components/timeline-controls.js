import {element as el} from '../dom.js?v=5.9.104';
export const ZOOM_LEVELS=Object.freeze([100,125,150,175,200]);
export function timelineZoom(value){const n=Number(value);return ZOOM_LEVELS.includes(n)?n:100;}
export function addTimelineControls(list,label,{minimum=170}={}){
 let zoom=100;list.tabIndex=0;list.setAttribute('aria-label',label+' – vízszintesen görgethető');list.classList.add('timeline-scroll-280');
 const live=()=>list.isConnected&&!list.closest('[hidden],details:not([open]),dialog:not([open])');
 const status=el('span',{className:'timeline-status-280',attributes:{role:'status'},text:'100%'});
 const button=(text,name,fn)=>{const b=el('button',{className:'numbers-detail-button',text,attributes:{type:'button','aria-label':name}});b.addEventListener('click',()=>{if(live()&&b.isConnected&&!b.disabled)fn();});return b;};
 const scale=el('select',{className:'form-control',attributes:{'aria-label':label+' nagyítása'}},...ZOOM_LEVELS.map(v=>el('option',{text:v+'%',attributes:{value:v}})));
 function apply(value){zoom=timelineZoom(value);scale.value=String(zoom);list.style.setProperty('--timeline-min',Math.round(minimum*zoom/100)+'px');status.textContent=zoom+'%';}
 function slide(direction){if(!live())return;const item=list.firstElementChild,step=Math.max(list.clientWidth*.8,(item?.getBoundingClientRect().width||0)+16,100);const left=Math.max(0,Math.min(list.scrollWidth-list.clientWidth,list.scrollLeft+direction*step));if(!Number.isFinite(left))return;if(typeof list.scrollTo==='function')list.scrollTo({left,behavior:'instant'});else list.scrollLeft=left;}
 scale.addEventListener('change',()=>{if(live()&&scale.isConnected&&!scale.disabled)apply(scale.value);});list.addEventListener('keydown',e=>{if(!live()||e.target!==list||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();slide(e.key==='ArrowRight'?1:-1);}else if(e.key==='Home'||e.key==='End'){e.preventDefault();list.scrollLeft=e.key==='Home'?0:list.scrollWidth;}});
 const controls=el('div',{className:'timeline-tools-280'},button('‹','Korábbi események – '+label,()=>slide(-1)),el('label',{},el('span',{text:'Nagyítás'}),scale),status,button('›','Későbbi események – '+label,()=>slide(1)),button('Alaphelyzet','Idővonal nagyításának visszaállítása – '+label,()=>{apply(100);list.scrollLeft=0;}));
 apply(100);return {controls,list,getZoom:()=>zoom,setZoom:apply};
}
