/* 0.9.46 – verified image workbench to existing local versioned release queue. */
(function(root){'use strict';
const E=root.CsanadiExtension83, S=root.CsanadiSecurity, MR=root.CsanadiMediaRelease, D=root.CsanadiData, K=root.CsanadiCatalog, I=root.CsanadiIntegration52;
const ok=(v,m)=>{if(!v)throw Error(m);},plans=new WeakMap();
function guard(w,q,rev,qrev,o){ok(w?.project.compatible&&w.rev===rev&&q.rev===qrev&&!o?.signal?.aborted,'Elavult vagy megszakított képterv.');}
async function preview(w,q,id,derivative,o={}){
 const rev=w.rev,qrev=q.rev;guard(w,q,rev,qrev,o);E.assertDerivative(w,id,derivative);
 const cat=w.changes.get(K.MEDIA)?.after??await w.project.readJson(K.MEDIA),row=cat.data.items.find(r=>r.id===id);
 ok(row?.provenance==='illustration','Csak illusztráció cserélhető; intézményi fénykép nem.');
 const record=await S.stage(new File([derivative.blob],`edited-${id}.webp`,{type:'image/webp'}),row.title);
 ok(record.sha256===derivative.sha256,'Eltérő derivált lenyomat.');
 const old=q.rows.find(r=>I.target(r)==='media:'+id),fields={operation:'replace',id,category:row.category,href:row.href,title:row.title,alt:row.alt,caption:row.caption,...(old?{identitySha:MR.identity(old.record,old.fields)}:{})};
 const t=await MR.create(w,record,fields),overlay=MR.overlay(w,t),recipe=MR.recipe(w,t),files=[];
 for(const [path,bytes] of overlay.files)if(path!==K.MEDIA){const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));try{files.push(Object.freeze({path,width:bitmap.width,height:bitmap.height,bytes:bytes.length,sha256:await D.sha(bytes)}));}finally{bitmap.close();}}
 // Exercise the same queue schema, target uniqueness, capacity and version limits before approval.
 const trial=new I.Queue();trial.set(q.rows);const replace=trial.rows.some(r=>I.target(r)===I.target(recipe));if(replace)I.replaceVersion(trial,recipe);else trial.add(recipe);
 guard(w,q,rev,qrev,o);
 const token=Object.freeze({id,revision:rev,queueRevision:qrev,replace,sourceSha256:derivative.sourceSha256,derivativeSha256:derivative.sha256,files:Object.freeze(files),publishable:false});
 plans.set(token,{w,q,recipe});return token;
}
function apply(w,q,token,o={}){const p=plans.get(token);ok(p?.w===w&&p.q===q,'Ismeretlen képterv.');guard(w,q,token.revision,token.queueRevision,o);if(token.replace)I.replaceVersion(q,p.recipe);else q.add(p.recipe);plans.delete(token);return q.rows.findIndex(r=>I.target(r)==='media:'+token.id);}
root.CsanadiExtension84={preview,apply};if(typeof module!=='undefined')module.exports=root.CsanadiExtension84;
})(globalThis);
