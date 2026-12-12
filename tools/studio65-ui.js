/* Shared module outline and combined recovery. No additional application or persistent UI storage. */
(function(){'use strict';
 const main=$('workspace64'),outline=$('outline65'),items=$('outlineItems65');let active=null,token=null;
 function refreshOutline(){const section=Array.from(main.children).find(e=>e.tagName==='SECTION'&&!e.hidden);if(section===active)return;active=section;items.replaceChildren();if(!section){outline.hidden=true;return;}let n=0;for(const h of section.querySelectorAll('h2,h3,h4')){if(!h.textContent.trim())continue;const b=make('button',h.textContent.trim());b.type='button';b.className='outline-link65 level'+h.tagName.slice(1);b.onclick=()=>{if(section.hidden||!h.isConnected)return;h.tabIndex=-1;h.focus({preventScroll:true});h.scrollIntoView({block:'start'});};items.append(b);n++;}outline.hidden=n<2;}
 const oldShow=show;show=function(tab){oldShow(tab);refreshOutline();};refreshOutline();
 $('outlineToggle65').onclick=()=>{const hide=!items.hidden;items.hidden=hide;$('outlineToggle65').setAttribute('aria-expanded',String(!hide));};
 function clear(){token=null;$('combined65apply').disabled=true;$('combined65result').textContent='Nincs kombinált előnézet.';}
 $('recover64file').addEventListener('change',clear);
 $('combined65inspect').onclick=()=>task('Kombinált régi mentés ellenőrzése…',async(w,o)=>{clear();const f=$('recover64file').files[0];if(!f||f.size>24*1024*1024)throw Error('Legfeljebb 24 MiB-os régi mentés szükséges.');token=await globalThis.CsanadiMerge65.inspect(w,vault41,S8.parse(await f.text()),o);$('combined65result').textContent=JSON.stringify(token.report,null,2);$('combined65apply').disabled=false;status('A kompatibilis metaadatok és karanténfájlok előnézete kész.');});
 $('combined65apply').onclick=()=>{if(busy||!token||!confirm('A kompatibilis katalógus-metaadatok és a karanténfájlok együtt kerülnek a helyi munkaterületre. Nem lesz fájlcsere vagy törlés. Folytatod?'))return;try{const r=globalThis.CsanadiMerge65.apply(ws,vault41,token);clear();invalidateAudit();changes();status(r.metadataChanges+' katalógus és '+r.added+' karanténfájl átvéve.');}catch(e){clear();status(e.message);}};
 const oldOpen=openSource;openSource=async function(source){await oldOpen(source);clear();refreshOutline();};
})();
