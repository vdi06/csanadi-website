/* 0.9.12: ötrészes, forráshoz kötött helyi mentés; nem közzétételi formátum. */
(function(root){'use strict';
const Q=root.CsanadiCheckpoint47,SP=root.CsanadiSports49,T=root.CsanadiTasks49,D=root.CsanadiData;
const fmt='csanadi-five-part-checkpoint-v1',MAX=Q.MAX,MAX_FILE=Q.MAX_FILE,enc=new TextEncoder(),clone=structuredClone,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ok=(x,m)=>{if(!x)throw Error(m);};
const body=e=>({format:fmt,publishable:false,rc1:false,sourceId:e.sourceId,three:e.three,sport:e.sport,tasks:e.tasks});
function text(e){const t=JSON.stringify(e);ok(enc.encode(t).length<=MAX,'Túl nagy ötrészes mentés.');return t;}
const hash=e=>D.sha(enc.encode(text(e)));
function envelope(e){ok(e&&eq(Object.keys(e).sort(),['format','publishable','rc1','sourceId','three','sport','tasks','digest'].sort())&&e.format===fmt&&e.publishable===false&&e.rc1===false&&/^[a-f0-9]{64}$/.test(e.sourceId)&&/^[a-f0-9]{64}$/.test(e.digest)&&e.three?.sourceId===e.sourceId&&e.sport?.sourceId===e.sourceId&&e.tasks?.sourceId===e.sourceId,'Hibás vagy idegen ötrészes mentés.');text(e);return e;}
function sportState(m){return {rows:clone(m.rows),past:clone(m.past),future:clone(m.future)};}
function installSport(m,s){m.rows=clone(s.rows);m.past=clone(s.past);m.future=clone(s.future);m.rev++;}
class FivePart{
 constructor(three,sport,getTasks,setTasks){this.three=three;this.sport=sport;this.getTasks=getTasks;this.setTasks=setTasks;this.tokens=new WeakMap();this.history=null;}
 version(){return [this.three.version(),this.sport.rev,JSON.stringify(this.getTasks())];}
 check(v,o={}){ok(eq(v,this.version())&&!o.signal?.aborted,'Az ötrészes mentés vagy előnézet elavult, illetve megszakadt.');}
 async pack(o={}){const v=this.version(),tasks=T.validate(this.getTasks(),this.sport.sourceId),three=await this.three.pack(o),sport=await this.sport.pack();ok(three.sourceId===sport.sourceId,'Eltérő forrásprojektek.');const b=body({sourceId:three.sourceId,three,sport,tasks}),e={...b,digest:await hash(b)};envelope(e);this.check(v,o);return e;}
 async inspect(raw,o={}){const v=this.version(),e=clone(envelope(raw));ok(e.sourceId===this.sport.sourceId,'Eltérő forrásprojekt.');ok(await hash(body(e))===e.digest,'Sérült ötrészes mentés.');const tasks=T.validate(e.tasks,e.sourceId),sport=await this.sport.inspect(e.sport),three=await this.three.inspect(e.three,o);this.check(v,o);const p=Object.freeze({sourceId:e.sourceId,jsonCount:three.jsonCount,binCount:three.files.length,planCount:three.plans.length,sportCount:sport.rows.length,taskCount:tasks.rows.length});this.tokens.set(p,{v,three,sport,tasks});return p;}
 apply(p){const x=this.tokens.get(p);ok(x,'Ismeretlen vagy felhasznált előnézet.');this.check(x.v);const before={sport:sportState(this.sport),tasks:clone(this.getTasks())},after={sport:{rows:x.sport.rows,past:[],future:[]},tasks:x.tasks};this.three.apply(x.three);installSport(this.sport,after.sport);this.setTasks(clone(after.tasks));this.tokens.delete(p);this.history={before,after,side:'after',version:this.version()};}
 can(dir){const h=this.history;return ['undo','redo'].includes(dir)&&!!h&&h.side===(dir==='undo'?'after':'before')&&eq(h.version,this.version())&&this.three.can(dir);}
 move(dir){ok(this.can(dir),'Az ötrészes előzmény már nem aktuális.');const h=this.history,side=dir==='undo'?'before':'after';this.three.move(dir);installSport(this.sport,h[side].sport);this.setTasks(clone(h[side].tasks));h.side=side;h.version=this.version();}
}
// Ugyanaz a hitelesített titkosítási boríték, eltérő, szigorúan ellenőrzött belső formátum.
async function seal(e,password){envelope(e);return Q.seal(e,password);}
async function unseal(e,password){return envelope(await Q.unseal(e,password));}
function deadlines(tasks,today){const t=T.validate(tasks,tasks.sourceId);ok(/^\d{4}-\d{2}-\d{2}$/.test(today)&&!isNaN(Date.parse(today+'T00:00:00Z'))&&new Date(today+'T00:00:00Z').toISOString().slice(0,10)===today,'Hibás viszonyítási dátum.');return t.rows.filter(r=>r.due&&r.due<=today).map(r=>({id:r.id,due:r.due,state:r.state,level:r.due<today?'overdue':'today'})).sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id));}
root.CsanadiCheckpoint50={FivePart,fmt,MAX,MAX_FILE,seal,unseal,deadlines};if(typeof module!=='undefined')module.exports=root.CsanadiCheckpoint50;
})(globalThis);
