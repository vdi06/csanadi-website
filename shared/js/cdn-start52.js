import { startComponentRegistry } from './bootstrap-runtime52.js?v=5.9';
/** The application must not initialize before both verified CDN resources are ready. */
export async function bootWithCDN({ready,loadBootstrap,onFailure,initialize,startRegistry}) {
  try{if(await ready!==true)return false;}catch{onFailure?.();return false;}
  let bootstrap;
  try { bootstrap=await loadBootstrap();if(!bootstrap||typeof bootstrap.Tooltip!=="function")throw Error("Bootstrap module missing"); }
  catch { onFailure?.();return false; }
  startRegistry?.(bootstrap);
  await initialize();return true;
}
// A page restored from the back-forward cache is still the same application.
export function watchRegistry(win, pending){let closed=false,registry=null;const close=event=>{if(event.persisted)return;closed=true;win.removeEventListener('pagehide',close);registry?.destroy();};win.addEventListener('pagehide',close);return Promise.resolve(pending).then(r=>{if(closed)r.destroy();else registry=r;return r;},e=>{win.removeEventListener('pagehide',close);throw e;});}
if(typeof window!=="undefined"&&typeof document!=="undefined"&&window.csanadiCDNReady){
  const editor=document.getElementById('editor-root');
  const host=location.hostname;
  await bootWithCDN({ready:window.csanadiCDNReady,loadBootstrap:()=>import('csanadi-bootstrap'),onFailure:()=>window.csanadiCDNModuleFailure?.(),
    startRegistry:bootstrap=>{
      if(editor&&(!['localhost','127.0.0.1','[::1]'].includes(host)||!['http:','https:'].includes(location.protocol)))return;
      watchRegistry(window,startComponentRegistry(document.body,{loadBootstrap:async()=>bootstrap})).catch(e=>console.warn('Komponensregiszter:',e.message));
    },initialize:()=>editor?import('../../tools/editor-app.js?v=5.9'):import('./entry.js?v=5.9')});
}
