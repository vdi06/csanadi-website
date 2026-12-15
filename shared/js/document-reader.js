import {withLocalPersonalLock} from "./components/local-files.js?v=5.9.113";
import {attachWindowTools} from "./components/window-tools30.js?v=5.9.113";
import {readDocumentPosition,saveDocumentPosition,removeDocumentPosition} from "./state/document-bookmarks.js?v=5.9.113";
import {fetchJSON,fetchText,awaitAbortable} from "./data/json-transport.js?v=5.9.113";
import {ASSET_REVISION,CONTENT_RELEASE} from "./data/release-check.js?v=5.9.113";
import {recordDataLoad} from "./layout-health.js?v=5.9.113";
import {fold} from "./components/search-text.js?v=5.9.113";
import { element } from "./dom.js?v=5.9.113";
/** A dokumentumot NEM új lapon, hanem saját vezérlésű <dialog> olvasóban nyitja. */
const el=element;
const pdfModuleUrl="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.mjs";
const workerUrl="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.mjs";
let pdfModulePromise=null;
const textCache=new Map();
const validPageTexts=(texts,count)=>Array.isArray(texts)&&Number.isSafeInteger(count)&&count>0&&texts.length===count&&Array.from(texts).every(t=>typeof t==='string'&&t.trim()&&t.length<=30000);
// Az egyazon azonosítójú, de időközben lecserélt dokumentum külön betöltés.
export async function documentText(item){
 const id=item?.id,count=item?.pageCount??item?.pages?.length;
 if(typeof id!=='string'||!/^[a-z0-9-]{1,120}$/.test(id)||item.status!=='available'||item.kind!=='pdf'||!Number.isSafeInteger(count)||count<1)throw Error('Nincs szöveges előnézet.');
 if(item.pageTexts!==undefined){if(!validPageTexts(item.pageTexts,count))throw Error('Hibás szöveges előnézet.');return item.pageTexts.slice();}
 if(item.pageTextSource!==true)throw Error('Nincs szöveges előnézet.');
 const signature=JSON.stringify([item.file,item.date,count]),previous=textCache.get(id);
 if(previous?.signature===signature)return (await previous.job).slice();
 const job=(async()=>{
  const start=performance.now();
  try{
   const u=new URL('../data/documents/text/'+id+'.json',import.meta.url);u.searchParams.set('v',ASSET_REVISION);
   const {data,bytes}=await fetchJSON(u,{timeout:8000,maxBytes:4000000,cache:previous?'no-store':undefined});
   if(data?.schema!=='document-text-1'||data.release!==CONTENT_RELEASE||data.id!==id||!validPageTexts(data.pageTexts,count))throw Error('Hibás szöveges előnézet.');
   recordDataLoad('domain','document-text',bytes,performance.now()-start);return data.pageTexts;
  }catch(e){recordDataLoad('domain','document-text',0,0,false);throw e;}
 })();
 const entry={signature,job};textCache.set(id,entry);
 try{return (await job).slice();}catch(e){if(textCache.get(id)===entry)textCache.delete(id);throw e;}
}

/** Literal accent-insensitive line search; bounded output, never interprets document markup. */
export function findDocumentLines(contents,query){
 if(typeof contents!=='string'||contents.length>300000||typeof query!=='string'||query.length>160)throw Error('Érvénytelen keresés.');
 const needle=fold(query.trim());if(!needle)return {count:0,lines:[]};let count=0;const lines=[];
 for(const [index,line] of contents.split(/\r\n|\n|\r/).entries()){if(!fold(line).includes(needle))continue;count++;if(lines.length<100)lines.push({number:index+1,text:line.length>500?line.slice(0,500)+'…':line});}return {count,lines};
}
const getPdfModule=()=> pdfModulePromise??=import(pdfModuleUrl).catch((err)=>{pdfModulePromise=null;throw err;});
export function createDocumentReader(scope,platform,{loadPdfModule=getPdfModule,timeout=15000,fallbackFocus=null}={}){
  const deadline=Number.isFinite(timeout)&&timeout>0?Math.min(timeout,60000):15000;
  const uid=`${platform}-document-reader`;
  const dialog=el("dialog",{className:`document-reader ${platform}-document-reader`,attributes:{
    "aria-labelledby":`${uid}-title`,"aria-describedby":`${uid}-summary`
  }});
  const title=el("h2",{className:"document-reader-title",attributes:{id:`${uid}-title`}});
  const summary=el("p",{className:"document-reader-summary",attributes:{id:`${uid}-summary`}});
  const closeButton=el("button",{className:"document-reader-action document-reader-close",text:"Bezárás ×",attributes:{type:"button","aria-label":"Dokumentumnézegető bezárása"}});
  const prev=el("button",{className:"document-reader-action",text:"Előző",attributes:{type:"button","aria-label":"Előző dokumentumoldal"}});
  const next=el("button",{className:"document-reader-action",text:"Következő",attributes:{type:"button","aria-label":"Következő dokumentumoldal"}});
  const pageLabel=el("output",{className:"document-reader-page",attributes:{"aria-live":"polite"}});
  const minus=el("button",{className:"document-reader-action",text:"−",attributes:{type:"button","aria-label":"Kicsinyítés"}});
  const plus=el("button",{className:"document-reader-action",text:"+",attributes:{type:"button","aria-label":"Nagyítás"}});
  const zoomRange=el("input",{className:"form-range document-reader-range",attributes:{type:"range",min:"0.65",max:"2.1",step:"0.05","aria-label":"Dokumentum nagyítása"}});
  const zoomLabel=el("output",{className:"document-reader-zoom",attributes:{"aria-live":"polite"}});
  const textToggle=el("button",{className:"document-reader-action",text:"Szöveges nézet",attributes:{type:"button","aria-pressed":"false"}});
  const download=el("a",{className:"document-reader-action document-reader-download",text:"Letöltés",attributes:{download:""}});
  const bookmark=el("button",{className:"document-reader-action",text:"Könyvjelző mentése",attributes:{type:"button"}});
  const resume=el("button",{className:"document-reader-action",text:"Mentett olvasási hely",attributes:{type:"button"}});
  const forget=el("button",{className:"document-reader-action",text:"Könyvjelző törlése",attributes:{type:"button"}});
  const share=el("a",{className:"document-reader-action",text:"Hivatkozás a dokumentumhoz"});
  const bookmarkStatus=el("p",{className:"document-reader-bookmark-status",attributes:{role:"status"}});
  const controls=el("div",{className:"document-reader-controls",attributes:{"aria-label":"Dokumentum megtekintésének vezérlése"}},prev,pageLabel,next,minus,zoomLabel,plus,zoomRange,textToggle,download,bookmark,resume,forget,share);
  const status=el("p",{className:"document-reader-status",attributes:{role:"status","aria-live":"polite"}});
  const stage=el("div",{className:"document-reader-stage",attributes:{tabindex:"0","aria-label":"Dokumentum olvasási területe"}});
  const body=el("div",{className:"document-reader-content"},
    el("header",{className:"document-reader-header"},el("div",{},title,summary),closeButton),controls,bookmarkStatus,status,stage);
  dialog.append(body); scope.append(dialog);const windowTools=attachWindowTools(dialog,controls,{kind:"document"});
  let current=null,doc=null,loadingJob=null,task=null,page=1,count=1,zoom=1,plain=false,seq=0,openSeq=0,returnFocus=null;
  let restoreAfterRender=null, destroyed=false,pdfController=null,renderController=null;
  // PDF.js destroy() is asynchronous. Close/reopen must cancel the loading
  // task as well as a render task; failures during disposal are not UI errors.
  function disposePdf(){
    pdfController?.abort();pdfController=null;renderController?.abort();renderController=null;
    try{task?.cancel?.();}catch{}task=null;releaseCanvases();
    const job=loadingJob,loaded=doc;loadingJob=null;doc=null;
    try{const pending=job?job.destroy?.():loaded?.destroy?.();Promise.resolve(pending).catch(()=>{});}catch{}
  }
  function releaseCanvases(){for(const canvas of stage.querySelectorAll("canvas")){canvas.width=0;canvas.height=0;}}
  const position=()=>({page,zoom,plain,top:stage.scrollTop,left:stage.scrollLeft});
  function updateBookmarks(){const saved=current&&readDocumentPosition(current);const focused=document.activeElement;resume.hidden=forget.hidden=!saved;resume.textContent=saved?`Mentett hely: ${saved.page}. oldal`:"Mentett olvasási hely";if(!saved&&(focused===resume||focused===forget)&&dialog.open) (bookmark.disabled?closeButton:bookmark).focus({preventScroll:true});}
  const liveReader=()=>!destroyed&&dialog.open&&dialog.isConnected&&!!current;
  const livePdf=()=>liveReader()&&current.kind==="pdf";
  const owned=(node,parent=controls,ignoreDisabled=false)=>liveReader()&&dialog.contains(parent)&&parent.contains(node)&&node.isConnected&&(ignoreDisabled||!node.disabled)&&!node.closest('[hidden],[inert]');
  const canFocus=node=>node?.isConnected&&!node.disabled&&!node.closest?.('[hidden],[inert]')&&!!node.getClientRects?.().length;
  function onStorage(event){if(!liveReader()||event.key!==null&&event.key!=="csanadi.document-bookmarks.v1")return;try{if(event.storageArea&&event.storageArea!==globalThis.localStorage)return;}catch{return;}updateBookmarks();}
  window.addEventListener("storage",onStorage);
  function applyRestoredPosition(ticket,turn){const target=restoreAfterRender;if(!target||ticket!==openSeq||turn!==seq||!dialog.open)return;const apply=()=>{if(restoreAfterRender===target&&ticket===openSeq&&turn===seq&&dialog.open){stage.scrollTop=target.top||0;stage.scrollLeft=target.left||0;}};requestAnimationFrame(apply);for(const img of stage.querySelectorAll("img"))img.addEventListener("load",apply,{once:true});}
  function bookmarkBusy(value){bookmark.disabled=forget.disabled=value;bookmarkStatus.setAttribute('aria-busy',String(value));}
  async function changeBookmark(remove){
    const item=current,ticket=openSeq,where=position(),live=()=>!destroyed&&dialog.open&&dialog.isConnected&&current===item&&openSeq===ticket;
    if(!item||!live()||!owned(remove?forget:bookmark)||bookmark.disabled||remove&&forget.hidden)return;
    bookmarkBusy(true);bookmarkStatus.textContent=remove?'Könyvjelző törlése…':'Könyvjelző mentése…';
    try{const ok=await withLocalPersonalLock(()=>remove?removeDocumentPosition(item):saveDocumentPosition(item,where),{isCurrent:()=>live()&&owned(remove?forget:bookmark,controls,true)});if(!live())return;bookmarkStatus.textContent=ok?(remove?'Könyvjelző törölve.':'Könyvjelző mentve ezen az eszközön.'):(remove?'A könyvjelző nem törölhető.':'A könyvjelző nem menthető.');updateBookmarks();}
    catch{if(live())bookmarkStatus.textContent='A könyvjelzőművelet megszakadt vagy sikertelen.';}
    finally{if(live()){bookmarkBusy(false);if(remove&&forget.hidden&&document.activeElement===forget)bookmark.focus();}}
  }
  bookmark.addEventListener('click',()=>void changeBookmark(false));
  resume.addEventListener("click",()=>{if(!owned(resume)||resume.hidden)return;const saved=readDocumentPosition(current);if(!saved)return;page=saved.page;zoom=saved.zoom;plain=saved.plain;restoreAfterRender=saved;void render();bookmarkStatus.textContent="Mentett olvasási hely visszaállítása.";});
  forget.addEventListener('click',()=>void changeBookmark(true));
  function showStatus(message,busy=false){status.replaceChildren(...(busy?[el("span",{className:"spinner-border spinner-sm",attributes:{"aria-hidden":"true","data-csanadi-component":"publicSpinner"}})," "]:[]),...(message?[message]:[]));status.hidden=!message;stage.setAttribute("aria-busy",String(busy));}
  function updateButtons(){
    const pdf=current?.kind==="pdf";
    prev.hidden=next.hidden=pageLabel.hidden=minus.hidden=plus.hidden=zoomLabel.hidden=zoomRange.hidden=!pdf;
    textToggle.hidden=!pdf;
    prev.disabled=page<=1;next.disabled=page>=count;
    pageLabel.textContent=`${page}. / ${count}. oldal`;zoomLabel.textContent=`${Math.round(zoom*100)}%`;
    minus.disabled=zoom<=.65;plus.disabled=zoom>=2.1;zoomRange.value=String(zoom);
    textToggle.setAttribute("aria-pressed",String(plain));
    textToggle.disabled=!!current && current.kind==="pdf" && !doc && !current.pageTexts?.length && !current.pageTextSource;
  }
  async function render(retry=false){
    renderController?.abort();const controller=new AbortController();renderController=controller;
    const timer=setTimeout(()=>controller.abort(),deadline),ticket=openSeq;
    const pending=renderContent(controller.signal,retry),turn=seq;
    try{await pending;}finally{clearTimeout(timer);if(renderController===controller)renderController=null;applyRestoredPosition(ticket,turn);}
  }
  async function renderContent(signal,retry=false){
    if(!current||!dialog.open)return;
    const turn=++seq;try{task?.cancel?.();}catch{}task=null;releaseCanvases();stage.replaceChildren(); updateButtons();
    if(current.kind==="txt") {
      showStatus("Szöveges dokumentum betöltése…",true);
      try{
        const {text:contents}=await fetchText(current.file,{cache:retry?"no-store":"force-cache",maxBytes:1200000,signal}); if(turn!==seq||!dialog.open)return;
        if(contents.length>300000)throw new Error("A fájl túlságosan nagy az előnézethez.");
        const query=el('input',{className:'form-control',attributes:{type:'search',maxlength:'160','aria-label':'Keresés a szöveges dokumentumban',placeholder:'Keresés a dokumentumban'}}),search=el('button',{className:'document-reader-action',text:'Keresés',attributes:{type:'button'}}),found=el('div',{className:'document-reader-find-result'}),countLabel=el('p',{attributes:{role:'status','aria-live':'polite'}});
        const textView=el('pre',{className:'document-reader-text',text:contents});
        const sourceLines=contents.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g)||[];
        const back=el('button',{className:'document-reader-action',text:'Előző találat',attributes:{type:'button'}}),forward=el('button',{className:'document-reader-action',text:'Következő találat',attributes:{type:'button'}}),position=el('span',{attributes:{role:'status','aria-live':'polite'}}),nav=el('div',{className:'document-reader-hit-nav'},back,position,forward);
        let hits=[],active=-1;const update=()=>{nav.hidden=!hits.length;back.disabled=active<=0;forward.disabled=!hits.length||active>=hits.length-1;position.textContent=active<0?(hits.length?`${hits.length} elérhető találat`:''): `${active+1} / ${hits.length}. találat`;};
        const jump=index=>{if(!liveReader()||turn!==seq||!textView.isConnected||index<0||index>=hits.length)return;active=index;const row=hits[index],line=row.number-1,raw=sourceLines[line]??'';const mark=el('mark',{className:'document-reader-line-focus',text:raw,attributes:{tabindex:'-1','aria-label':`${row.number}. sor`,'aria-keyshortcuts':'Alt+ArrowDown Alt+ArrowUp'}});textView.replaceChildren(document.createTextNode(sourceLines.slice(0,line).join('')),mark,document.createTextNode(sourceLines.slice(line+1).join('')));for(const [i,hit] of [...found.children].entries())hit.setAttribute('aria-current',i===active?'true':'false');update();mark.focus?.({preventScroll:true});mark.scrollIntoView?.({block:'center',behavior:'instant'});};
        const reset=()=>{found.replaceChildren();hits=[];active=-1;textView.textContent=contents;countLabel.textContent='';update();};
        const run=()=>{if(!liveReader()||turn!==seq||!query.isConnected)return;reset();if(!query.value.trim()){countLabel.textContent='Írj be egy keresőkifejezést.';return;}try{const result=findDocumentLines(contents,query.value);hits=result.lines;countLabel.textContent=`${result.count} találati sor${result.count>100?' (az első 100 látható)':''}.`;for(const [i,row] of hits.entries()){const hit=el('button',{className:'document-reader-hit',text:`${row.number}. sor: ${row.text}`,attributes:{type:'button','aria-current':'false'}});hit.addEventListener('click',()=>jump(i));found.append(hit);}update();}catch(e){countLabel.textContent=e.message;}};
        back.addEventListener('click',()=>jump(active-1));forward.addEventListener('click',()=>jump(active+1));textView.addEventListener('keydown',e=>{if(e.altKey&&(e.key==='ArrowDown'||e.key==='ArrowUp')&&hits.length){e.preventDefault();jump(active+(e.key==='ArrowDown'?1:-1));}});search.addEventListener('click',run);query.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();run();}});query.addEventListener('input',reset);update();
        stage.append(el('div',{className:'document-reader-find'},query,search,countLabel,found),nav,textView);showStatus("");
      }catch(err){if(turn===seq&&dialog.open){showStatus("A dokumentum nem tölthető be. Próbáld újra, vagy használd a letöltést.");const button=el('button',{className:'document-reader-action',text:'Újrapróbálás',attributes:{type:'button'}});button.addEventListener('click',()=>{if(liveReader()&&turn===seq&&button.isConnected)void render(true);});stage.append(button);}}
      return;
    }
    if(current.kind!=="pdf"){
      const image=el("img",{className:"document-reader-picture",attributes:{src:current.file,alt:current.title}});image.addEventListener("error",()=>{if(turn===seq&&dialog.open)showStatus("A képes dokumentum nem tölthető be. Használd a letöltést.");},{once:true});stage.append(image);
      showStatus("");return;
    }
    if(plain && !doc && (current.pageTextSource||Array.isArray(current.pageTexts))) {
      showStatus('Szöveges előnézet betöltése…',true);try{const texts=await awaitAbortable(()=>documentText(current),signal);if(turn!==seq||!dialog.open)return;stage.append(el("div",{className:"document-reader-pdftext",attributes:{role:"document","aria-label":`${page}. oldal szövege`},text:texts[page-1]}));showStatus("A PDF szöveges előnézete látható.");}catch(e){if(turn!==seq||!dialog.open)return;showStatus('A szöveges előnézet átmenetileg nem érhető el.');const retry=el('button',{className:'document-reader-action',text:'Újrapróbálás',attributes:{type:'button'}});retry.addEventListener('click',()=>{if(liveReader()&&turn===seq&&retry.isConnected)void render();});stage.append(retry);}return;
    }
    if(plain && doc){
      showStatus("Oldalszöveg beolvasása…",true);
      try {
        const p=await awaitAbortable(()=>doc.getPage(page),signal),data=await awaitAbortable(()=>p.getTextContent(),signal);
        if(turn!==seq||!dialog.open)return;
        const cachedPageText=data.items.map((x)=>x.str||"").join(" ");
        stage.append(el("div",{className:"document-reader-pdftext",attributes:{role:"document","aria-label":`${page}. oldal szövege`},text:cachedPageText||"Ehhez az oldalhoz nem található kinyerhető szöveg."}));
        showStatus("");
      }catch(err){if(turn!==seq||!dialog.open)return;
        // If PDF.js cannot extract the page, the validated local text remains usable.
        try{const texts=await awaitAbortable(()=>documentText(current),signal);if(turn!==seq||!dialog.open)return;
          stage.append(el("div",{className:"document-reader-pdftext",attributes:{role:"document","aria-label":`${page}. oldal szövege`},text:texts[page-1]}));showStatus("A PDF szöveges előnézete látható.");
        }catch{if(turn===seq&&dialog.open)showStatus("A szöveges nézet nem tölthető be.");}
      }
      return;
    }
    if(doc){
      showStatus("PDF-oldal megjelenítése…",true);
      try {
        const p=await awaitAbortable(()=>doc.getPage(page),signal);
        if(turn!==seq||!dialog.open)return;
        const natural=p.getViewport({scale:1});
        if(!Number.isFinite(natural.width)||!Number.isFinite(natural.height)||natural.width<=0||natural.height<=0)throw Error("Hibás PDF geometria.");
        const ideal=Math.min(1.5,Math.max(.45,Math.min(850/natural.width,900/natural.height))) * zoom;
        const ratio=Math.min(2,window.devicePixelRatio||1);
        const viewport=p.getViewport({scale:ideal*ratio});
        if(!Number.isFinite(viewport.width)||!Number.isFinite(viewport.height)||viewport.width<1||viewport.height<1||viewport.width>8192||viewport.height>8192||viewport.width*viewport.height>16000000)throw Error("Túl nagy PDF előnézet.");
        const canvas=el("canvas",{className:"document-reader-canvas",attributes:{role:"img","aria-label":`${current.title}, ${page}. oldal`}});
        canvas.width=Math.round(viewport.width);canvas.height=Math.round(viewport.height);
        canvas.style.width=`${Math.round(viewport.width/ratio)}px`;
        canvas.style.height=`${Math.round(viewport.height/ratio)}px`;
        stage.append(canvas);
        task=p.render({canvasContext:canvas.getContext("2d"),canvas,viewport});
        await awaitAbortable(()=>task.promise,signal);
        if(turn===seq && dialog.open)showStatus("");
      }catch(err){if(turn===seq){try{task?.cancel?.();}catch{}task=null;releaseCanvases();showStaticPage(turn);}}
      return;
    }
    showStaticPage(turn);
  }
  function showStaticPage(turn){
    if(turn!==seq||!dialog.open)return;
    stage.replaceChildren();
    const src=current.pages?.[page-1];
    if(!src){showStatus("A PDF előnézete nem érhető el. A fájl letölthető, de külön böngészőlap nem nyílik meg.");return;}
    const image=el("img",{className:"document-reader-preview",attributes:{src,alt:`${current.title} – ${page}. oldal képes előnézete`,decoding:"async"}});
    image.style.width=`${Math.round(100*zoom)}%`;
    image.addEventListener("error",()=>{if(turn===seq&&dialog.open)showStatus("A képes előnézet nem tölthető be. Használd a letöltést.");},{once:true});stage.append(image);
    showStatus("A PDF képes előnézete látható. A dinamikus PDF-megjelenítő jelenleg nem érhető el.");
  }
  async function preparePdf(openId){
    count=Math.max(1,current.pageCount||current.pages?.length||1); updateButtons();
    showStatus("PDF-olvasó betöltése…",true);
    const controller=new AbortController();pdfController?.abort();pdfController=controller;
    const timer=setTimeout(()=>controller.abort(),deadline);
    try{
      const lib=await awaitAbortable(loadPdfModule,controller.signal);if(openId!==openSeq||!dialog.open)return;
      lib.GlobalWorkerOptions.workerSrc=workerUrl;
      const job=lib.getDocument({url:current.file,withCredentials:false});loadingJob=job;
      const d=await awaitAbortable(()=>job.promise,controller.signal);if(openId!==openSeq||!dialog.open)return;
      if(!Number.isSafeInteger(d?.numPages)||d.numPages<1)throw Error("Hibás PDF oldalszám.");
      doc=d;count=d.numPages;page=Math.max(1,Math.min(page,count));await render();
    }catch(err){if(openId!==openSeq||!dialog.open)return;disposePdf();await render();}
    finally{clearTimeout(timer);if(pdfController===controller)pdfController=null;}
  }
  function open(item,trigger,state=null){
    // The public reader also defends its own direct URL sink. Catalog validation
    // is stricter (documents/); the reader accepts only local asset paths.
    if(destroyed||!item||item.status!=="available"||typeof item.file!=="string"||!/^\.\/shared\/assets\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:pdf|txt|png|jpg|webp)$/.test(item.file))return;
    openSeq++;seq++;disposePdf();bookmarkBusy(false);current=item;stage.scrollTop=0;stage.scrollLeft=0;page=1;count=item.pageCount||item.pages?.length||1;zoom=1;plain=false;restoreAfterRender=null;bookmarkStatus.textContent="";
    if(state){page=Number.isSafeInteger(state.page)?Math.max(1,Math.min(count,state.page)):1;zoom=Number.isFinite(state.zoom)?Math.min(2.1,Math.max(.65,state.zoom)):1;plain=state.plain===true;const scroll=v=>Number.isFinite(v)&&v>=0?Math.min(v,1000000):0;restoreAfterRender={top:scroll(state.top),left:scroll(state.left)};}
    returnFocus=trigger||(dialog.open?returnFocus:document.activeElement);
    title.textContent=item.title;summary.textContent=item.summary;
    share.href="#/oldal/information-documents/dokumentum/"+encodeURIComponent(item.id);updateBookmarks();
    download.setAttribute("href",item.file);download.setAttribute("download",item.file.split("/").at(-1));
    if(!dialog.open){if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");}
    windowTools.apply();closeButton.focus({preventScroll:true});updateButtons();
    if(item.kind==="pdf"){ render(); preparePdf(openSeq); } else render();

  }
  function close(){if(dialog.open){if(typeof dialog.close==="function")dialog.close();else dialog.removeAttribute("open");onClosed();}}
  function onClosed(){if(dialog.open||!current)return;openSeq++;seq++;bookmarkBusy(false);current=null;restoreAfterRender=null;disposePdf();stage.replaceChildren();showStatus("");if(!destroyed){const target=returnFocus!==document.body&&returnFocus!==document.documentElement&&!dialog.contains(returnFocus)&&canFocus(returnFocus)?returnFocus:typeof fallbackFocus==='function'?fallbackFocus():fallbackFocus;if(canFocus(target))target.focus({preventScroll:true});}returnFocus=null;}
  const move=(n)=>{if(!livePdf()||page+n<1||page+n>count)return;restoreAfterRender=null;page+=n;stage.scrollTop=0;render();};
  prev.addEventListener("click",()=>{if(owned(prev))move(-1);}); next.addEventListener("click",()=>{if(owned(next))move(1);});
  zoomRange.addEventListener("change",()=>{const value=Number(zoomRange.value);if(!livePdf()||!owned(zoomRange)||!Number.isFinite(value)||value<.65||value>2.1)return;restoreAfterRender=null;zoom=value;void render();});
  minus.addEventListener("click",()=>{if(!livePdf()||!owned(minus))return;restoreAfterRender=null;zoom=Math.max(.65,Number((zoom-.2).toFixed(2)));render();});
  plus.addEventListener("click",()=>{if(!livePdf()||!owned(plus))return;restoreAfterRender=null;zoom=Math.min(2.1,Number((zoom+.2).toFixed(2)));render();});
  textToggle.addEventListener("click",()=>{if(!livePdf()||!owned(textToggle))return;restoreAfterRender=null;plain=!plain;render();});
  for(const type of ["wheel","touchstart","pointerdown","keydown"])stage.addEventListener(type,()=>{restoreAfterRender=null;},{passive:true});
  closeButton.addEventListener("click",()=>{if(owned(closeButton,body))close();});
  dialog.addEventListener("close",onClosed);
  dialog.addEventListener("click",(ev)=>{if(ev.target===dialog)close();});
  dialog.addEventListener("keydown",(ev)=>{
    if(ev.key==="Escape"&&typeof dialog.close!=="function"){ev.preventDefault();close();}
    // Arrows act on the document stage, not while a user is navigating controls.
    if(ev.target===stage && owned(stage,body) && current?.kind==="pdf" && (ev.key==="ArrowLeft"||ev.key==="ArrowRight")){
      ev.preventDefault();move(ev.key==="ArrowLeft"?-1:1);
    }
  });
  return {dialog,open,close,snapshot:()=>dialog.open&&current?{id:current.id,page,zoom,plain,top:stage.scrollTop,left:stage.scrollLeft}:null,destroy(){if(destroyed)return;destroyed=true;window.removeEventListener("storage",onStorage);windowTools.destroy();close();onClosed();dialog.remove();}};
}
