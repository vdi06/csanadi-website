/* 126: clean entry/import composition and compact workspace shell. No replacement of transaction engine. */
(()=>{'use strict';
const g=$('gate88');
const asset=data=>URL.createObjectURL(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/webp'}));
const wall=asset('/*REBUILD126_WALL*/');
g.style.setProperty('--wall126',`url("${wall}")`);$('import89').classList.add('rebuild126');const crest=document.querySelector('.grand114-crest');if(crest?.src)$('signature162-crest').setAttribute('href',crest.src);
const n=(tag,cls,txt)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(txt)a.textContent=txt;return a;};
g.querySelectorAll('[data-gate88]').forEach((b,i)=>{b.style.setProperty('--px',`${(i%4)*100/3}%`);b.style.setProperty('--py',`${Math.floor(i/4)*100/3}%`);});
const drop=$('drop88'),surface=n('div','bag126-interior');for(const id of ['dropTitle88','dropHelp88'])surface.append($(id));surface.append(drop.querySelector('.pick88'),$('zip'),$('importState88'));drop.append(surface);$('dropTitle88').textContent='Nyisd meg a projekted';$('dropHelp88').textContent='Húzz ide egy teljes munkapéldány ZIP-et, vagy kattints a táskára. A fájl ellenőrzése helyben történik.';
const frame=document.querySelector('.board100-frame');const work=$('workspace64'),dock=frame.querySelector('.board99-dock');
// In the compact work state a single row of essential navigation replaces the old multi-row dock. All modules remain in the original launcher.
const mq=matchMedia('(max-height: 640px)'),land=matchMedia('(max-height: 440px) and (min-width: 650px)'),recordSelect=$('recordSelect'),originalSize=recordSelect.getAttribute('size');const sync=()=>{document.body.classList.toggle('compact126',mq.matches);if(land.matches)recordSelect.setAttribute('size','1');else if(originalSize!==null)recordSelect.setAttribute('size',originalSize);else recordSelect.removeAttribute('size');};for(const m of [mq,land])m.addEventListener('change',()=>{sync();requestAnimationFrame(()=>globalThis.CsanadiPager105?.reflow());});sync();
const mode=n('span','workspace126-mode','HELYI MŰHELY');work.querySelector('.context64>div')?.prepend(mode);
const meta=n('div','workspace126-meta');const context=work.querySelector('.context64'),help=work.querySelector('.board99-help');context.before(meta);meta.append(context,$('status'));if(help){meta.append(help);const guide=n('ol','guide149');for(const text of ['Az Összes modul gombbal nyisd meg a kívánt kezelőt.','Tartalom: válassz oldalt vagy hírt, töltsd be, szerkeszd a mezőket, majd mentsd.','Oldalterv: válassz vagy hozz létre tervet; a kártyákhoz használd a vizuális szerkesztőt.','Média és iratok: válassz rekordot, ellenőrizd a hivatkozásokat, majd készíts helyi fájltervet.','Változások: ellenőrizd a mentett műveleteket. Kiadás: készíts helyi ellenőrző vagy átadási csomagot.'])guide.append(n('li','',text));help.insertBefore(guide,help.children[1]||null);}
// Maintain existing view switching, keyboard search and actual form nodes.
const warning=work.querySelector('.page101-warning');if(warning){warning.querySelector('p').textContent='Ez a lap nagyobb a kijelzőnél; a teljes tartalom görgethető.';}
})();
