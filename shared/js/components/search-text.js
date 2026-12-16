export const fold=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('hu-HU');
/** Map normalized UTF-16 offsets back to whole original graphemes when folding changes length.
 * Do not change the search scoring or the text itself. */
let segmenter;
export function foldedOffsets(value,folded=fold(value)){
 // Equal UTF-16 lengths alone do not guarantee grapheme boundaries (e.g. keycaps).
 if(/^[\x20-\x7e\t\n\u00c0-\u00ff\u0150\u0151\u0170\u0171]*$/u.test(value)&&folded.length===value.length&&value.normalize('NFC')===value)return {folded,start:i=>i,end:i=>i};
 if(typeof Intl.Segmenter!=='function')return null;
 const starts=[],ends=[],parts=[];
 for(const {segment,index} of (segmenter??=new Intl.Segmenter('hu-HU',{granularity:'grapheme'})).segment(value)){
  const part=fold(segment);parts.push(part);for(let i=0;i<part.length;i++){starts.push(index);ends.push(index+segment.length);}
 }
 if(parts.join('')!==folded)return null;
 return {folded,start:i=>starts[i]??value.length,end:i=>i>0?(ends[i-1]??value.length):0};
}
let lastQuery, lastTerms=[];
function highlightTerms(query){const key=String(query??'');if(key!==lastQuery){lastQuery=key;lastTerms=[...new Set(fold(key).split(/[^a-z0-9]+/).filter(Boolean).slice(0,12))];}return lastTerms;}
export function highlightText(node,text,query){
 const value=String(text??''),terms=highlightTerms(query);if(!terms.length){node.textContent=value;return;}
 const normalized=fold(value);if(!terms.some(term=>normalized.includes(term))){node.textContent=value;return;}
 const offsets=foldedOffsets(value,normalized);if(!offsets){node.textContent=value;return;}const {folded}=offsets;
 const spans=[];for(const term of terms){let i=0;while((i=folded.indexOf(term,i))>=0){spans.push([offsets.start(i),offsets.end(i+term.length)]);i+=term.length;}}
 spans.sort((a,b)=>a[0]-b[0]);const merged=[];for(const span of spans){const prev=merged.at(-1);if(prev&&span[0]<=prev[1])prev[1]=Math.max(prev[1],span[1]);else merged.push(span);}
 const fragment=document.createDocumentFragment();let pos=0;for(const [a,b] of merged){fragment.append(document.createTextNode(value.slice(pos,a)));const mark=document.createElement('mark');mark.className='search-highlight';mark.textContent=value.slice(a,b);fragment.append(mark);pos=b;}fragment.append(document.createTextNode(value.slice(pos)));node.replaceChildren(fragment);
}
/** Commit a search only after IME composition, suppress its duplicate final input event. */
export function bindCommittedSearch(input,commit){
 let composing=false,committed=null;
 const start=()=>{composing=true;committed=null;};
 const end=()=>{composing=false;committed=input.value;commit(input.value);};
 const change=event=>{if(composing||event.isComposing)return;if(committed!==null&&committed===input.value){committed=null;return;}committed=null;commit(input.value);};
 input.addEventListener('compositionstart',start);input.addEventListener('compositionend',end);input.addEventListener('input',change);
 return ()=>{input.removeEventListener('compositionstart',start);input.removeEventListener('compositionend',end);input.removeEventListener('input',change);};
}
