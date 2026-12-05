/** Egyedi modálok: a legfelső csatlakoztatott ablak izolációja. */
const stack=[];
const original=new Map();
let observer=null,lockedBody=null,originalOverflow="";
function refreshIsolation(){
 const body=document.body;
 // A rendererváltás vagy külső DOM-törlés nem hagyhat inert oldalt.
 for(let i=stack.length-1;i>=0;i--)if(!body?.contains(stack[i].overlay))stack.splice(i,1);
 const overlay=stack.at(-1)?.overlay,required=new Set();
 for(let branch=overlay;branch&&branch!==body;){
  const parent=branch.parentElement||branch.parentNode;if(!parent)break;
  for(const node of parent.children||[])if(node!==branch&&node&&typeof node==='object')required.add(node);
  branch=parent;
 }
 // Csak a megváltozott izolációt írjuk át; az állandó háttér nem villan fel.
 for(const [node,wasInert] of original)if(!required.has(node)){node.inert=wasInert;original.delete(node);}
 for(const node of required){if(!original.has(node))original.set(node,Boolean(node.inert));if(!node.inert)node.inert=true;}
 if(!stack.length){
  observer?.disconnect();observer=null;
  if(lockedBody){lockedBody.style.overflow=originalOverflow;lockedBody=null;originalOverflow="";}
 }
}
export function isolateModal(overlay){
 if(!document.body?.contains(overlay))return ()=>{};
 if(!stack.length){lockedBody=document.body;originalOverflow=lockedBody.style.overflow||"";lockedBody.style.overflow="hidden";}
 const entry={overlay};stack.push(entry);refreshIsolation();
 // Frissítések új vezérlőket szúrhatnak a háttérbe a modál élettartama alatt.
 if(!observer&&typeof MutationObserver==='function'){
  observer=new MutationObserver(refreshIsolation);observer.observe(document.body,{childList:true,subtree:true});
 }
 return ()=>{const i=stack.indexOf(entry);if(i<0)return;stack.splice(i,1);refreshIsolation();};
}
