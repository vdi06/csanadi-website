/* 0.9.42 – private, typed dependency inventory. Read-only; no deletion authorization. */
(function(root){'use strict';
const O=root.CsanadiExtension73,S=root.CsanadiExtension74,T=root.CsanadiExtension76,L=root.CsanadiExtension78,W=root.CsanadiExtension79;
function build(org,staff,data,links,workflow){
 const nodes=new Map(),edges=[],seen=new Set();
 function node(type,id){if(typeof id!=='string'||!id)return;const prior=nodes.get(id);if(prior&&prior.type!==type)throw Error('Ütköző gráfazonosító: '+id);nodes.set(id,{id,type});}
 function edge(from,to,type){if(!from||!to)return;const key=JSON.stringify([from,to,type]);if(!seen.has(key)){seen.add(key);edges.push({from,to,type});}}
 for(const r of org.records)node('record',r.id);
 for(const r of org.units){node('unit',r.id);edge(r.id,r.parent,'unit-parent');for(const m of r.members)edge(r.id,m,'unit-member');}
 for(const r of staff.people){node('person',r.id);edge(r.id,r.unit,'person-unit');}
 for(const r of staff.communities){node('community',r.id);for(const m of r.members)edge(r.id,m,'community-member');edge(r.id,r.lead,'community-lead');}
 for(const r of data.assignments){node('assignment',r.id);edge(r.id,r.person,'assignment-person');edge(r.id,r.unit,'assignment-unit');}
 for(const r of data.partners){node('partner',r.id);edge(r.id,r.unit,'partner-unit');edge(r.id,r.contact,'partner-contact');}
 for(const r of data.contacts){node('contact',r.id);edge(r.id,r.owner,'contact-owner');}
 for(const r of data.moves){node('move',r.id);edge(r.id,r.unit,'move-unit');edge(r.id,r.parent,'move-parent');}
 for(const r of data.templates)node('template',r.id);
 for(const r of links){const id='alert:'+r.key,task='task:'+r.task;node('alert',id);node('task',task);edge(id,r.key.split('|')[1],'alert-record');edge(id,task,'alert-task');}
 for(const r of workflow){const id='workflow:'+r.key,alert='alert:'+r.key,task='task:'+r.task;node('workflow',id);node('task',task);edge(id,alert,'workflow-alert');edge(id,task,'workflow-task');}
 const byId=(a,b)=>a.id.localeCompare(b.id),ordered=[...nodes.values()].sort(byId);edges.sort((a,b)=>a.from.localeCompare(b.from)||a.to.localeCompare(b.to)||a.type.localeCompare(b.type));
 return {format:'csanadi-local-dependency-graph-v1',publishable:false,scope:'institutional-local-and-alert-workflow',nodes:ordered,edges,unresolved:edges.filter(e=>!nodes.has(e.from)||!nodes.has(e.to))};
}
function inspect(graph,id){if(!graph.nodes.some(n=>n.id===id))throw Error('Ismeretlen gráfcsomópont.');return {incoming:graph.edges.filter(e=>e.to===id),outgoing:graph.edges.filter(e=>e.from===id)};}
async function report(w,o={}){if(!w?.project.compatible)throw Error('Kompatibilis forrás szükséges.');const revision=w.rev;const [org,staff,data,linked,work]=await Promise.all([O.orgReport(w,o),S.staffReport(w,o),T.report(w,undefined,o),L.read(w,o),W.workflowReport(w,o)]);if(w.rev!==revision||o.signal?.aborted)throw Error('Elavult függőségi leltár.');return {...build(org,staff,data,linked.links,work.rows),revision};}
function inbox(report,day,filter='all'){
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)throw Error('Érvénytelen nap.');
 const links=new Map(report.links.map(r=>[r.key,r.task])),saved=new Map(report.rows.map(r=>[r.key,r]));const rows=[];
 for(const [key,task] of links){const r=saved.get(key),match=r?.task===task;rows.push({key,task,status:match?r.status:'unstarted',due:match?r.due:'',linked:true,overdue:!!(match&&r.due&&r.due<day&&r.status!=='done')});}
 for(const r of report.rows)if(links.get(r.key)!==r.task)rows.push({key:r.key,task:r.task,status:r.status,due:r.due,linked:false,overdue:false});
 const filters={all:r=>true,open:r=>r.linked&&r.status!=='done',overdue:r=>r.overdue,done:r=>r.linked&&r.status==='done',detached:r=>!r.linked};if(!Object.hasOwn(filters,filter))throw Error('Ismeretlen szűrő.');return rows.filter(filters[filter]).sort((a,b)=>Number(b.overdue)-Number(a.overdue)||(a.due||'9999').localeCompare(b.due||'9999')||a.key.localeCompare(b.key)||a.task.localeCompare(b.task));
}
function contrastReport(config){const pairs=[['text','background'],['text','surface'],['text','header'],['text','footer'],['muted','surface'],['accent','surface'],['link','surface'],['text','dialogSurface'],['buttonInk','buttonPrimary'],['buttonInk','buttonHover'],['buttonInk','buttonPressed']];return ['dark','light'].flatMap(mode=>{const palette=mode==='dark'?config.theme:config.appearance.light;return pairs.map(([fg,bg])=>{const foreground=fg==='buttonInk'?config.appearance.decorations.buttonInk:palette[fg],background=palette[bg],ratio=root.CsanadiDesign.contrast(foreground,background);return {mode,fg,bg,foreground,background,ratio,normal:ratio!==null&&ratio>=4.5,large:ratio!==null&&ratio>=3};});});}
root.CsanadiExtension80={build,inspect,report,inbox,contrastReport};if(typeof module!=='undefined')module.exports=root.CsanadiExtension80;
})(globalThis);
