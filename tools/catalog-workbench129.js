/* 129: graphical catalog record workbench. Session-only, record-bound unsaved inputs. */
(()=>{'use strict';
const owners=new WeakMap(),map=w=>{let m=owners.get(w);if(!m){m=new Map();owners.set(w,m);}return m;};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),key=(kind,id)=>JSON.stringify([kind,id]);
function make(kind,form,fields,review,reset,fresh){
 let owner=null,record=null,base=null,conflict=false;
 const head=document.createElement('section');head.className='catalog129-state';head.setAttribute('aria-label','Rekord bevitelállapota');
 const info=document.createElement('p');info.className='catalog129-message';info.setAttribute('role','status');
 const discard=document.createElement('button'),restore=document.createElement('button');for(const b of [discard,restore])b.type='button';discard.id=kind+'129-discard';restore.id=kind+'129-restore';discard.textContent='Bevitel elvetése';restore.textContent='Korábbi bevitel átvétele';head.append(info,restore,discard);form.prepend(head);
 const current=()=>owner&&record?map(owner).get(key(kind,record.id)):undefined;
 const values=()=>Object.fromEntries(Object.entries(fields).map(([k,n])=>[k,n.type==='checkbox'?n.checked:n.value]));
 const write=v=>{for(const [k,n] of Object.entries(fields)){if(n.type==='checkbox')n.checked=v[k]===true;else n.value=v[k]??'';}};
 function paint(){const d=current();const msg=conflict?'A rekord alapja megváltozott. A régi bevitel nem töltődött be.':d?'Nem mentett rekordbevitel · csak ebben a munkamenetben.':'Nincs nem mentett rekordbevitel.';if(info.textContent!==msg)info.textContent=msg;restore.hidden=!conflict;discard.hidden=!d;for(const n of Object.values(fields)){if(n.type==='checkbox')n.disabled=conflict;else n.readOnly=conflict;}review.disabled=conflict;}
 function capture(){if(!owner||!record||!fresh()||conflict)return;const v=values(),m=map(owner),id=key(kind,record.id);if(same(v,base))m.delete(id);else m.set(id,{signature:JSON.stringify(record),values:v});paint();}
 function open(w,r,original){owner=w;record=structuredClone(r);base={...original};const d=current();conflict=!!d&&d.signature!==JSON.stringify(record);write(d&&!conflict?d.values:base);paint();}
 function close(){owner=null;record=null;base=null;conflict=false;}
 function clear(){if(owner&&record)map(owner).delete(key(kind,record.id));}
 discard.onclick=()=>{if(!fresh()||!record||!current()||!confirm('Elveted a nem mentett rekordbevitelt? A projekt adatai nem változnak.'))return;clear();conflict=false;write(base);reset();paint();};
 restore.onclick=()=>{const d=current();if(!fresh()||!conflict||!d||!confirm('Átveszed a régi bevitelt az aktuális rekord alapjára? A mentéshez külön ellenőrzés szükséges.'))return;conflict=false;write(d.values);reset();capture();};
 for(const n of Object.values(fields))n.addEventListener('input',capture);
 return {open,close,clear,capture,guard(){if(conflict)throw Error('Előbb vizsgáld felül vagy vesd el a korábbi bevitelt.');},has(w,id){return !!w&&map(w).has(key(kind,id));},count(w){return w?[...map(w).keys()].filter(k=>JSON.parse(k)[0]===kind).length:0;}};
}
window.addEventListener('beforeunload',e=>{if(globalThis.CsanadiCatalogWorkbench129.has(ws)){e.preventDefault();e.returnValue='';}});
globalThis.CsanadiCatalogWorkbench129=Object.freeze({make,has:w=>!!w&&!!owners.get(w)?.size,
 // 131: copy-only bridge; imported input is not a transaction.
 entries:w=>w?structuredClone([...map(w)]):[],count:w=>w?map(w).size:0,
 merge(w,rows){const m=map(w);for(const [k,v] of rows)if(m.has(k)&&!same(m.get(k),v))throw Error('Eltérő helyi rekordbevitel: '+k);for(const [k,v] of rows)m.set(k,structuredClone(v));}
});
})();
