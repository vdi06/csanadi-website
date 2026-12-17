import {addTimelineControls} from './timeline-controls.js?v=5.9.143';
import {element as el} from '../dom.js?v=5.9.143';
import {historyPeriodBounds} from './number-model.js?v=5.9.143';
export function historySlice(items,from,to){if(!Array.isArray(items)||!Number.isInteger(from)||!Number.isInteger(to)||from>to)return [];return items.filter(x=>{const bounds=historyPeriodBounds(x?.period);return bounds&&bounds.from<=to&&bounds.to>=from;});}
export function createHistoryExplorer(items){
const indexed=items.map(item=>({item,bounds:historyPeriodBounds(item?.period)})).filter(x=>x.bounds);const ranges=indexed.map(x=>x.bounds);if(!ranges.length)throw Error('Nincs értelmezhető történeti év.');
const min=Math.min(...ranges.map(r=>r.from)),max=Math.max(...ranges.map(r=>r.to));let from=min,to=max;
const a=el('input',{className:'form-range-input',attributes:{type:'range',min,max,value:min,'aria-label':'Idővonal kezdőéve'}}),b=el('input',{className:'form-range-input',attributes:{type:'range',min,max,value:max,'aria-label':'Idővonal záróéve'}});
const status=el('p',{attributes:{role:'status'}}),list=el('ol',{className:'numbers-history-list'}),reset=el('button',{text:'Teljes idővonal',className:'numbers-detail-button',attributes:{type:'button'}});
function draw(){const hits=indexed.filter(x=>x.bounds.from<=to&&x.bounds.to>=from).map(x=>x.item);status.textContent=`${from}–${to}: ${hits.length} mérföldkő`;list.replaceChildren(...hits.map(x=>el('li',{},el('strong',{text:x.period+' – '+x.title}),el('p',{text:x.description}),el('a',{text:'Forrás megnyitása',attributes:{href:x.source,target:'_blank'}}))));}
const tools=addTimelineControls(list,'Iskolatörténeti idővonal',{minimum:220});
const panel=el('div',{},el('p',{text:'Válogatott, forrásolt mérföldkövek; nem teljes intézménytörténet. A csúszkák az időtartományt szűkítik.'}),el('div',{className:'numbers-filters'},el('label',{},el('span',{text:'Kezdőév'}),a),el('label',{},el('span',{text:'Záróév'}),b),reset),status,tools.controls,list);
const live=()=>panel.isConnected&&!panel.closest('[hidden],[inert],details:not([open]),dialog:not([open])');
const valid=v=>v!==''&&Number.isSafeInteger(Number(v))&&Number(v)>=min&&Number(v)<=max;
function sync(){a.value=String(from);b.value=String(to);draw();}
a.addEventListener('input',()=>{if(!live()||a.disabled)return;if(valid(a.value))from=Math.min(Number(a.value),to);sync();});
b.addEventListener('input',()=>{if(!live()||b.disabled)return;if(valid(b.value))to=Math.max(Number(b.value),from);sync();});
reset.addEventListener('click',()=>{if(!live()||reset.disabled)return;from=min;to=max;sync();});
sync();panel.getRange=()=>({from,to,zoom:tools.getZoom()});panel.setRange=value=>{if(!value||!Number.isSafeInteger(value.from)||!Number.isSafeInteger(value.to))return;from=Math.min(max,Math.max(min,value.from));to=Math.max(from,Math.min(max,value.to));sync();tools.setZoom(value.zoom);};return panel;
}
