export const fold=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('hu-HU');
/** Map normalized UTF-16 offsets back to whole original graphemes when folding changes length.
 * Do not change the search scoring or the text itself. */
export function foldedOffsets(value){
 const folded=fold(value);
 // Equal UTF-16 lengths alone do not guarantee grapheme boundaries (e.g. keycaps).
 if(/^[\x20-\x7e\t\n\u00c0-\u00ff\u0150\u0151\u0170\u0171]*$/u.test(value)&&folded.length===value.length&&value.normalize('NFC')===value)return {folded,start:i=>i,end:i=>i};
 if(typeof Intl.Segmenter!=='function')return null;
 const starts=[],ends=[],parts=[];
 for(const {segment,index} of new Intl.Segmenter('hu-HU',{granularity:'grapheme'}).segment(value)){
  const part=fold(segment);parts.push(part);for(let i=0;i<part.length;i++){starts.push(index);ends.push(index+segment.length);}
 }
 if(parts.join('')!==folded)return null;
 return {folded,start:i=>starts[i]??value.length,end:i=>i>0?(ends[i-1]??value.length):0};
}
export function highlightText(node,text,query){
 const value=String(text??''),terms=fold(query).split(/[^a-z0-9]+/).filter(Boolean).slice(0,12);if(!terms.length){node.textContent=value;return;}
 const offsets=foldedOffsets(value);if(!offsets){node.textContent=value;return;}const {folded}=offsets;
 const spans=[];for(const term of terms){let i=0;while((i=folded.indexOf(term,i))>=0){spans.push([offsets.start(i),offsets.end(i+term.length)]);i+=term.length;}}
 spans.sort((a,b)=>a[0]-b[0]);const merged=[];for(const span of spans){const prev=merged.at(-1);if(prev&&span[0]<=prev[1])prev[1]=Math.max(prev[1],span[1]);else merged.push(span);}
 node.replaceChildren();let pos=0;for(const [a,b] of merged){node.append(document.createTextNode(value.slice(pos,a)));const mark=document.createElement('mark');mark.className='search-highlight';mark.textContent=value.slice(a,b);node.append(mark);pos=b;}node.append(document.createTextNode(value.slice(pos)));
}