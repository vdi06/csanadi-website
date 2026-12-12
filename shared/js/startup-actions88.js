/* Explicit, same-origin startup recovery choices; never navigate automatically. */
export function startupDestination(href, mode){
 const current=new URL(href);if(!['http:','https:'].includes(current.protocol))return null;
 const dest=new URL('./index.html',current);if(mode==='local')dest.searchParams.set('bootstrap','local');else if(mode!=='normal')return null;
 if(current.hash.length<=2049)dest.hash=current.hash;return dest.href;
}
export function bindStartupActions(doc,win){
 const update=()=>{for(const a of doc.querySelectorAll('[data-startup88]')){const url=startupDestination(win.location.href,a.dataset.startup88);if(url)a.href=url;}
 const forced=new URL(win.location.href).searchParams.get('bootstrap')==='local';const link=doc.getElementById('startupLocal88');if(link)link.hidden=forced;};
 update();win.addEventListener('hashchange',update);
}
if(typeof document!=='undefined'&&typeof window!=='undefined')bindStartupActions(document,window);
