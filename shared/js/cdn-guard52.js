/* CDN-only startup gate. Install before either external resource is parsed. */
(function (win, doc) {
  'use strict';
  const script = doc.currentScript;
  if (!script || win.csanadiCDNReady) return;
  const base = new URL('../../', script.src);
  const editor = script.getAttribute('data-entry') === 'editor';
  const required = new Set(['csanadi-bootstrap-css', 'csanadi-bootstrap-js']);
  const seen = new Set(), retried = new Set();
  // Public site: alternate CDN serves the identical version, with the same SRI.
  const cdn = 'https://cdn.jsdelivr.net/npm/bootstrap@6.0.0-alpha.2/dist/';
  const mirror = 'https://unpkg.com/bootstrap@6.0.0-alpha.2/dist/';
  const pinned = {
    'csanadi-bootstrap-css': ['css/bootstrap.min.css','sha384-MKn5NWVBEuQXJE7TSKSgPUmMiSCmVTfCsR+VSSeQpHnoyJQZZFn/kBn+Ht5jZDPQ'],
    'csanadi-bootstrap-js': ['js/bootstrap.bundle.min.js','sha384-+PW0IDVGGwmpaBQvcXY+W0BcpHpITFB3dSfSoGvDdHtLbrLpSbpGcvtQRM/BJpz+']
  };
  win.csanadiBootstrapMirror = false;
  let settled = false, redirected = false, finish;
  win.csanadiCDNReady = new Promise(resolve => { finish = resolve; });
  const cleanup = () => { win.clearTimeout(timer); doc.removeEventListener('load', onLoad, true); doc.removeEventListener('error', onError, true); };
  function redirect(reason) {
    if (redirected) return;
    redirected=true;
    const offline = new URL('offline.html', base);
    offline.hash = new URLSearchParams({ entry:editor?'editor':'site', route:win.location.hash.slice(0,2048), reason }).toString();
    win.location.replace(offline.href);
  }
  function fail(reason) {
    if (settled) return;
    settled = true; cleanup(); finish(false); redirect(reason);
  }
  function resourceId(event){const node=event.target,id=node?.id;if(!required.has(id)||doc.getElementById(id)!==node)return null;return node.tagName===(id.endsWith("-css")?"LINK":"SCRIPT")?id:null;}
  function onLoad(event) {
    const id = resourceId(event);
    if (settled || !id) return;
    seen.add(id);
    if (seen.size === required.size) { settled = true; cleanup(); finish(true); }
  }
  function retry(id,node) {
    if (editor || retried.has(id)) return false;
    const css=id.endsWith('-css'), [path,integrity]=pinned[id], attr=css?'href':'src';
    if(node[attr]!==cdn+path || typeof node.replaceWith!=='function')return false;
    const next=doc.createElement(css?'link':'script');
    retried.add(id); seen.delete(id);
    next.id=id;next.integrity=integrity;next.crossOrigin='anonymous';
    if(css){next.rel='stylesheet';next.href=mirror+path;}
    else{next.type='module';next.src=mirror+path;win.csanadiBootstrapMirror=true;}
    node.replaceWith(next);return true;
  }
  function onError(event) {
    const id=resourceId(event);if(settled||!id||seen.has(id))return;
    try{if(retry(id,event.target))return;}catch{/* Fail closed. */}
    fail(id.endsWith('-css')?'css':'js');
  }
  doc.addEventListener('load', onLoad, true);
  doc.addEventListener('error', onError, true);
  const timer = win.setTimeout(() => fail('timeout'), 12000);
  // Module evaluation errors can be surfaced only by the explicit import.
  win.csanadiCDNModuleFailure = () => redirect('js');
  win.csanadiAppModuleFailure = () => redirect('app');
})(window, document);
