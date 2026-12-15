/* 126: clean entry/import composition and compact workspace shell. No replacement of transaction engine. */
(()=>{'use strict';
 const g=$('gate88'),stage=g.querySelector('.rune-stage89'),grid=g.querySelector('.gate-grid88'),buttons=[...grid.querySelectorAll('button')];
 const asset=data=>URL.createObjectURL(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/webp'}));
 const wall=asset('/*REBUILD126_WALL*/'),bag=asset('/*REBUILD126_BAG*/');
 g.classList.add('rebuild126');g.style.setProperty('--wall126',`url("${wall}")`);$('import89').classList.add('rebuild126');$('import89').style.setProperty('--bag126',`url("${bag}")`);
 const n=(tag,cls,txt)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(txt)a.textContent=txt;return a;};
 const hall=n('div','wall126'),left=n('div','wall126-side'),right=n('div','wall126-side');left.setAttribute('aria-hidden','true');right.setAttribute('aria-hidden','true');
 function tile(x,i){x.style.setProperty('--px',`${(i%4)*100/3}%`);x.style.setProperty('--py',`${Math.floor(i/4)*100/3}%`);}
 for(let i=0;i<6;i++){const a=n('div','wall126-deco');tile(a,[9,10,11,12,13,14][i]);(i<3?left:right).append(a);}
 const captions=['Labdarúgás','Atlétika','Kosárlabda','Úszás','Röplabda','Asztalitenisz','Futás','Torna','Kézilabda'];
 buttons.forEach((b,i)=>{tile(b,i);b.setAttribute('aria-label',captions[i]+' – aktív sportmező');b.append(n('span','wall126-caption',captions[i]));});
 const active=n('div','wall126-active');active.append(grid,stage.querySelector('.rune-energy89'),stage.querySelector('.rune-particles89'));hall.append(left,active,right);
 const footer=n('div','wall126-foot');const status=$('gateStatus88');status.classList.remove('rune-sr89');footer.append(status,$('gateReset88'));stage.replaceChildren(hall,footer);$('gateReset88').textContent='Újrakezdés';g.querySelector('#gateHint88').textContent='A sportfal kilenc aktív fényképe alkotja a helyi belépési mintát. A többi kép dekoráció. Vizuális zár, nem hitelesítés.';
 const drop=$('drop88'),surface=n('div','bag126-interior');for(const id of ['dropTitle88','dropHelp88'])surface.append($(id));surface.append(drop.querySelector('.pick88'),$('zip'),$('importState88'));drop.append(surface);
 const frame=document.querySelector('.board100-frame');const work=$('workspace64'),dock=frame.querySelector('.board99-dock');
 // In the compact work state a single row of essential navigation replaces the old multi-row dock. All modules remain in the original launcher.
 const mq=matchMedia('(max-height: 640px)'),land=matchMedia('(max-height: 440px) and (min-width: 650px)'),recordSelect=$('recordSelect'),originalSize=recordSelect.getAttribute('size');const sync=()=>{document.body.classList.toggle('compact126',mq.matches);if(land.matches)recordSelect.setAttribute('size','1');else if(originalSize!==null)recordSelect.setAttribute('size',originalSize);else recordSelect.removeAttribute('size');};for(const m of [mq,land])m.addEventListener('change',()=>{sync();requestAnimationFrame(()=>globalThis.CsanadiPager105?.reflow());});sync();
 const mode=n('span','workspace126-mode','HELYI MŰHELY');work.querySelector('.context64>div')?.prepend(mode);
 const meta=n('div','workspace126-meta');const context=work.querySelector('.context64'),help=work.querySelector('.board99-help');context.before(meta);meta.append(context,$('status'));if(help)meta.append(help);
 // Maintain existing view switching, keyboard search and actual form nodes.
 const warning=work.querySelector('.page101-warning');if(warning){warning.querySelector('p').textContent='Ez a lap nagyobb a kijelzőnél; a teljes tartalom görgethető.';}
})();
