/* Explicit encrypted raw drafts, independent of committed project/history. */
(function(root){'use strict';
const A=root.CsanadiAutosave50,Q=root.CsanadiCheckpoint47,D=root.CsanadiData,enc=new TextEncoder(),MAX=2*1024*1024,FMT='csanadi-raw-draft-v1',hex=/^[a-f0-9]{64}$/;
const ok=(x,m)=>{if(!x)throw Error(m);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),size=x=>enc.encode(JSON.stringify(x)).length;
const live=o=>{ok(!o?.signal?.aborted,'Megszakított piszkozatművelet.');o?.guard?.();};
async function idFor(source,scope){ok(hex.test(source)&&typeof scope==='string'&&scope.length>0&&scope.length<=200,'Hibás piszkozatcél.');return D.sha(enc.encode(JSON.stringify([FMT,source,scope])));}
function envelope(source,scope,data){const e={format:FMT,source,scope,publishable:false,data};ok(size(e)<=MAX,'A piszkozat legfeljebb 2 MiB lehet.');return e;}
function validate(e,source,scope){ok(e&&Object.keys(e).sort().join(',')==='data,format,publishable,scope,source'&&e.format===FMT&&e.source===source&&e.scope===scope&&e.publishable===false&&size(e)<=MAX,'Hibás vagy idegen piszkozat.');return e.data;}
class Slot{
 constructor(source,scope,adapter=A.dbAdapter('draft147')){this.source=source;this.scope=scope;this.adapter=adapter;this.seen=false;this.expected=null;this.busy=false;}
 async run(fn){ok(!this.busy,'Folyamatban lévő piszkozatművelet.');this.busy=true;try{return await fn(await idFor(this.source,this.scope));}finally{this.busy=false;}}
 read(o={}){return this.run(async id=>{this.seen=false;live(o);const raw=await this.adapter.transact(id,'read');const r=raw===null?null:await A.validate(id,raw);live(o);this.expected=r?.digest??null;this.seen=true;return r;});}
 save(data,pw,o={}){return this.run(async id=>{ok(this.seen,'Előbb olvasd be a mentési helyet.');live(o);const expected=this.expected,e=envelope(this.source,this.scope,structuredClone(data)),sealed=await Q.seal(e,pw),r=await A.record(id,sealed);live(o);const digest=await this.adapter.transact(id,'save',expected,r);ok(digest===r.digest,'Hibás tárolási válasz.');this.expected=digest;return digest;});}
 restore(pw,o={}){return this.run(async id=>{live(o);const raw=await this.adapter.transact(id,'read');ok(raw,'Nincs titkosított piszkozat.');const r=await A.validate(id,raw),e=await Q.unseal(r.sealed,pw),data=validate(e,this.source,this.scope);live(o);return data;});}
 remove(o={}){return this.run(async id=>{ok(this.seen,'Előbb olvasd be a mentési helyet.');live(o);await this.adapter.transact(id,'delete',this.expected);this.expected=null;});}
}
// Raw text may be empty or not yet valid. Validate shape and bounds separately from publication.
function visual(raw,id){ok(raw&&raw.id===id&&size(raw)<=65536,'Hibás vizuális piszkozat.');const probe=structuredClone(raw);const fields=(obj,limits)=>{ok(obj&&typeof obj==='object'&&!Array.isArray(obj),'Hibás piszkozatmező.');for(const [k,n] of Object.entries(limits)){ok(typeof obj[k]==='string'&&obj[k].length<=n,'Túl hosszú vagy hibás piszkozatmező.');obj[k]='A';}};fields(probe,{title:100,summary:240,detail:320});if(Object.hasOwn(probe,'groups')){ok(Array.isArray(probe.groups)&&probe.groups.length<=4,'Hibás piszkozatfa.');for(const g of probe.groups){fields(g,{title:100,point:100,detail:320});if(Object.hasOwn(g,'points')){ok(Array.isArray(g.points)&&g.points.length<=5,'Hibás piszkozatpontok.');for(const q of g.points)fields(q,{title:100,detail:320});}}}root.CsanadiMigration44.block(probe);return structuredClone(raw);}
root.CsanadiDraft147=Object.freeze({Slot,visual,idFor,same,MAX});if(typeof module!=='undefined')module.exports=root.CsanadiDraft147;
})(globalThis);
