/** Register only on the public entry, in a secure context; failure is non-blocking. */
export async function registerOfflineWorker({nav=globalThis.navigator,secure=globalThis.isSecureContext,location=globalThis.location}={}){
 try{if(!secure||!location||!['https:','http:'].includes(location.protocol))return null;
 const worker=nav?.serviceWorker;if(!worker)return null;return await worker.register(new URL('../../sw.js',import.meta.url),{type:'module',updateViaCache:'none'});}catch{return null;}
}
export function requestOfflineRecovery(nav=globalThis.navigator){try{const controller=nav?.serviceWorker?.controller;if(!controller)return false;controller.postMessage({type:'csanadi-offline-recover'});return true;}catch{return false;}}
/** Recover on reconnect, first controller acquisition, and bfcache restoration.
 * The worker coalesces requests from simultaneous tabs. */
export function bindOfflineRecovery(win,nav){
 const recover=()=>{if(nav?.onLine!==false)requestOfflineRecovery(nav);};
 const restored=event=>{if(event.persisted)recover();};
 const worker=nav?.serviceWorker;
 win.addEventListener('online',recover);win.addEventListener('pageshow',restored);
 worker?.addEventListener?.('controllerchange',recover);
 return ()=>{win.removeEventListener('online',recover);win.removeEventListener('pageshow',restored);worker?.removeEventListener?.('controllerchange',recover);};
}
if(typeof window!=='undefined'&&typeof document!=='undefined'){bindOfflineRecovery(window,globalThis.navigator);void registerOfflineWorker();}
