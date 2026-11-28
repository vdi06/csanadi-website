/** A legfelső egyedi modál kapja a fókuszt. Az eredeti inert-állapotot
 * egymásra nyitott vagy fordított sorrendben bezárt ablakoknál is megőrizzük. */
const stack=[];
const original=new Map();
function refreshIsolation(){
 for(const [node,wasInert] of original) node.inert=wasInert;
 original.clear();
 const overlay=stack.at(-1)?.overlay;
 for(let branch=overlay;branch&&branch!==document.body;){
  const parent=branch.parentElement||branch.parentNode;if(!parent)break;
  for(const node of parent.children||[]){
   if(node===branch||!node||typeof node!=='object')continue;
   if(!original.has(node))original.set(node,Boolean(node.inert));
   node.inert=true;
  }
  branch=parent;
 }
}
export function isolateModal(overlay){
 const entry={overlay};stack.push(entry);refreshIsolation();
 return ()=>{const i=stack.indexOf(entry);if(i<0)return;stack.splice(i,1);refreshIsolation();};
}
