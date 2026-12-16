import {CONTENT_RELEASE} from './release-check.js?v=5.9.123';
/** Durable, scope/release-specific invalidation markers. No data bodies are stored here. */
export function cacheInvalidationJournal(storage,scope){
 const base=new URL(scope),name='csanadi-public:'+base.href+':'+CONTENT_RELEASE+':invalidations';
 const key=value=>{const url=new URL(value);if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))throw Error('Érvénytelen cache-jelölő útvonal.');return url.href;};
 return {name,
  async has(value){const url=key(value);if(!(await storage.keys()).includes(name))return false;return !!(await (await storage.open(name)).match(url,{ignoreVary:true}));},
  async mark(value){const url=key(value),cache=await storage.open(name);await cache.put(url,new Response('invalidated',{headers:{'Content-Type':'text/plain'}}));if(!await cache.match(url,{ignoreVary:true}))throw Error('Az offline érvénytelenítés nem igazolható.');},
  async clear(value){const url=key(value);if(!(await storage.keys()).includes(name))return;const cache=await storage.open(name);await cache.delete(url,{ignoreVary:true});if(await cache.match(url,{ignoreVary:true}))throw Error('Az offline érvénytelenítés nem törölhető.');}
 };
}
