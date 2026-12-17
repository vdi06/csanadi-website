/* 173 — one photographic surface, 36 native hotspots. Local visual lock, not authentication. */
(()=>{'use strict';
const gate=$('gate88'),status=$('gateStatus88'),grid=gate.querySelector('.gate-grid88'),canvas=$('gateCanvas173'),buttons=[...grid.querySelectorAll('[data-gate88]')];
const key='csanadi.studio.visual-pattern.v4',initial=Object.freeze([3,1,37,9,5,38]),ids=buttons.map(b=>Number(b.dataset.gate88)),names=new Set(ids);let pattern=[...initial],selected=[],unlocked=false,finishing=false,finishTimer=0,revealTimer=0,feedback=0,deck=[...buttons],ready=false,stored=false,epoch=0;
const valid=p=>Array.isArray(p)&&p.length===initial.length&&new Set(p).size===p.length&&p.every(n=>Number.isInteger(n)&&names.has(n));
try{const p=JSON.parse(localStorage.getItem(key));if(valid(p)){pattern=p;stored=true;}}catch{}
const photo=new Image();const photoBytes=Uint8Array.from(atob('/*SPORT173_IMAGE*/'),c=>c.charCodeAt(0)),photoURL=URL.createObjectURL(new Blob([photoBytes],{type:'image/webp'}));
const ctx=canvas.getContext('2d',{alpha:false}),rowEdges=[0,180,360,550,710,874,1024],tiles=[];
function preparePhoto(){for(let i=0;i<36;i++){const row=Math.floor(i/6),sy=rowEdges[row],sh=rowEdges[row+1]-sy,tile=document.createElement('canvas');tile.width=256;tile.height=sh;const c=tile.getContext('2d',{willReadFrequently:true});c.drawImage(photo,(i%6)*256,sy,256,sh,0,0,256,sh);
const pixels=c.getImageData(0,0,256,sh).data;let left=256,top=sh,right=0,bottom=0;for(let y=0;y<sh;y++)for(let x=0;x<256;x++)if(pixels[(y*256+x)*4+3]>100){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
if(right<=left||bottom<=top)throw Error('Hiányos sporteszköz-kép.');tiles.push({tile,box:[left,top,right+1,bottom+1]});}}
function layout(){if(!ready||!gate.open)return;const w=grid.clientWidth,h=grid.clientHeight;if(!w||!h)return;
// Full viewport. Landscape 6×6 or 9×4, portrait 4×9 or 3×12. Each object and its hit area use exactly the same geometry.
const ratio=w/h,cols=ratio<.58?3:ratio<.95?4:ratio>2?9:6,rows=36/cols,scale=Math.min(2,Math.max(1,window.devicePixelRatio||1));canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);const cw=canvas.width/cols,ch=canvas.height/rows;
const bg=ctx.createRadialGradient(canvas.width*.48,canvas.height*.36,0,canvas.width*.5,canvas.height*.52,Math.max(canvas.width,canvas.height)*.82);bg.addColorStop(0,'#e1dbd1');bg.addColorStop(.58,'#bdb7ad');bg.addColorStop(1,'#85827d');ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,canvas.height);
// One scene: a continuous surface and actual photographic cut-outs, with no tile backgrounds, labels or card borders.
for(let i=0;i<deck.length;i++){const b=deck[i],source=buttons.indexOf(b),{tile,box}=tiles[source],x=i%cols,y=Math.floor(i/cols);const dx=x*cw,dy=y*ch,dw=cw,dh=ch;const [l,t,r,bt]=box,bw=r-l,bh=bt-t;const factor=Math.min(dw*.91/bw,dh*.88/bh),iw=bw*factor,ih=bh*factor;
const px=dx+(dw-iw)/2,py=dy+(dh-ih)/2;
ctx.save();ctx.shadowColor='rgba(25,23,20,.29)';ctx.shadowBlur=6*scale;ctx.shadowOffsetY=3*scale;ctx.drawImage(tile,l,t,bw,bh,px,py,iw,ih);ctx.restore();
// Transparent semantic control follows the actual gear bounds, not an entire rectangular cell.
const pad=Math.min(5*scale,(dw-iw)/2,(dh-ih)/2),bx=px-pad,by=py-pad,bww=iw+2*pad,bhh=ih+2*pad;
b.style.setProperty('--gx',`${100*bx/canvas.width}%`);b.style.setProperty('--gy',`${100*by/canvas.height}%`);b.style.setProperty('--gw',`${100*bww/canvas.width}%`);b.style.setProperty('--gh',`${100*bhh/canvas.height}%`);}
grid.dataset.ready='true';}
function shuffle(){deck=[...buttons];for(let i=deck.length-1;i>0;i--){const a=new Uint32Array(1),limit=2**32-2**32%(i+1);do{crypto.getRandomValues(a);}while(a[0]>=limit);const j=a[0]%(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}grid.append(...deck);layout();}
photo.onload=()=>{try{preparePhoto();ready=true;layout();}catch(e){ready=false;grid.dataset.ready='false';status.textContent='A belépőkép nem használható.';}finally{URL.revokeObjectURL(photoURL);}};photo.onerror=()=>{URL.revokeObjectURL(photoURL);ready=false;grid.dataset.ready='false';status.textContent='A belépőkép nem tölthető be.';};photo.src=photoURL;
new ResizeObserver(layout).observe(grid);
const importScreen=$('import89'),mount=$('importMount89'),drop=$('drop88'),home=document.createComment('import89 home');drop.before(home);
function showImport(){document.body.classList.add('importing89');mount.append(drop);importScreen.hidden=false;$('importTitle89').focus();}
function showWorkspace(){if(!unlocked||!ws)return;clearTimeout(revealTimer);const owner=ws,alreadyReady=document.body.classList.contains('board99-ready');const reveal=()=>{if(!unlocked||ws!==owner)return;home.after(drop);importScreen.hidden=true;importScreen.classList.remove('board99-transfer');document.body.classList.remove('importing89');document.body.classList.add('board99-ready');document.dispatchEvent(new CustomEvent('csanadi:workspace-ready',{detail:{workspace:owner}}));};if(alreadyReady||matchMedia('(prefers-reduced-motion: reduce)').matches)reveal();else{importScreen.classList.add('board99-transfer');revealTimer=setTimeout(reveal,900);}}
const oldOpen137=openSource;openSource=async function(source){if(!unlocked)return;const previous=ws;await oldOpen137(source);if(ws&&ws!==previous)showWorkspace();};

function signal(state){clearTimeout(feedback);gate.removeAttribute('data-state89');void gate.offsetWidth;if(state){gate.dataset.state89=state;if(state==='wrong')feedback=setTimeout(()=>gate.removeAttribute('data-state89'),500);}}
function reset(){selected=[];status.textContent='';}
function lock(){epoch++;clearTimeout(finishTimer);clearTimeout(revealTimer);importScreen.classList.remove('board99-transfer');if($('palette41').open)$('palette41').close();unlocked=false;finishing=false;signal(null);document.body.classList.remove('board99-ready');document.body.classList.add('locked88','importing89');importScreen.hidden=true;grid.dataset.ready='false';reset();if(!gate.open)gate.showModal();shuffle();$('gateTitle88').focus({preventScroll:true});}
function finish(){finishing=true;status.textContent='Sikeres belépés.';signal('success');const attempt=epoch;const go=()=>{if(attempt!==epoch||!gate.open||!finishing)return;if(!stored)try{localStorage.setItem(key,JSON.stringify(pattern));stored=true;}catch{}unlocked=true;finishing=false;document.body.classList.remove('locked88');gate.close();showImport();};if(matchMedia('(prefers-reduced-motion: reduce)').matches)go();else finishTimer=setTimeout(go,700);}
buttons.forEach(b=>b.addEventListener('click',()=>{if(unlocked||finishing||!ready||!gate.open||grid.dataset.ready!=='true')return;
// No per-element correctness signal, selected number, reset, change or default action. Wrong order and duplicate selections fail only after six clicks.
selected.push(Number(b.dataset.gate88));if(selected.length===pattern.length){if(pattern.every((v,i)=>v===selected[i]))finish();else{reset();signal('wrong');shuffle();status.textContent='A sorrend nem egyezik.';}}}));
gate.addEventListener('cancel',e=>e.preventDefault());gate.addEventListener('close',()=>{if(!unlocked)lock();});window.addEventListener('keydown',e=>{if(unlocked&&!document.body.classList.contains('importing89'))return;if((!unlocked&&e.key==='Escape')||(e.key.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey))){e.preventDefault();e.stopImmediatePropagation();}},true);window.addEventListener('pageshow',e=>{if(e.persisted)lock();});lock();})();
