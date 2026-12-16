/** 2.96 – Kártyasorok középre rendezése, az eredeti grid és DOM-sorrend megtartásával. */
export const collectionSelectors = [".personal-widget-grid", ".center-grid", ".school-news-page-grid", ".home-news-grid", ".mobile-page-cards", ".desktop-page-cards", ".mobile-page-gallery-grid", ".desktop-page-gallery-grid", ".mobile-feature-event-list", ".desktop-feature-event-list", ".mobile-feature-sport-list", ".mobile-admission-events", ".mobile-document-list", ".desktop-document-grid", ".desktop-media-grid", ".mobile-media-grid", ".mobile-successes-grid", ".desktop-successes-grid", ".desktop-archive-grid", ".desktop-search-results", ".mobile-search-results", ".mobile-search-quick-list", ".mobile-compass-sub-grid", ".desktop-info-quick", ".mobile-info-shortcuts", ".desktop-info-bell-grid", ".desktop-feature-compare", ".desktop-feature-pillar-grid", ".desktop-feature-sport-grid", ".desktop-feature-facilities", ".desktop-feature-gallery", ".media-premium-grid", ".content-grid", ".content-metrics", ".activity-number-grid", ".home-data-row", ".wayfinding-results", ".center-page-tiles", ".center-links", ".home-carousel-tabs", ".tablet-quick-nav", ".desktop-calendar-months", ".admission-stats", ".desktop-timetable-bells", ".mobile-timetable-days", ".content-related>div", ".wayfinding-side .wayfinding-list", ".wayfinding-siblings .wayfinding-list", ".tablet-section-menu nav", ".adaptive-settings-grid", ".data-table30-cards", ".route-not-found-grid", ".layout-sample-grid", ".home-data-detail-list", ".numbers-history-list", ".campus95-guide-list", ".mobile-page-time-list", ".tablet103-cards"];

/** A sor két szélét a rendelkezésre álló tartalmi sáv közepéhez igazítjuk. */
export function centerOffset(left,right,start,end){
if(![left,right,start,end].every(Number.isFinite)||right<=left||end<=start||right-left>end-start+1)return 0;
const dx=(start+end-left-right)/2;
return Math.abs(dx)<1?0:Math.round(dx*100)/100;
}
export function mountCenteredCollections(root=document.body, selectors=collectionSelectors){
const selector=selectors.join(','); if(!selector)return ()=>{};
const offsets=new WeakMap(),observed=new Set(),managed=new Set();let frame=0,stopped=false;
const clear=node=>{if(offsets.has(node)){node.style.removeProperty('--collection-center-x');node.removeAttribute('data-centered-item');offsets.delete(node);managed.delete(node);}};
const schedule=()=>{if(!stopped&&!frame)frame=requestAnimationFrame(run);};
const resize=typeof ResizeObserver==='function'?new ResizeObserver(schedule):{observe(){},unobserve(){},disconnect(){}};
function run(){
frame=0;if(stopped)return;
const grids=[...root.querySelectorAll(selector)];const current=new Set(grids);
for(const old of observed)if(!current.has(old)){resize.unobserve(old);observed.delete(old);}
// Read all geometry before writing, avoiding per-item forced reflow.
const writes=[],currentChildren=new Set();
for(const grid of grids){
if(!observed.has(grid)){resize.observe(grid);observed.add(grid);}
const style=getComputedStyle(grid),bounds=grid.getBoundingClientRect();
const children=[...grid.children];for(const child of children)currentChildren.add(child);
if(!bounds.width||!bounds.height||!['grid','inline-grid'].includes(style.display)||style.gridAutoFlow.includes('column')){for(const child of children)if(offsets.has(child))writes.push([child,0]);continue;}
const start=bounds.left+(parseFloat(style.borderLeftWidth)||0)+(parseFloat(style.paddingLeft)||0);
const end=bounds.right-(parseFloat(style.borderRightWidth)||0)-(parseFloat(style.paddingRight)||0);
const rows=[];
for(const node of children){
// Skip invisible and out-of-flow nodes before reading layout geometry.
if(node.hidden){if(offsets.has(node))writes.push([node,0]);continue;}
const cs=getComputedStyle(node);
if(cs.display==='none'||cs.position==='absolute'||cs.position==='fixed'){if(offsets.has(node))writes.push([node,0]);continue;}
const b=node.getBoundingClientRect();
if(!b.width||!b.height){if(offsets.has(node))writes.push([node,0]);continue;}
const previous=offsets.get(node)||0,box={node,left:b.left-previous,right:b.right-previous,top:b.top,bottom:b.bottom};
// Külön sorok nem fedik egymást; a soron belüli eltérő magasság megengedett.
let row=rows.find(r=>box.top<r.bottom-1&&box.bottom>r.top+1);
if(!row){row={top:box.top,bottom:box.bottom,left:box.left,right:box.right,items:[]};rows.push(row);}else{row.top=Math.min(row.top,box.top);row.bottom=Math.max(row.bottom,box.bottom);row.left=Math.min(row.left,box.left);row.right=Math.max(row.right,box.right);}
row.items.push(box.node);
}
for(const row of rows){const dx=centerOffset(row.left,row.right,start,end);for(const node of row.items)writes.push([node,dx]);}
}
for(const node of managed)if(!currentChildren.has(node))clear(node);
for(const [node,dx] of writes){if(dx){if(offsets.get(node)===dx)continue;offsets.set(node,dx);managed.add(node);node.style.setProperty('--collection-center-x',`${dx}px`);node.setAttribute('data-centered-item','');}else clear(node);}
}
const cleanStyle=s=>(s||'').replace(/--collection-center-x\s*:[^;]+;?/g,'').trim();
const relevant=record=>{
const target=record.target;
if(record.type==='attributes'&&record.attributeName==='style'&&cleanStyle(record.oldValue)===cleanStyle(target.getAttribute('style')))return false;
if(target.nodeType===1&&target.closest(selector))return true;
if(record.type==='childList')return [...record.addedNodes,...record.removedNodes].some(n=>n.nodeType===1&&(n.matches(selector)||n.querySelector(selector)));
return target.nodeType===1&&!!target.querySelector(selector);
};
const mutation=typeof MutationObserver==='function'?new MutationObserver(records=>{if(records.some(relevant))schedule();}):{observe(){},disconnect(){}};
mutation.observe(root,{childList:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['class','hidden','open','aria-hidden','data-view','data-widget-size','style']});
mutation.observe(document.documentElement,{attributes:true,attributeFilter:['data-layout-family','data-layout-profile','data-layout-presentation-orientation','data-site-theme','data-bs-theme']});
window.addEventListener('resize',schedule);document.addEventListener('toggle',schedule,true);document.addEventListener('load',schedule,true);document.fonts?.ready?.then(schedule).catch(()=>{});schedule();
return ()=>{stopped=true;cancelAnimationFrame(frame);mutation.disconnect();resize.disconnect();window.removeEventListener('resize',schedule);document.removeEventListener('toggle',schedule,true);document.removeEventListener('load',schedule,true);for(const node of managed)clear(node);};
}
