/* Public startup: pinned CDN pairs, then an explicitly degraded local 5.3.6 pair.
 * No remote code is activated during preflight. Never mix CSS/JS major versions.
 * No automatic reload; once JS activation starts, fail closed on errors/timeouts. */
(function(win,doc){
 'use strict';
 const anchor=doc.currentScript;if(!anchor||win.csanadiCDNReady)return;
 const base=new URL('../../',anchor.src),v='6.0.0-alpha.2';
 const css6='sha384-MKn5NWVBEuQXJE7TSKSgPUmMiSCmVTfCsR+VSSeQpHnoyJQZZFn/kBn+Ht5jZDPQ';
 const js6='sha384-+PW0IDVGGwmpaBQvcXY+W0BcpHpITFB3dSfSoGvDdHtLbrLpSbpGcvtQRM/BJpz+';
 const primary='https://cdn.jsdelivr.net/npm/bootstrap@'+v+'/dist/',mirror='https://unpkg.com/bootstrap@'+v+'/dist/';
 const local=new URL('shared/vendor/bootstrap-5.3.6/',base);
 const sources=[
  {id:'primary',css:primary+'css/bootstrap.min.css',js:primary+'js/bootstrap.bundle.min.js',cssSRI:css6,jsSRI:js6,module:'csanadi-bootstrap'},
  {id:'mirror',css:mirror+'css/bootstrap.min.css',js:mirror+'js/bootstrap.bundle.min.js',cssSRI:css6,jsSRI:js6,module:'csanadi-bootstrap-fallback'},
  {id:'local',css:new URL('bootstrap.min.css?v=5.9.113',local).href,js:new URL('bootstrap.bundle.min.js?v=5.9.113',local).href,cssSRI:'sha384-4Q6Gf2aSP4eDXB8Miphtr37CMZZQ5oXLH2yaXMJ2w8e2ZtHTl7GptT4jmndRuHDT',jsSRI:'sha384-j1CDi7MgGQ12Z7Qab0qlWQ/Qqz24Gc6BM0thvEMVjHnfYGF0rmFCozFSxQBxwHKO',module:null}
 ];
 let redirected=false,closed=false;
 const life=new AbortController();
 function redirect(reason){if(redirected||closed)return;redirected=true;const u=new URL('offline.html',base);u.hash=new URLSearchParams({entry:'site',route:win.location.hash.slice(0,2048),reason}).toString();win.location.replace(u.href);}
 win.csanadiCDNModuleFailure=()=>redirect('js');win.csanadiAppModuleFailure=()=>redirect('app');
 const close=e=>{if(!e.persisted){closed=true;life.abort();win.removeEventListener('pagehide',close);}};win.addEventListener('pagehide',close);
 const localOnly=new URL(win.location.href).searchParams.get('bootstrap')==='local'||win.navigator?.onLine===false;
 function timed(work,ms){const controller=new AbortController();const abort=()=>controller.abort();if(life.signal.aborted)abort();else life.signal.addEventListener('abort',abort,{once:true});let timer;const stop=new Promise((_,reject)=>{controller.signal.addEventListener('abort',()=>reject(Error('timeout or cancelled')),{once:true});if(controller.signal.aborted)reject(Error('cancelled'));});timer=win.setTimeout(abort,ms);return Promise.race([Promise.resolve().then(()=>{controller.signal.throwIfAborted();return work(controller.signal);}),stop]).finally(()=>{win.clearTimeout(timer);life.signal.removeEventListener('abort',abort);controller.abort();});}
 async function verify(url,integrity,signal){const response=await win.fetch(url,{integrity,signal,credentials:'same-origin',mode:'cors',cache:'default'});if(!response.ok||response.type==='opaque')throw Error('resource unavailable');const reader=response.body?.getReader();if(!reader)throw Error('missing body');let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1500000){void reader.cancel().catch(()=>{});throw Error('invalid size');}}}finally{reader.releaseLock();}if(!size)throw Error('empty body');}
 function resource(source,kind,signal){return new Promise((resolve,reject)=>{
  const css=kind==='css',node=doc.createElement(css?'link':'script');node.id='csanadi-bootstrap-'+kind;node.integrity=css?source.cssSRI:source.jsSRI;node.crossOrigin='anonymous';
  if(css){node.rel='stylesheet';node.href=source.css;}else{if(source.module)node.type='module';node.src=source.js;}
  let done=false;const settle=(ok,why)=>{if(done)return;done=true;signal.removeEventListener('abort',cancel);node.onload=node.onerror=null;if(ok)resolve(node);else{node.remove();reject(Error(why));}};const cancel=()=>settle(false,'timeout');node.onload=()=>settle(true);node.onerror=()=>settle(false,'load error');
  if(signal.aborted){cancel();return;}signal.addEventListener('abort',cancel,{once:true});if(css)anchor.before(node);else doc.head.append(node);
 });}
 function status(source){doc.documentElement.dataset.bootstrapSource=source.id;doc.documentElement.dataset.bootstrapVersion=source.module?v:'5.3.6';if(source.id!=='local')return;const show=()=>{const el=doc.getElementById('bootstrap-status87');if(el)el.hidden=false;};if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',show,{once:true});else show();}
 win.csanadiCDNReady=(async()=>{
  for(const source of localOnly?sources.slice(2):sources){
   if(closed)return false;
   // Both bytes must be retrievable with SRI before activating either JS bundle.
   try{await timed(signal=>Promise.all([verify(source.css,source.cssSRI,signal),verify(source.js,source.jsSRI,signal)]),source.id==='local'?2000:2200);}catch{continue;}
   let style;try{style=await timed(signal=>resource(source,'css',signal),1800);}catch{continue;}
   try{
    await timed(signal=>resource(source,'js',signal),3000);
    const api=source.module?await timed(()=>source.id==='primary'?import('csanadi-bootstrap'):import('csanadi-bootstrap-fallback'),1000):win.bootstrap;
    if(!api||typeof api.Tooltip!=='function'||(!source.module&&api.Tooltip.VERSION!=='5.3.6'))throw Error('invalid API');
    win.csanadiBootstrap87=api;win.csanadiBootstrapMirror=source.id==='mirror';status(source);return true;
   }catch{style?.remove();redirect('js');return false;} // a partially executed bundle must not be followed by another major version
  }
  redirect(localOnly?'local-only':'local');return false;
 })();
})(window,document);
