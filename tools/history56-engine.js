/* 0.9.18 – forráshoz kötött, memóriában élő közös történet és helyi kiadási referencia. */
(function(root){'use strict';
const I=root.CsanadiIntegration52,N=root.CsanadiIntegration53,D=root.CsanadiData;
const ok=(x,m)=>{if(!x)throw Error(m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),enc=new TextEncoder();
const labels=['JSON-piszkozat','Karantén','Oldalterv','Sportadat','Feladatjelölés','Kiadási terv'];
// Live snapshots remain private. Persistent archives use validated six-part checkpoints.
function parts(j){const f=j.five,t=f.three;return [t.ws.changes.size?[...t.ws.changes]:[],t.vault.rows,t.getPlans(),f.sport.rows,f.getTasks(),j.queue.rows];}
function snapshot(j,prev=null){const p=parts(j).map((x,i)=>{const s=JSON.stringify(x);return prev?.p[i]===s?prev.p[i]:s;});return {p,bytes:p.reduce((n,s)=>n+2*s.length,0),at:new Date().toISOString(),changed:prev?labels.filter((_,i)=>p[i]!==prev.p[i]):[]};}
function install(j,s){const f=j.five,t=f.three,w=t.ws,v=t.vault,m=f.sport,q=j.queue;
// All data comes from private previously captured live states, never from imported history.
const [json,bin,pages,sports,tasks,rows]=s.p.map(x=>JSON.parse(x));
w.changes=new Map(json);w.past=[];w.future=[];w.rev++;
v.rows=Object.freeze(bin.map(Object.freeze));v.past=[];v.future=[];v.rev++;
t.setPlans(pages);m.rows=sports;m.past=[];m.future=[];m.rev++;
f.setTasks(tasks);q.rows=rows;q.past=[];q.future=[];q.rev++;
// Previous one-shot restore chains and their previews must not resurrect stale state.
t.history=null;t.joint.history=null;f.history=null;j.history=null;
}
// Isolated workspace: no import may mutate the live source before full validation.
function scratch(j){const f=j.five,t=f.three,w=new root.CsanadiCore.Workspace(t.ws.project),v=new root.CsanadiWorkplace.Vault(),m=new root.CsanadiSports49.Model(f.sport.sourceId,f.sport.sports);let pages=[],tasks=root.CsanadiTasks49.empty(f.sport.sourceId);return new I.Joint(new root.CsanadiCheckpoint50.FivePart(new root.CsanadiCheckpoint47.ThreePart(w,v,()=>pages,x=>{pages=x;}),m,()=>tasks,x=>{tasks=x;}),new I.Queue());}
const Q=root.CsanadiCheckpoint47, hex=/^[a-f0-9]{64}$/, historyFormat='csanadi-history-archive-v1',refFormat='csanadi-reference-archive-v1';
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&eq(Object.keys(x).sort(),keys.slice().sort());
function bounded(x){Q.text(x);return x;}
function stamp(x){return typeof x==='string'&&x.length===24&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;}
async function source(j,o){return D.fingerprint(j.five.three.ws.project,o);}
async function checkpointState(j,e,o){const tmp=scratch(j);tmp.apply(await tmp.inspect(e,o));return tmp;}
function operationAudit(raw=[]){ok(Array.isArray(raw)&&raw.length<=250,'Hibás műveleti audit.');let seq=0;return raw.map(e=>{ok(exact(e,['seq','at','kind','changed'])&&Number.isSafeInteger(e.seq)&&e.seq>seq&&stamp(e.at)&&['change','undo','redo','reset'].includes(e.kind)&&Array.isArray(e.changed)&&e.changed.length<=6&&new Set(e.changed).size===e.changed.length&&e.changed.every(x=>labels.includes(x)),'Hibás műveleti auditbejegyzés.');seq=e.seq;return structuredClone(e);});}
class History{
#audit=[];#j;#states=[];#index=-1;#cap;#steps;#version=null;
constructor(j,{cap=64*1024*1024,steps=20}={}){ok(j?.five?.three&&Number.isSafeInteger(cap)&&cap>0&&Number.isInteger(steps)&&steps>=1,'Hibás közös előzmény.');this.#j=j;this.#cap=cap;this.#steps=steps;this.observe();}
belongs(j){return j===this.#j;}
record(kind,changed=[]){const seq=(this.#audit.at(-1)?.seq??0)+1;this.#audit.push({seq,at:new Date().toISOString(),kind,changed:[...changed]});if(this.#audit.length>250)this.#audit.shift();}
audit(){return operationAudit(this.#audit);}
loadAudit(rows){this.#audit=operationAudit(rows);}

observe(){const v=this.#j.version();if(this.#version&&eq(v,this.#version))return false;const prev=this.#states[this.#index],s=snapshot(this.#j,prev);this.#version=structuredClone(v);if(prev&&eq(prev.p,s.p))return false;
if(prev)this.record('change',s.changed);this.#states=this.#states.slice(0,this.#index+1);if(s.bytes>this.#cap){this.#states=[];this.#index=-1;return false;}this.#states.push(s);while(this.#states.length>1&&(this.#states.length>this.#steps+1||this.#states.reduce((n,x)=>n+x.bytes,0)>this.#cap))this.#states.shift();this.#index=this.#states.length-1;return true;}
can(dir){return dir==='undo'?this.#index>0:dir==='redo'?this.#index>=0&&this.#index<this.#states.length-1:false;}
move(dir){this.observe();ok(this.can(dir),'Nincs ilyen közös előzmény.');const next=this.#index+(dir==='undo'?-1:1);const before=this.#states[this.#index],after=this.#states[next];install(this.#j,after);this.record(dir,labels.filter((_,i)=>before.p[i]!==after.p[i]));this.#index=next;this.#version=structuredClone(this.#j.version());return this.info();}
// 171: read-only, bounded comparison of private snapshots and one-shot guarded direct restoration.
#restoreTokens=new WeakMap();
preview(index){this.observe();ok(Number.isInteger(index)&&index>=0&&index<this.#states.length&&index!==this.#index,'Nincs ilyen visszaállítható állapot.');const before=this.#states[this.#index],after=this.#states[index];const changed=labels.flatMap((label,i)=>before.p[i]===after.p[i]?[]:[{label,beforeBytes:2*before.p[i].length,afterBytes:2*after.p[i].length}]);const token=Object.freeze({index,from:this.#index,at:after.at,changed:Object.freeze(changed.map(Object.freeze))});this.#restoreTokens.set(token,{before,after,version:structuredClone(this.#j.version())});return token;}
compare(token){const guard=this.#restoreTokens.get(token);ok(guard&&this.#states[this.#index]===guard.before&&this.#states[token.index]===guard.after&&eq(guard.version,this.#j.version()),'Elavult vagy érvénytelen összehasonlítás.');
const rows=[];let visited=0,truncated=false;const missing=Symbol('missing'),object=v=>v!==null&&typeof v==='object';
const ptr=k=>String(k).replace(/~/g,'~0').replace(/\//g,'~1');
const summary=v=>v===missing?'— (nem létezett)':object(v)?(Array.isArray(v)?`[Tömb · ${v.length} elem]`:`{Objektum · ${Object.keys(v).length} mező}`):typeof v==='string'?(v.length>512?v.slice(0,512)+'… (részlet)':v):String(v);
function walk(a,b,path,label,depth){if(Object.is(a,b))return;if(++visited>50000||rows.length>=400||depth>40){truncated=true;return;}
if(object(a)&&object(b)&&Array.isArray(a)===Array.isArray(b)){for(const key of new Set([...Object.keys(a),...Object.keys(b)])){if(visited>=50000||rows.length>=400){truncated=true;break;}walk(Object.hasOwn(a,key)?a[key]:missing,Object.hasOwn(b,key)?b[key]:missing,path+'/'+ptr(key),label,depth+1);}return;}
rows.push({label,path:path||'/',before:summary(a),after:summary(b)});}
for(let i=0;i<labels.length;i++){if(guard.before.p[i]===guard.after.p[i])continue;if(guard.before.p[i].length+guard.after.p[i].length>4*1024*1024){truncated=true;continue;}walk(JSON.parse(guard.before.p[i]),JSON.parse(guard.after.p[i]),'',labels[i],0);}
return {rows,truncated,visited};}
restore(token){const guard=this.#restoreTokens.get(token);this.#restoreTokens.delete(token);ok(guard&&this.#states[this.#index]===guard.before&&this.#states[token.index]===guard.after&&eq(guard.version,this.#j.version()),'Elavult vagy érvénytelen visszaállítási terv.');install(this.#j,guard.after);this.record(token.index<this.#index?'undo':'redo',token.changed.map(x=>x.label));this.#index=token.index;this.#version=structuredClone(this.#j.version());return this.info();}
info(){return {index:this.#index,count:this.#states.length,bytes:this.#states.reduce((n,x)=>n+x.bytes,0),undo:this.can('undo'),redo:this.can('redo'),entries:this.#states.map((s,i)=>({current:i===this.#index,at:s.at,changed:[...s.changed]}))};}
clear(){this.record('reset');this.#states=[];this.#index=-1;this.#version=null;this.observe();}
async archive(password,o={}){this.observe();const j=this.#j,v=j.version(),states=this.#states,index=this.#index;ok(index>=0,'Nincs menthető közös előzmény.');const sourceId=await source(j,o),entries=[];let expandedBytes=0;for(const s of states){const tmp=scratch(j);install(tmp,s);const checkpoint=await tmp.pack(o);expandedBytes+=enc.encode(Q.text(checkpoint)).length;ok(expandedBytes<=64*1024*1024,'Túlméretezett kibontott előzmény.');entries.push({at:s.at,checkpoint});}const sealed=await Q.seal(bounded(root.CsanadiExtension59?root.CsanadiExtension59.compact({format:historyFormat,sourceId,publishable:false,index,entries}):{format:historyFormat,sourceId,publishable:false,index,entries}),password);j.check(v,o);ok(states===this.#states&&index===this.#index,'Az előzmény időközben változott.');return sealed;}
async loadArchive(sealed,password,o={}){const j=this.#j,v=j.version(),old=this.#states,index=this.#index,raw=await Q.unseal(sealed,password),a=root.CsanadiExtension59?root.CsanadiExtension59.expand(raw):raw;ok(exact(a,['format','sourceId','publishable','index','entries'])&&a.format===historyFormat&&a.publishable===false&&a.sourceId===await source(j,o)&&Array.isArray(a.entries)&&a.entries.length>=1&&a.entries.length<=this.#steps+1&&Number.isInteger(a.index)&&a.index>=0&&a.index<a.entries.length,'Hibás vagy idegen közös előzmény.');const states=[];let bytes=0;for(const e of a.entries){ok(exact(e,['at','checkpoint'])&&stamp(e.at),'Hibás előzménybejegyzés.');const tmp=await checkpointState(j,e.checkpoint,o),s=snapshot(tmp,states.at(-1));s.at=e.at;bytes+=s.bytes;ok(bytes<=this.#cap,'A visszatöltött előzmény meghaladja a memóriakorlátot.');states.push(s);}const token=await j.inspect(a.entries[a.index].checkpoint,o);j.check(v,o);ok(old===this.#states&&index===this.#index,'Az előzmény időközben változott.');j.apply(token);this.#states=states;this.#index=a.index;this.#version=structuredClone(j.version());return this.info();}

}
// Accepted LOCAL reference, not a new public project or an FTP release. Two references only.
class References{
#j;#active=null;#previous=null;#tokens=new WeakMap();#rev=0;
constructor(j){this.#j=j;}
info(){const meta=x=>x?{...x.meta}:null;return {active:meta(this.#active),previous:meta(this.#previous),publishable:false,rc1:false};}
async prepare(getPages,o={}){const j=this.#j,v=j.version(),rev=this.#rev;
ok(j.queue.rows.every(r=>r.kind==='visual'||r.review?.state==='local-reviewed'),'Minden aktív bináris recept helyi ellenőrzése szükséges.');
for(const r of j.queue.rows)if(r.kind==='pdf')await root.CsanadiSecurity.pdfReviewGate(r.record);
const checkpoint=await j.pack(o),r=await N.candidate(j.five.three.ws,j.queue,getPages,o);j.check(v,o);ok(rev===this.#rev,'Elavult referenciaterv.');
const meta={sourceId:checkpoint.sourceId,checkpointDigest:checkpoint.digest,manifestDigest:r.evidence.manifestDigest,webrootFiles:r.evidence.webrootFiles,bytes:r.blob.size,at:new Date().toISOString(),publishable:false,rc1:false};
const t=Object.freeze({...meta});this.#tokens.set(t,{v,rev,entry:{checkpoint,blob:r.blob,report:r.report,meta}});return t;}
accept(t){const x=this.#tokens.get(t);ok(x&&x.rev===this.#rev,'Ismeretlen vagy elavult helyi referencia.');this.#j.check(x.v);this.#previous=this.#active;this.#active=x.entry;this.#rev++;this.#tokens.delete(t);return this.info();}
async restore(which,o={}){ok(which==='active'||which==='previous','Ismeretlen referencia.');const x=which==='active'?this.#active:this.#previous;ok(x,'Nincs ilyen helyi referencia.');const j=this.#j,v=j.version(),rev=this.#rev;await N.verify(x.blob,x.report,o);const t=await j.inspect(x.checkpoint,o);j.check(v,o);ok(rev===this.#rev,'Elavult referencia.');j.apply(t);if(which==='previous')[this.#active,this.#previous]=[this.#previous,this.#active];this.#rev++;return this.info();}
async archive(password,o={}){const rev=this.#rev,j=this.#j,v=j.version();ok(this.#active,'Nincs menthető helyi referencia.');const entries=[];for(const x of [this.#active,this.#previous].filter(Boolean)){const proof=await N.verify(x.blob,x.report,o);ok(proof.manifestDigest===x.meta.manifestDigest,'Eltérő referencia-manifest.');entries.push({checkpoint:x.checkpoint,manifestDigest:proof.manifestDigest,at:x.meta.at});}const sealed=await Q.seal(bounded({format:refFormat,sourceId:await source(j,o),publishable:false,entries}),password);j.check(v,o);ok(rev===this.#rev,'Elavult referenciamentés.');return sealed;}
async loadArchive(sealed,password,o={}){const j=this.#j,v=j.version(),rev=this.#rev,a=await Q.unseal(sealed,password);ok(exact(a,['format','sourceId','publishable','entries'])&&a.format===refFormat&&a.publishable===false&&a.sourceId===await source(j,o)&&Array.isArray(a.entries)&&a.entries.length>=1&&a.entries.length<=2,'Hibás vagy idegen referenciamentés.');const entries=[];for(const e of a.entries){ok(exact(e,['checkpoint','manifestDigest','at'])&&hex.test(e.manifestDigest)&&stamp(e.at),'Hibás referenciaadat.');const tmp=await checkpointState(j,e.checkpoint,o),r=new References(tmp),t=await r.prepare(tmp.five.three.getPlans,o);ok(t.manifestDigest===e.manifestDigest,'Az újragenerált referencia eltér a mentett manifesttől.');r.accept(t);const x=r.#active;entries.push({...x,checkpoint:e.checkpoint,meta:{...x.meta,checkpointDigest:e.checkpoint.digest,at:e.at}});}j.check(v,o);ok(rev===this.#rev,'Elavult referenciavisszatöltés.');this.#active=entries[0];this.#previous=entries[1]??null;this.#rev++;return this.info();}
async verifyUploaded(blob,o={}){const x=this.#active;ok(x,'Nincs aktív helyi referencia.');const rev=this.#rev,proof=await N.verify(blob,x.report,o);ok(proof.manifestDigest===x.meta.manifestDigest&&rev===this.#rev&&!o.signal?.aborted,'Elavult vagy eltérő referencia.');return proof;}
async export(o={}){const x=this.#active;ok(x,'Nincs aktív helyi referencia.');const rev=this.#rev;await N.verify(x.blob,x.report,o);ok(rev===this.#rev&&!o.signal?.aborted,'Elavult referencia.');return x.blob;}
}
root.CsanadiHistory56={History,References,labels,operationAudit};if(typeof module!=='undefined')module.exports=root.CsanadiHistory56;
})(globalThis);
