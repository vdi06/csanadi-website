/* 0.9.20 – explicit encrypted history autosave, compare-and-swap storage. */
(function(root){'use strict';
const A=root.CsanadiAutosave50,D=root.CsanadiData,Q=root.CsanadiCheckpoint47,enc=new TextEncoder(),fmt='csanadi-local-history-slot-v1',hex=/^[a-f0-9]{64}$/,ok=(x,m)=>{if(!x)throw Error(m);};
const fingerprint=x=>D.sha(enc.encode(JSON.stringify(x)));
async function record(id,sealed){const old=await A.record(id,sealed),body={format:fmt,sourceId:id,publishable:false,sealed:old.sealed};return {...body,digest:await fingerprint(body)};}
async function validate(id,r){ok(r&&Object.keys(r).length===5&&r.format===fmt&&r.sourceId===id&&r.publishable===false&&hex.test(r.digest),'Hibás vagy idegen előzménytároló.');const checked=await record(id,r.sealed);ok(checked.digest===r.digest,'Sérült előzménytároló.');return checked;}
function signature(j,h){ok(h?.belongs(j),'Az előzmény másik munkaterülethez tartozik.');h.observe();return JSON.stringify([j.version(),h.info()]);}
class Slot{
 constructor(id,adapter=A.dbAdapter('history')){ok(hex.test(id),'Hibás forrásazonosító.');this.id=id;this.adapter=adapter;this.seen=false;this.expected=null;this.busy=false;}
 async run(fn){ok(!this.busy,'Folyamatban lévő tárolóművelet.');this.busy=true;try{return await fn();}finally{this.busy=false;}}
 read(){return this.run(async()=>{this.seen=false;const raw=await this.adapter.transact(this.id,'read'),r=raw===null?null:await validate(this.id,raw);this.expected=r?.digest??null;this.seen=true;return r;});}
 save(j,h,pw,o={}){return this.run(async()=>{ok(this.seen,'Előbb olvasd be az előzménytárolót.');ok(j.five.sport.sourceId===this.id,'Eltérő forrásprojekt.');const expected=this.expected,v=signature(j,h),sealed=await h.archive(pw,o),r=await record(this.id,sealed);ok(v===signature(j,h)&&!o.signal?.aborted,'Az előzmény időközben változott.');const digest=await this.adapter.transact(this.id,'save',expected,r);ok(digest===r.digest,'Hibás tárolási válasz.');this.expected=digest;return {signature:v,digest};});}
 restore(j,h,pw,o={}){return this.run(async()=>{this.seen=false;ok(j.five.sport.sourceId===this.id&&h.belongs(j),'Eltérő forrásprojekt vagy előzmény.');const v=j.version(),raw=await this.adapter.transact(this.id,'read');ok(raw,'Nincs tárolt előzmény.');const r=await validate(this.id,raw);j.check(v,o);await h.loadArchive(r.sealed,pw,o);this.expected=r.digest;this.seen=true;return h.info();});}
 remove(){return this.run(async()=>{ok(this.seen,'Előbb olvasd be az előzménytárolót.');await this.adapter.transact(this.id,'delete',this.expected);this.expected=null;});}
}
root.CsanadiPersistence58={Slot,signature,record,validate};if(typeof module!=='undefined')module.exports=root.CsanadiPersistence58;
})(globalThis);
