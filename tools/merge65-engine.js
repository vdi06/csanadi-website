/* 0.9.27: combined legacy metadata and quarantine recovery. No publication or deletion. */
(function(root){'use strict';
const K=root.CsanadiCatalog,M=root.CsanadiMerge64;
const ok=(x,m)=>{if(!x)throw Error(m);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),tokens=new WeakMap();
async function inspect(ws,vault,raw,o={}){
 const rev=ws.rev,vr=vault.rev;
 const binary=await M.inspect(ws,vault,raw,o);
 ok(binary.report.deletions.length===0,'A kombinált átvétel törlési kérelmet nem alkalmazhat. Használd a külön karantén-előnézetet.');
 const inputs=[[K.MEDIA,raw.media,'media'],[K.DOC,raw.documents,'documents']],rows=[];
 for(const [path,data,id] of inputs){const before=await ws.project.readJson(path),after={release:ws.project.config.release,id,schema:'domain-1',data:structuredClone(data)};ok(!ws.changes.has(path)||same(ws.changes.get(path).after,after),'Eltérő meglévő katalóguspiszkozat: '+path);rows.push({path,before,after});}
 const ready=await K.prepare(ws,rows);
 ok(ws.rev===rev&&vault.rev===vr&&!o.signal?.aborted,'Elavult vagy megszakított előnézet.');
 const report={format:'csanadi-legacy-combined-v1',publishable:false,metadataChanges:ready.filter(r=>!same(r.before,r.after)).map(r=>r.path),files:binary.report.files,added:binary.report.added,deletionsApplied:false,assetsAttached:false};
 const token=Object.freeze({report:structuredClone(report)});tokens.set(token,{ws,vault,rev,vr,binary,ready});return token;
}
function apply(ws,vault,token){const x=tokens.get(token);ok(x&&x.ws===ws&&x.vault===vault&&ws.rev===x.rev&&vault.rev===x.vr,'Elavult vagy ismeretlen kombinált előnézet.');const n=M.apply(ws,vault,x.binary);K.commit(ws,x.ready);tokens.delete(token);return {added:n,metadataChanges:x.ready.filter(r=>!same(r.before,r.after)).length};}
root.CsanadiMerge65={inspect,apply};if(typeof module!=='undefined')module.exports=root.CsanadiMerge65;
})(globalThis);
