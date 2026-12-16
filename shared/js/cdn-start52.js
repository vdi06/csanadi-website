import {awaitAbortable} from './data/json-transport.js?v=5.9.123';
import { startComponentRegistry } from './bootstrap-runtime52.js?v=5.9.123';
/** The application must not initialize before both verified CDN resources are ready. */
export async function bootWithCDN({ready,loadBootstrap,onFailure,onAppFailure=onFailure,initialize,startRegistry,signal,timeout=15000}) {
  if(!Number.isFinite(timeout)||timeout<=0||timeout>60000)throw Error('Érvénytelen CDN-időkorlát.');
  const controller=new AbortController(),abort=()=>controller.abort(signal?.reason);
  if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(()=>controller.abort(),timeout);
  let bootstrap;
  try {
    if(await awaitAbortable(()=>ready,controller.signal)!==true)return false;
    bootstrap=await awaitAbortable(loadBootstrap,controller.signal);
    controller.signal.throwIfAborted();
    if(!bootstrap||typeof bootstrap.Tooltip!=="function")throw Error("Bootstrap module missing");
  }catch{if(!signal?.aborted)onFailure?.();return false;}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
  if(signal?.aborted)return false;
  // Local module evaluation has its own budget. A rejected or stalled import
  // must not leave the full-screen loading presentation on screen indefinitely.
  const appController=new AbortController(),cancelApp=()=>appController.abort(signal?.reason);
  if(signal?.aborted)cancelApp();else signal?.addEventListener('abort',cancelApp,{once:true});
  const appTimer=setTimeout(()=>appController.abort(),timeout);
  try {
    appController.signal.throwIfAborted();
    startRegistry?.(bootstrap);
    appController.signal.throwIfAborted();
    await awaitAbortable(initialize,appController.signal);
    return !appController.signal.aborted;
  }catch{if(!signal?.aborted)onAppFailure?.();return false;}
  finally{clearTimeout(appTimer);signal?.removeEventListener('abort',cancelApp);}
}
// A page restored from the back-forward cache is still the same application.
export function watchRegistry(win, pending,controller){let closed=false,registry=null;const close=event=>{if(event.persisted)return;closed=true;win.removeEventListener('pagehide',close);controller?.abort();registry?.destroy();};win.addEventListener('pagehide',close);return Promise.resolve(pending).then(r=>{if(closed)r.destroy();else registry=r;return r;},e=>{win.removeEventListener('pagehide',close);throw e;});}
if(typeof window!=="undefined"&&typeof document!=="undefined"&&window.csanadiCDNReady){
  const editor=document.getElementById('editor-root');
  const host=location.hostname;
  const bootController=new AbortController();
  const cancelBoot=event=>{if(!event.persisted)bootController.abort();};
  window.addEventListener('pagehide',cancelBoot);
  try{await bootWithCDN({signal:bootController.signal,ready:window.csanadiCDNReady,timeout:editor?15000:25000,loadBootstrap:()=>window.csanadiBootstrap87|| (window.csanadiBootstrapMirror?import('csanadi-bootstrap-fallback'):import('csanadi-bootstrap')),onFailure:()=>window.csanadiCDNModuleFailure?.(),onAppFailure:()=>window.csanadiAppModuleFailure?.(),
    startRegistry:bootstrap=>{
      if(editor&&(!['localhost','127.0.0.1','[::1]'].includes(host)||!['http:','https:'].includes(location.protocol)))return;
      const controller=new AbortController();
      watchRegistry(window,startComponentRegistry(document.body,{loadBootstrap:async()=>bootstrap,signal:controller.signal}),controller).catch(e=>{if(!controller.signal.aborted)console.warn('Komponensregiszter:',e.message);});
    },initialize:()=>editor?import('../../tools/editor-app.js?v=5.9.123'):import('./entry.js?v=5.9.123')});}finally{window.removeEventListener('pagehide',cancelBoot);}
}
