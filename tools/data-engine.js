/* 0.2.0 – ellenőrzött helyi adatmotor. Nem közzétételi motor. */
(function(root){'use strict';
const C=root.CsanadiCore, enc=new TextEncoder(), MAX_DRAFT=8*1024*1024;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x), str=x=>typeof x==='string'&&x.length>0;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function assert(x,msg){if(!x)throw Error(msg);}
function abort(signal){if(signal?.aborted)throw Error('Művelet megszakítva.');}
async function sha(a){assert(root.crypto?.subtle,'SHA-256 nem elérhető ebben a böngészőkörnyezetben. Használj korszerű, helyi fájlindítást támogató böngészőt.');const bytes=new Uint8Array(await root.crypto.subtle.digest('SHA-256',a));return typeof bytes.toHex==='function'?bytes.toHex():Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');}
// Bounded parallel I/O and WebCrypto; exact original path order, no persistent digest cache.
async function yieldWork(){if(typeof root.scheduler?.yield==='function'){await root.scheduler.yield();}else await new Promise(resolve=>setTimeout(resolve,0));}
async function orderedMap(items,mapper,{signal,progress=()=>{},concurrency=4,interval=20,guard=()=>{}}={}){
 assert(Number.isSafeInteger(concurrency)&&concurrency>=1&&concurrency<=8,'Érvénytelen párhuzamossági korlát.');
 assert(Number.isSafeInteger(interval)&&interval>=1&&interval<=1000,'Érvénytelen progresszió-intervallum.');
 const paths=[...items],rows=[];const check=()=>{abort(signal);guard();};check();
 for(let at=0;at<paths.length;){check();const end=Math.min(paths.length,at+concurrency,Math.floor(at/interval+1)*interval);
  const results=await Promise.allSettled(paths.slice(at,end).map(async (item,i)=>{check();const value=await mapper(item,at+i);check();return value;}));
  check();const failure=results.find(r=>r.status==='rejected');if(failure)throw failure.reason;
  for(const result of results)rows.push(result.value);at=end;
  if(at%interval===0||at===paths.length){progress(at,paths.length);await yieldWork();}
 }check();return rows;
}
async function fingerprint(p,opts={}){
 const rows=await orderedMap(p.paths,async path=>{const data=await p.fs.read(p.prefix+path);abort(opts.signal);return [path,data.length,await sha(data)];},opts);
 abort(opts.signal);const result=await sha(enc.encode(JSON.stringify(rows)));abort(opts.signal);return result;
}
function validateMenu(base,after){assert(obj(after)&&Array.isArray(after.groups)&&after.groups.length===base.groups.length,'Nem támogatott menüszerkezeti módosítás.');const copy=structuredClone(after);
 for(let i=0;i<base.groups.length;i++){const a=copy.groups[i],b=base.groups[i];assert(obj(a)&&Array.isArray(a.children)&&a.children.length===b.children.length,'Nem támogatott menüszerkezeti módosítás.');for(let j=0;j<b.children.length;j++){const v=a.children[j];assert(obj(v)&&str(v.label)&&v.label===v.label.trim()&&v.label.length<=160&&!/[\x00-\x1f\x7f]/.test(v.label),'Érvénytelen menüfelirat.');v.label=b.children[j].label;}}
 assert(same(copy,base),'Ebben a verzióban kizárólag menüfelirat módosítható.');}
const origApply=C.Workspace.prototype.apply;
C.Workspace.prototype.apply=function(path,before,after){assert(path==='json/structure.json'&&same(before,this.project.structure),'Csak az eredeti menüszerkezet szerkeszthető.');validateMenu(this.project.structure,after);return origApply.call(this,path,before,after);};
async function draftExport(ws,opts){assert(ws.project.compatible,'Nem támogatott projekt.');const revision=ws.rev,changes=ws.export().changes;assert(changes.length>0,'Nincs menthető módosítás.');const sourceId=await fingerprint(ws.project,opts);assert(ws.rev===revision,'A mentés közben módosult a munkaterület. Próbáld újra.');const d={format:'csanadi-local-draft-0.2',release:ws.project.config.release,sourceId,revision,publishable:false,changes};assert(enc.encode(JSON.stringify(d)).length<=MAX_DRAFT,'Túlméretezett piszkozat.');return d;}
async function draftImport(ws,d,opts){const revision=ws.rev;assert(ws.project.compatible,'Nem támogatott projekt.');assert(obj(d)&&d.format==='csanadi-local-draft-0.2'&&d.publishable===false&&d.release===ws.project.config.release&&typeof d.sourceId==='string'&&/^[a-f0-9]{64}$/.test(d.sourceId)&&Array.isArray(d.changes)&&d.changes.length===1,'Nem támogatott vagy hibás piszkozat. A 0.1 formátum nem importálható.');assert(enc.encode(JSON.stringify(d)).length<=MAX_DRAFT,'Túlméretezett piszkozat.');const x=d.changes[0];assert(obj(x)&&x.path==='json/structure.json'&&same(x.before,ws.project.structure),'A piszkozat alapadata eltér.');validateMenu(ws.project.structure,x.after);assert(d.sourceId===await fingerprint(ws.project,opts),'A piszkozat másik forrásprojekthez tartozik.');assert(ws.rev===revision,'A munkaterület közben megváltozott.');const out=new C.Workspace(ws.project);out.apply(x.path,ws.project.structure,x.after);return out;}
const types={
 'json/config.json':d=>obj(d)&&C.supportedRelease(d.release)&&d.schemaVersion==='2.30'&&obj(d.site),
 'shared/data/site.json':d=>obj(d)&&C.supportedRelease(d.release)&&d.schemaVersion==='2.30'&&obj(d.site),
 'shared/data/gate-config.json':d=>obj(d)&&C.supportedRelease(d.release)&&d.schemaVersion==='2.30'&&obj(d.site),
 'json/structure.json':d=>obj(d)&&C.supportedRelease(d.release)&&d.schema==='csanadi-structure-3.0'&&Array.isArray(d.groups)&&d.groups.every(g=>obj(g)&&str(g.id)&&str(g.label)&&Array.isArray(g.children)&&g.children.every(c=>obj(c)&&str(c.id)&&str(c.label)&&str(c.href)))&&obj(d.primary)&&obj(d.aliases)&&obj(d.localPages)&&obj(d.sections),
 'shared/data/news/public.json':d=>domain(d,'news')&&Array.isArray(d.data)&&ids(d.data),
 'shared/data/calendar/school-year.json':d=>domain(d,'calendar')&&obj(d.data)&&Array.isArray(d.data.events)&&ids(d.data.events),
 'shared/data/media/catalog.json':d=>domain(d,'media')&&obj(d.data)&&Array.isArray(d.data.items)&&ids(d.data.items),
 'shared/data/documents/catalog.json':d=>domain(d,'documents')&&obj(d.data)&&Array.isArray(d.data.items)&&ids(d.data.items)
};
function domain(d,id){return obj(d)&&C.supportedRelease(d.release)&&d.schema==='domain-1'&&d.id===id;}
function ids(a){return a.every(x=>obj(x)&&str(x.id))&&new Set(a.map(x=>x.id)).size===a.length;}
function schema(path){if(Object.hasOwn(types,path))return types[path];const match=path.match(/^shared\/data\/(pages|activities)\/([^/]+)\.json$/);if(match)return d=>obj(d)&&d.id===match[2]&&(match[1]==='activities'?str(d.kind)&&(d.kind==='quiz'?str(d.question)&&Array.isArray(d.options):Array.isArray(d.items)):C.supportedRelease(d.release)&&Array.isArray(d.items));return null;}
async function audit(ws,{signal,progress=()=>{}}={}){
 const revision=ws.rev,p=ws.project,paths=new Set(p.paths),json=p.paths.filter(x=>x.endsWith('.json')),findings=[],edges=[],reverse=new Map(),data=new Map();let checked=0,passed=0,unknown=0,n=0,totalBytes=0;const issue=(path,message)=>findings.push({path,message});
 // New album covers are deterministic export derivatives, not yet physical source files.
 if(root.CsanadiCatalog67&&ws.changes.has('shared/data/media/catalog.json')){try{const path='shared/data/media/catalog.json',r=await root.CsanadiCatalog.prepare(ws,[{path,...ws.changes.get(path)}]),derived=new Map();await root.CsanadiCatalog67.deriveCovers(p,r,derived,()=>abort(signal));for(const key of derived.keys())paths.add(key);}catch(e){issue('shared/data/media/catalog.json','Albumborító ellenőrzés: '+e.message);}}
 for(const path of json){abort(signal);try{totalBytes+=p.fs.entries.get(p.prefix+path).size;assert(totalBytes<=32*1024*1024,'A teljes JSON-vizsgálat 32 MiB forrásméretre korlátozott.');const d=ws.changes.get(path)?.after??await p.readJson(path);data.set(path,d);const rule=schema(path);if(rule){checked++;if(rule(d)&&(!Object.hasOwn(d,'release')||d.release===p.config.release))passed++;else issue(path,'Az ismert alapséma nem teljesül.');}else unknown++;}catch(e){issue(path,'JSON-olvasási hiba: '+e.message);}if(++n%10===0||n===json.length){progress(n,json.length);await new Promise(r=>setTimeout(r,0));}}
 const s=data.get('json/structure.json')||{},targets=new Set([...Object.keys(s.primary||{}),...Object.keys(s.aliases||{}),...Object.keys(s.localPages||{}),...(Array.isArray(s.secondary)?s.secondary.map(x=>x?.id):[])]), news=new Set((Array.isArray(data.get('shared/data/news/public.json')?.data)?data.get('shared/data/news/public.json').data:[]).map(x=>x?.id));
 const directories=new Set();for(const path of p.paths){for(let i=path.indexOf('/');i>=0;i=path.indexOf('/',i+1))directories.add(path.slice(0,i+1));}
 function edge(path,field,type,target,valid){assert(edges.length<100000,'A hivatkozási index meghaladja a 100 000 elemes korlátot.');const e={path,field,type,target,valid};edges.push(e);const key=type+':'+target;if(!reverse.has(key))reverse.set(key,[]);reverse.get(key).push(e);if(!valid)issue(path,field+' – hiányzó '+type+': '+target);}
 function walk(path,d,field='',depth=0){if(depth>80){issue(path,'Túl mély JSON a kapcsolati indexhez.');return;}if(typeof d==='string'){
  if(/^(?:\.\/)?shared\/assets\//.test(d)){const target=d.replace(/^\.\//,'').split(/[?#]/)[0];const directory=target.endsWith('/');edge(path,field,directory?'mappa':'fájl',target,directory?directories.has(target):paths.has(target));}
  else if(d.startsWith('#/oldal/')){const target=d.slice(8).split(/[/?#]/)[0];edge(path,field,'útvonal',target,targets.has(target));}
  else if(field.endsWith('.newsRef')||field==='newsRef')edge(path,field,'hír',d,news.has(d));
 }else if(Array.isArray(d))d.forEach((v,i)=>walk(path,v,field+'['+i+']',depth+1));else if(obj(d))for(const [k,v] of Object.entries(d))walk(path,v,field?field+'.'+k:k,depth+1);}
 // A generált leltárat nem tekintjük elsődleges tartalmi hivatkozásnak.
 for(const [path,d] of data){abort(signal);if(path!=='tools/editor-inventory.json')walk(path,d);}
 for(const [alias,id] of Object.entries(s.aliases||{}))if(str(id))edge('json/structure.json','aliases.'+alias,'elsődleges oldal',id,Object.hasOwn(s.primary||{},id));
 for(const [id,rec] of Object.entries(s.primary||{}))if(Array.isArray(rec?.topics))for(const topic of rec.topics)if(str(topic))edge('json/structure.json','primary.'+id+'.topics','oldalfájl',topic,paths.has('shared/data/pages/'+topic+'.json'));
 abort(signal);assert(ws.rev===revision,'A vizsgálat közben megváltozott a munkaterület.');return {revision,jsonFiles:json.length,parsed:data.size,checked,passed,unknown,findings,edges,reverse};
}
root.CsanadiData={sha,orderedMap,fingerprint,validateMenu,draftExport,draftImport,audit,schema,MAX_DRAFT};if(typeof module!=='undefined')module.exports=root.CsanadiData;
})(globalThis);
