// Offline editor: no filesystem or network writes. Binary checks are preliminary,
// not malware scanning; all files stay local until the user applies a package.
import {awaitAbortable} from '../shared/js/data/json-transport.js?v=5.9';
const MiB=1024*1024;
export const MAX_ASSET=20*MiB, MAX_STAGED=64*MiB, MAX_BACKUP=96*MiB;
export const assetPath=/^\.\/shared\/assets\/(?:media\/(?:web\/imported|gallery\/(?:400|800|1280))\/[a-z0-9_-]+\.webp|media\/gallery\/covers\/(?:sport|schoolYear|event)-[a-z0-9-]+\.webp|documents\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:pdf|txt|png|jpg|webp))$/;
const ascii=(a,start,len)=>String.fromCharCode(...a.subarray(start,start+len));
export const safePath=p=>typeof p==='string'&&p.length<=240&&assetPath.test(p);
export function fileKind(path){if(!safePath(path))throw Error('Nem engedélyezett fájlútvonal: '+path);return path.split('.').pop();}
export async function sha256(data){const b=data instanceof Blob?await data.arrayBuffer():data;return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');}
export function webpDimensions(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);if(b.length<30||ascii(b,0,4)!=='RIFF'||ascii(b,8,4)!=='WEBP')throw Error('Érvénytelen WebP fejléc.');const v=new DataView(b.buffer,b.byteOffset,b.byteLength);if(v.getUint32(4,true)+8!==b.length)throw Error('Érvénytelen WebP hossz.');const type=ascii(b,12,4),u24=i=>b[i]+b[i+1]*256+b[i+2]*65536;let w,h;if(type==='VP8X'){w=1+u24(24);h=1+u24(27);}else if(type==='VP8L'&&b[20]===47){const n=v.getUint32(21,true);w=1+(n&16383);h=1+((n>>>14)&16383);}else if(type==='VP8 '&&b[23]===157&&b[24]===1&&b[25]===42){w=v.getUint16(26,true)&16383;h=v.getUint16(28,true)&16383;}else throw Error('Nem támogatott WebP bitfolyam.');if(!w||!h||w*h>40000000)throw Error('Túl nagy vagy hibás kép.');return {width:w,height:h};}
export async function checkedAsset(path,blob){const kind=fileKind(path);if(!(blob instanceof Blob)||blob.size<1||blob.size>MAX_ASSET||(kind==='txt'&&blob.size>1200000))throw Error('Érvénytelen vagy túl nagy fájl.');const b=new Uint8Array(await blob.arrayBuffer());if(b.length!==blob.size)throw Error('Eltérő fájlméret.');
 if(kind==='webp'){const d=webpDimensions(b),match=/\/gallery\/(400|800|1280)\//.exec(path);if(match&&(d.width!==Number(match[1])||d.height!==Math.round(Number(match[1])*9/16)))throw Error('Hibás 16:9 képvariáns: '+path);if(path.includes('/gallery/covers/')&&(d.width!==1200||d.height!==690))throw Error('Az albumborító 1200×690 méretű legyen.');}
 else if(kind==='png'){if(b.length<33||![137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x)||ascii(b,12,4)!=='IHDR')throw Error('Hibás PNG fejléc.');const v=new DataView(b.buffer,b.byteOffset,b.byteLength),w=v.getUint32(16),h=v.getUint32(20);if(!w||!h||w*h>40000000)throw Error('Hibás PNG méret.');}
 else if(kind==='jpg'){if(b.length<4||b[0]!==255||b[1]!==216||b[b.length-2]!==255||b[b.length-1]!==217)throw Error('Hibás JPEG fejléc vagy lezárás.');}
 else if(kind==='pdf'){if(b.length<12||ascii(b,0,5)!=='%PDF-'||!new TextDecoder().decode(b.subarray(Math.max(0,b.length-2048))).includes('%%EOF'))throw Error('Hibás PDF fejléc vagy lezárás.');}
 else {const text=new TextDecoder('utf-8',{fatal:true}).decode(b);if(text.includes('\0'))throw Error('Bináris adat a szövegfájlban.');}
 return {path,blob,sha256:await sha256(b),size:b.length};
}
// A stalled image decoder/encoder must not leave the editor busy indefinitely.
// A late bitmap is closed even when its native decoder cannot be interrupted.
export async function imageVariants(file,id,{cover=null,timeout=30000,signal}={}){
 if(!/^[a-z0-9-]{1,120}$/.test(id)||!(file instanceof Blob)||file.size<1||file.size>MAX_ASSET)throw Error('Érvénytelen képbemenet.');
 if(!Number.isFinite(timeout)||timeout<=0||timeout>120000)throw Error('Érvénytelen képkódolási időkorlát.');
 if(cover&&!/^(sport|schoolYear|event)-[a-z0-9-]+$/.test(cover))throw Error('Érvénytelen albumborító.');
 const mime=file.type;if(!['image/png','image/jpeg','image/webp'].includes(mime))throw Error('PNG, JPEG vagy WebP kép szükséges.');
 const sourcePath='./shared/assets/documents/editor/input.'+({'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[mime]);
 const controller=new AbortController(),abort=()=>controller.abort(signal?.reason),active=controller.signal;
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(()=>controller.abort(Error('A képkódolási időkorlát lejárt.')),timeout);let image;
 const check=(path,blob)=>awaitAbortable(()=>checkedAsset(path,blob),active);
 try{
  await check(sourcePath,file);active.throwIfAborted();image=await awaitAbortable(()=>createImageBitmap(file),active,late=>late.close());active.throwIfAborted();
  if(!Number.isSafeInteger(image.width)||!Number.isSafeInteger(image.height)||image.width<1||image.height<1||image.width*image.height>40000000)throw Error('Túl nagy vagy hibás kép.');
  const make=async(w,h)=>{active.throwIfAborted();const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;try{const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas nem érhető el.');const scale=Math.max(w/image.width,h/image.height),sw=w/scale,sh=h/scale;ctx.drawImage(image,(image.width-sw)/2,(image.height-sh)/2,sw,sh,0,0,w,h);return await awaitAbortable(()=>new Promise((ok,no)=>canvas.toBlob(b=>b&&b.type==='image/webp'?ok(b):no(Error('WebP kódolás nem támogatott.')),'image/webp',.86)),active);}finally{canvas.width=canvas.height=0;}};
  if(cover)return [await check('./shared/assets/media/gallery/covers/'+cover+'.webp',await make(1200,690))];
  const out=[];for(const w of [400,800,1280])out.push(await check(`./shared/assets/media/gallery/${w}/${id}.webp`,await make(w,Math.round(w*9/16))));const full=out.at(-1).blob;out.push(await check(`./shared/assets/media/web/imported/${id}.webp`,full));return out;
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);image?.close();}
}
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export async function zipStore(entries){if(!Array.isArray(entries)||!entries.length||entries.length>65535)throw Error('Hibás ZIP-fájljegyzék.');const enc=new TextEncoder(),parts=[],central=[],names=new Set();let offset=0,centralSize=0;const header=(n)=>{const a=new Uint8Array(n),v=new DataView(a.buffer);return [a,v]};for(const [name,blob] of entries){if(typeof name!=='string'||!/^([a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]+$/.test(name)||name.split('/').some(s=>s==='.'||s==='..')||names.has(name))throw Error('Hibás vagy ismételt ZIP-útvonal.');names.add(name);const nm=enc.encode(name),data=new Uint8Array(await (blob instanceof Blob?blob:new Blob([blob])).arrayBuffer());if(nm.length>65535||data.length>MAX_BACKUP||offset+centralSize+30+46+2*nm.length+data.length+22>MAX_BACKUP)throw Error('Túl nagy exportcsomag vagy fájlnév.');const crc=crc32(data);const [l,lv]=header(30);lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x800,true);lv.setUint16(12,33,true);lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,nm.length,true);parts.push(l,nm,data);const [c,cv]=header(46);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(14,33,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,nm.length,true);cv.setUint32(42,offset,true);central.push(c,nm);centralSize+=c.length+nm.length;offset+=l.length+nm.length+data.length;}const [e,ev]=header(22);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,entries.length,true);ev.setUint16(10,entries.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);return new Blob([...parts,...central,e],{type:'application/zip'});}
export async function blobToBase64(blob){const a=new Uint8Array(await blob.arrayBuffer());let binary='';for(let i=0;i<a.length;i+=32768)binary+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(binary);}
export function base64ToBlob(s){if(typeof s!=='string'||s.length>Math.ceil(MAX_ASSET/3)*4||s.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))throw Error('Hibás bináris mentés.');return new Blob([Uint8Array.from(atob(s),x=>x.charCodeAt(0))]);}
