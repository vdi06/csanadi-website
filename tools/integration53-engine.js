/* 0.9.15 – integrált titkosított helyi tárolás és kiadási ellenőrző kapu. */
(function(root){'use strict';
const I=root.CsanadiIntegration52,A=root.CsanadiAutosave50,Q=root.CsanadiCheckpoint47,C=root.CsanadiCore,D=root.CsanadiData,S=root.CsanadiSecurity;
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(v,m)=>{if(!v)throw Error(m);},hex=/^[a-f0-9]{64}$/,fmt='csanadi-local-integrated-slot-v1',manifest='HELYI_INTEGRALT_MANIFEST.json';
function body(id,sealed){return {format:fmt,sourceId:id,publishable:false,sealed};}
async function record(id,sealed){const old=await A.record(id,sealed),b=body(id,old.sealed);return {...b,digest:await D.sha(enc.encode(JSON.stringify(b)))};}
async function validate(id,r){ok(r&&Object.keys(r).length===5&&r.format===fmt&&r.sourceId===id&&r.publishable===false&&hex.test(r.digest),'Hibás vagy nem integrált tárolt mentés.');const v=await record(id,r.sealed);ok(v.digest===r.digest,'Sérült integrált tárolt mentés.');return v;}
class Slot{
 constructor(id,adapter=A.dbAdapter(true)){ok(hex.test(id),'Hibás forrásazonosító.');this.id=id;this.adapter=adapter;this.seen=false;this.expected=null;this.busy=false;}
 async run(fn){ok(!this.busy,'Folyamatban lévő tárolóművelet.');this.busy=true;try{return await fn();}finally{this.busy=false;}}
 async readInside(){this.seen=false;const raw=await this.adapter.transact(this.id,'read'),r=raw===null?null:await validate(this.id,raw);this.expected=r?.digest??null;this.seen=true;return r;}
 read(){return this.run(()=>this.readInside());}
 save(j,pw,o={}){return this.run(async()=>{ok(this.seen,'Előbb olvasd be az integrált mentési helyet.');const expected=this.expected,v=j.version(),e=await j.pack(o);ok(e.format===I.fmt&&e.sourceId===this.id,'Eltérő integrált forrás vagy formátum.');const r=await record(this.id,await Q.seal(e,pw));j.check(v,o);const digest=await this.adapter.transact(this.id,'save',expected,r);ok(digest===r.digest,'Hibás tárolási válasz.');this.expected=digest;return {version:v,digest};});}
 inspect(j,pw,o={}){return this.run(async()=>{const v=j.version(),r=await this.readInside();ok(r,'Nincs integrált helyi mentés.');const e=await Q.unseal(r.sealed,pw);ok(e.format===I.fmt&&e.sourceId===this.id,'Eltérő integrált forrás vagy formátum.');j.check(v,o);return j.inspect(e,o);});}
 remove(){return this.run(async()=>{ok(this.seen,'Előbb olvasd be az integrált mentési helyet.');await this.adapter.transact(this.id,'delete',this.expected);this.expected=null;});}
}
// Nem elfogadási vagy hitelességi bizonyítvány: kizárólag a frissen előállított helyi jelölt ellenőrzése.
async function inspectArchive(blob,o={},expected=null){
 const stop=()=>ok(!o.signal?.aborted,'Megszakított jelöltvizsgálat.');stop();
 const z=await C.zipOpen(blob),entry=z.entries.get(manifest);ok(entry&&entry.size<=4*1024*1024,'Hiányzó vagy túl nagy integrált manifest.');
 const r=S.parse(dec.decode(await z.read(manifest)));ok(r.format==='csanadi-integrated-local-candidate-v1'&&['5.9','5.9.59','5.9.60','5.9.61','5.9.62','5.9.63','5.9.64','5.9.65','5.9.66','5.9.67','5.9.68','5.9.69','5.9.70','5.9.71','5.9.72','5.9.73','5.9.74','5.9.75','5.9.76','5.9.77','5.9.78','5.9.79','5.9.80','5.9.81','5.9.82','5.9.83','5.9.84','5.9.85','5.9.86','5.9.87','5.9.88','5.9.89','5.9.90','5.9.91','5.9.92','5.9.93','5.9.94','5.9.95','5.9.96','5.9.97','5.9.98','5.9.99','5.9.100','5.9.101','5.9.102','5.9.103','5.9.104'].includes(r.release)&&r.publishable===false&&r.rc1===false&&hex.test(r.sourceId),'Nem helyi integrált jelölt.');
 if(expected!==null)ok(eq(r,expected),'A manifest eltér az aktuális, ellenőrzött tervek alapján előállított jelölttől.');
 ok(Object.keys(r).sort().join('|')===['format','release','publishable','rc1','sourceId','files','webrootFiles','changed','newPages','plans','offline','limitations'].sort().join('|')&&Number.isSafeInteger(r.webrootFiles)&&r.webrootFiles>0&&Array.isArray(r.plans)&&Array.isArray(r.changed)&&Array.isArray(r.newPages)&&Array.isArray(r.limitations),'Hibás manifest szerkezet.');
 ok(Array.isArray(r.files)&&r.files.length===z.entries.size-1,'Eltérő fájljegyzék.');let n=0,web=0;const seen=new Set();
 for(const f of r.files){stop();ok(f&&Object.keys(f).sort().join('|')==='bytes|path|sha256','Hibás fájlrekord.');const path=C.safePath(f.path);ok((path.startsWith('weboldal/')||path.startsWith('helyi-import-forras/'))&&!seen.has(path)&&Number.isSafeInteger(f.bytes)&&f.bytes>=0&&hex.test(f.sha256),'Hibás manifestbejegyzés.');seen.add(path);if(path.startsWith('weboldal/'))web++;const e=z.entries.get(path);ok(e&&e.size===f.bytes,'Eltérő vagy hiányzó fájl: '+path);ok(await D.sha(await z.read(path))===f.sha256,'Eltérő SHA-256: '+path);if(++n%20===0)o.progress?.(n,r.files.length);}
 stop();ok(web===r.webrootFiles,'Eltérő webroot-fájlszám.');ok(z.entries.has('weboldal/index.html')&&z.entries.has('weboldal/json/config.json'),'Hiányzó weboldali belépő vagy konfiguráció.');const digest=await D.sha(await z.read(manifest));stop();return Object.freeze({sourceId:r.sourceId,release:r.release,files:n,webrootFiles:web,manifestDigest:digest,comparison:expected!==null,publishable:false,rc1:false});
}
async function verify(blob,expected,o={}){ok(expected,'Összehasonlításhoz ellenőrzött manifest szükséges.');return inspectArchive(blob,o,expected);}
function snapshot(w,q,p){return [w.rev,q.rev,JSON.stringify(p)];}
async function candidate(w,q,getPages,o={},uploaded=null){const v=snapshot(w,q,getPages()),check=()=>ok(eq(v,snapshot(w,q,getPages()))&&!o.signal?.aborted,'Elavult vagy megszakított kiadási művelet.');const r=await I.candidate(w,q.rows,getPages(),o);check();const evidence=await verify(uploaded??r.blob,r.report,o);check();return {blob:r.blob,report:r.report,evidence};}
// Explicit, undoable replacement; no implicit overwrite or publication.
function replace(q,row){const target=I.target(row),index=q.rows.findIndex(x=>I.target(x)===target);ok(index>=0,'Nincs ilyen cél a közös tervlistában.');const next=q.rows.slice();next[index]=row;q.set(next);}
root.CsanadiIntegration53={Slot,record,validate,verify,inspectArchive,candidate,replace,fmt};if(typeof module!=='undefined')module.exports=root.CsanadiIntegration53;
})(globalThis);
