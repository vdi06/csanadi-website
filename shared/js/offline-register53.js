/** Register only on the public entry, in a secure context; failure is non-blocking. */
export async function registerOfflineWorker({nav=globalThis.navigator,secure=globalThis.isSecureContext,location=globalThis.location}={}){
 try{if(!secure||!location||!['https:','http:'].includes(location.protocol))return null;
 const worker=nav?.serviceWorker;if(!worker)return null;return await worker.register(new URL('../../sw.js',import.meta.url),{type:'module',updateViaCache:'none'});}catch{return null;}
}
if(typeof window!=='undefined'&&typeof document!=='undefined')void registerOfflineWorker();
