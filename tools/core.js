/* Csanádi kezelőközpont – 0.2.0, helyi prototípus */
(function(root){'use strict';
const MAX=64*1024*1024, TOTAL=1024*1024*1024, MAX_ENTRIES=20000, MAX_RATIO=250;
// Explicit bounded compatibility policy; new releases require a deliberate version update.
const RELEASE_POLICY=Object.freeze({legacy:'5.9',first:59,last:113,workOffset:35,legacyInventory:81});
function supportedRelease(value){if(value===RELEASE_POLICY.legacy)return true;if(typeof value!=='string'||!/^5\.9\.(?:[1-9]\d*)$/.test(value))return false;const n=Number(value.split('.')[2]);return n>=RELEASE_POLICY.first&&n<=RELEASE_POLICY.last;}
function releaseWorkNumber(value){return supportedRelease(value)&&value!==RELEASE_POLICY.legacy?Number(value.split('.')[2])+RELEASE_POLICY.workOffset:null;}
function expandedInventory(entries,prefix){const dir=prefix+'tools/development/expanded-inventory';for(let n=RELEASE_POLICY.last+RELEASE_POLICY.workOffset;n>=RELEASE_POLICY.first+RELEASE_POLICY.workOffset;n--){const path=dir+n+'.json';if(entries.has(path))return path;}return dir+RELEASE_POLICY.legacyInventory+'.json';}
const utf8=new TextDecoder('utf-8',{fatal:true});
function fail(s){throw new Error(s)}
function safePath(p){if(typeof p!=='string'||!p||p.length>1024||/[\\:\x00-\x1f\x7f]/.test(p)||p.startsWith('/')||p.split('/').some(s=>!s||s==='.'||s==='..'||/[. ]$/.test(s)||/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s)||/[<>"|?*]/.test(s)))fail('Érvénytelen fájlútvonal: '+p);return p;}
// A teljes útvonal mellett a köztes mappanevek is egyértelműek legyenek.
function hierarchy(paths){const names=new Map(),files=new Set();for(const [p,isDir] of paths){const parts=p.split('/');for(let i=1;i<=parts.length;i++){const name=parts.slice(0,i).join('/'),key=name.normalize('NFC').toLowerCase(),prev=names.get(key);if(prev!==undefined&&prev!==name)fail('Ütköző mappaútvonal: '+name);names.set(key,name);if(i<parts.length&&files.has(key))fail('Fájl és mappa útvonalütközése.');if(i===parts.length&&!isDir)files.add(key);}}for(const key of names.keys()){const parts=key.split('/');for(let i=1;i<parts.length;i++)if(files.has(parts.slice(0,i).join('/')))fail('Fájl és mappa útvonalütközése.');}}
const table=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
function crc32(a){let c=0xffffffff;for(const b of a)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
async function bytes(blob){return new Uint8Array(await blob.arrayBuffer());}
// 112: read the selected file while the input still owns it; no implicit permission bypass.
// A bounded detached Blob is stable even if the native file chooser releases its File.
async function snapshotZip(file,{signal,progress}={}){
 const stop=()=>{if(signal?.aborted)fail('A fájlbeolvasás megszakadt.');};
 stop();if(!file||!Number.isSafeInteger(file.size)||file.size<22||file.size>TOTAL)fail('Nem támogatott ZIP-méret.');
 const size=file.size,limit=256*1024*1024,step=4*1024*1024;
 // Larger archives keep the original File selected; avoid a multi-gigabyte copy.
 if(size>limit){progress?.(0,size,'direct');return file;}
 const chunks=[];for(let at=0;at<size;at+=step){stop();const end=Math.min(size,at+step);let b;try{b=await bytes(file.slice(at,end));}catch(err){stop();throw Error('A kiválasztott ZIP nem olvasható. Másold helyi, hozzáférhető mappába, majd válaszd ki újra. ('+(err.name||'olvasási hiba')+')');}stop();if(b.byteLength!==end-at)fail('A kiválasztott fájl mérete olvasás közben megváltozott.');chunks.push(b);progress?.(end,size,'snapshot');await new Promise(r=>setTimeout(r,0));}
 stop();// 113: immutable byte-backed slices. No large Blob registry or blob: URL is needed.
 const readRange=(start,end)=>{const a=new Uint8Array(end-start);let out=0;for(let pos=start;pos<end;){const ci=Math.floor(pos/step),off=pos%step,n=Math.min(end-pos,chunks[ci].length-off);a.set(chunks[ci].subarray(off,off+n),out);pos+=n;out+=n;}return a;};
 function range(start,end){const length=end-start;return Object.freeze({size:length,async arrayBuffer(){return readRange(start,end).buffer;},slice(a=0,b=length){const bound=v=>Math.min(length,Math.max(0,Number.isFinite(Number(v))?Math.trunc(Number(v)):length));const from=bound(a),to=Math.max(from,bound(b));return range(start+from,start+to);},stream(){let at=start;return new ReadableStream({pull(controller){if(at>=end){controller.close();return;}const next=Math.min(end,at+256*1024);controller.enqueue(readRange(at,next));at=next;}});}});}
 if(chunks.reduce((n,x)=>n+x.length,0)!==size)fail('Hiányos ZIP-beolvasás.');return range(0,size);
}
function view(a){return new DataView(a.buffer,a.byteOffset,a.byteLength);}
async function zipOpen(file){
 if(file.size<22||file.size>TOTAL)fail('Nem támogatott ZIP-méret.');
 const tail=await bytes(file.slice(Math.max(0,file.size-65557)));const v=view(tail);let end=-1;
 for(let i=tail.length-22;i>=0;i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===tail.length){end=i;break;}
 if(end<0)fail('Hiányzó ZIP-zárórekord.');
 const count=v.getUint16(end+10,true),len=v.getUint32(end+12,true),offset=v.getUint32(end+16,true);
 if(v.getUint16(end+4,true)||v.getUint16(end+6,true)||v.getUint16(end+8,true)!==count||count===65535||count>MAX_ENTRIES||len>MAX||offset+len!==file.size-tail.length+end)fail('Nem támogatott ZIP64, többkötetes vagy hibás ZIP.');
 const central=await bytes(file.slice(offset,offset+len)), d=view(central), entries=new Map(), seen=new Set(), files=new Set(), ranges=[];let pos=0,sum=0;
 for(let i=0;i<count;i++){
  if(pos+46>len||d.getUint32(pos,true)!==0x02014b50)fail('Hibás központi ZIP-jegyzék.');
  const flags=d.getUint16(pos+8,true),method=d.getUint16(pos+10,true),crc=d.getUint32(pos+16,true),compressed=d.getUint32(pos+20,true),size=d.getUint32(pos+24,true),n=d.getUint16(pos+28,true),extra=d.getUint16(pos+30,true),comment=d.getUint16(pos+32,true),local=d.getUint32(pos+42,true),attrs=d.getUint32(pos+38,true);
  if(pos+46+n+extra+comment>len||flags&~0x080e||![0,8].includes(method)||d.getUint16(pos+34,true)||((attrs>>>16)&0xf000)===0xa000||size>MAX||compressed>MAX||local+30>offset||sum+size>TOTAL||(size>0&&(compressed===0||size/compressed>MAX_RATIO))||(method===0&&size!==compressed))fail('Nem támogatott vagy túlméretezett ZIP-bejegyzés.');
  const raw=utf8.decode(central.subarray(pos+46,pos+46+n));pos+=46+n+extra+comment;
  const isDir=raw.endsWith('/'),p=safePath(isDir?raw.slice(0,-1):raw),key=p.normalize('NFC').toLowerCase();if(seen.has(key))fail('Ütköző ZIP-útvonal: '+p);seen.add(key);if(isDir&&(size||compressed))fail('Nem üres ZIP-mappabejegyzés.');if(!isDir){files.add(key);sum+=size;entries.set(p,{size,crc,compressed,method,flags,local});}ranges.push({p:raw,local,size,compressed,crc,method,flags});
 }
 if(pos!==len)fail('Hibás ZIP-jegyzékhossz.');hierarchy(ranges.map(e=>[e.p.endsWith('/')?e.p.slice(0,-1):e.p,e.p.endsWith('/')]));
 for(const key of seen){const parts=key.split('/');for(let i=1;i<parts.length;i++)if(files.has(parts.slice(0,i).join('/')))fail('Fájl és mappa útvonalütközése.');}
 // Ellenőrzés kibontás előtt: helyi fejlécek és egymást átfedő tartományok.
 ranges.sort((a,b)=>a.local-b.local);
 for(let i=0;i<ranges.length;i+=64){await Promise.all(ranges.slice(i,i+64).map(async(e,j)=>{const h=view(await bytes(file.slice(e.local,e.local+30)));if(h.getUint32(0,true)!==0x04034b50||h.getUint16(6,true)!==e.flags||h.getUint16(8,true)!==e.method)fail('Hibás helyi ZIP-fejléc.');const nl=h.getUint16(26,true),ex=h.getUint16(28,true),start=e.local+30+nl+ex,limit=ranges[i+j+1]?.local??offset;if(start+e.compressed>limit||utf8.decode(await bytes(file.slice(e.local+30,e.local+30+nl)))!==e.p)fail('Átfedő ZIP-bejegyzés vagy eltérő útvonal.');if(!(e.flags&8)&&(h.getUint32(14,true)!==e.crc||h.getUint32(18,true)!==e.compressed||h.getUint32(22,true)!==e.size))fail('Eltérő helyi ZIP-méret vagy CRC.');if(!e.p.endsWith('/'))entries.get(e.p).dataOffset=start;}));}

 return {kind:'ZIP',entries,async read(p){const e=entries.get(p);if(!e)fail('Nem található: '+p);const start=e.dataOffset;if(!Number.isSafeInteger(start)||start<e.local+30||start+e.compressed>offset)fail('Eltérő helyi ZIP-útvonal vagy méret.');let out;
  try{if(e.method===0)out=await bytes(file.slice(start,start+e.compressed));else {if(typeof DecompressionStream==='undefined')fail('A böngésző nem támogatja a ZIP-kibontást. Használd a mappaimportot.');const reader=file.slice(start,start+e.compressed).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();out=new Uint8Array(e.size);let at=0;try{for(;;){const {done,value}=await reader.read();if(done)break;if(at+value.length>out.length)fail('A kibontott méret meghaladja a deklarált méretet.');out.set(value,at);at+=value.length;}if(at!==out.length)fail('Hibás kibontott méret.');}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}}
  if(out.length!==e.size||crc32(out)!==e.crc)fail('CRC- vagy mérethiba: '+p);return out;}catch(err){throw new Error('ZIP-bejegyzés olvasása: '+p+' — '+(err?.message||String(err)),{cause:err});}
 }};
}
function folderOpen(files){const entries=new Map(),seen=new Set();let sum=0;for(const f of files){const p=safePath(f.webkitRelativePath||f.name),k=p.normalize('NFC').toLowerCase();if(seen.has(k)||!Number.isSafeInteger(f.size)||f.size<0||f.size>MAX||sum+f.size>TOTAL||entries.size>=MAX_ENTRIES)fail('Ütköző vagy túlméretezett mappaimport.');seen.add(k);sum+=f.size;entries.set(p,{size:f.size,file:f});}hierarchy([...entries.keys()].map(p=>[p,false]));return {kind:'Mappa',entries,async read(p){const e=entries.get(p);if(!e)fail('Hiányzó fájl.');return bytes(e.file);}};}
// A small inventory overlay can reuse an immutable full historical inventory.
// This is an internal storage representation; the logical legacy JSON remains complete.
async function readExpandedInventory(fs,path,prefix){
 const entry=fs.entries.get(path);if(!entry||entry.size>8*1024*1024)fail('Hiányzó vagy túlméretezett leltár.');
 const data=await fs.read(path);if(data.length>16384)return data;
 const safeJSON=bytes=>JSON.parse(utf8.decode(bytes),(k,v)=>{if(['__proto__','constructor','prototype'].includes(k)||typeof v==='number'&&!Number.isFinite(v))fail('Tiltott leltáradat.');return v;});
 const delta=safeJSON(data);if(!['csanadi-inventory-overlay-v1','csanadi-inventory-overlay-v2'].includes(delta.format))return data;const trailing=delta.format==='csanadi-inventory-overlay-v2';
 const match=/expanded-inventory(\d+)\.json$/.exec(path),work=Number(match?.[1]);
 if(Object.keys(delta).sort().join(',')!=='auxiliaryText,base,baseFiles,format,release,size'||!Number.isSafeInteger(work)||!Number.isSafeInteger(delta.base)||delta.base<81||delta.base>=work||releaseWorkNumber(delta.release)!==work||!Number.isSafeInteger(delta.size)||delta.size<1||delta.size>8*1024*1024)fail('Érvénytelen leltárkülönbség.');
 const basePath=prefix+'tools/development/expanded-inventory'+delta.base+'.json',baseEntry=fs.entries.get(basePath);
 if(!baseEntry||baseEntry.size>8*1024*1024)fail('Hiányzó leltáralap.');
 const base=safeJSON(await fs.read(basePath));
 if(base.format||!base.baseFiles||!delta.baseFiles||Array.isArray(delta.baseFiles)||Object.keys(base.baseFiles).join('\n')!==Object.keys(delta.baseFiles).join('\n')||Object.values(delta.baseFiles).some(v=>typeof v!=='string'||!/^[a-f0-9]{64}$/.test(v)))fail('Érvénytelen leltáralap vagy lenyomat.');
 if(!delta.auxiliaryText||Object.keys(delta.auxiliaryText).join('\n')!==Object.keys(base.auxiliaryText??{}).join('\n'))fail('Érvénytelen kiegészítő leltár.');
 for(const [id,value] of Object.entries(delta.auxiliaryText)){if(!value||Object.keys(value).sort().join(',')!=='path,sha256,size'||value.path!==base.auxiliaryText[id].path||!Number.isSafeInteger(value.size)||value.size<0||!/^([a-f0-9]{64})$/.test(value.sha256))fail('Érvénytelen kiegészítő lenyomat.');}
 base.release=delta.release;base.baseFiles=delta.baseFiles;base.auxiliaryText=delta.auxiliaryText;
 const result=new TextEncoder().encode(JSON.stringify(base)+(trailing?'\n':''));if(result.length!==delta.size)fail('Eltérő logikai leltárméret.');return result;
}
async function projectOpen(fs){const roots=[...fs.entries.keys()].filter(p=>p==='json/config.json'||p.endsWith('/json/config.json')).map(p=>p.slice(0,-'json/config.json'.length)).filter(p=>fs.entries.has(p+'json/structure.json')&&fs.entries.has(p+'index.html'));const primary=roots.filter(p=>p==='weboldal/'||p.endsWith('/weboldal/'));const pool=primary.length?primary:roots;const minDepth=Math.min(...pool.map(p=>p.split('/').length));const candidates=pool.filter(p=>p.split('/').length===minDepth);if(candidates.length!==1)fail('Nem azonosítható egyértelmű fő weboldal.');const prefix=candidates[0];const physicalFs=fs, unified=fs.entries.has(prefix+'tools/Weboldalkezelo.html');
// Keep the legacy baseline logical paths byte-identical; physical export uses physicalFs.
if(unified){const legacy=['apply_package.py','editor-app.js','editor-files.js','editor-inventory.json','editor-model.js','editor-ui.js','editor.css','editor_inventory.py','index.html','sync_logo_config.py'];const aliases=new Map(),entries=new Map([...fs.entries].filter(([p])=>!p.startsWith(prefix+'tools/')&&!p.startsWith(prefix+'admintools/')&&p!==prefix+'README.md'));const expanded=expandedInventory(fs.entries,prefix);const inventory=fs.entries.has(expanded)?await readExpandedInventory(physicalFs,expanded,prefix):null;for(const n of legacy){const k=prefix+'tools/'+n,source=n==='editor-inventory.json'&&fs.entries.has(expanded)?expanded:prefix+'tools/development/legacy-original/'+n+'.txt';if(!fs.entries.has(source))fail('Hiányzó eredeti eszközforrás: '+n);entries.set(k,n==='editor-inventory.json'&&inventory?{...fs.entries.get(source),size:inventory.length}:fs.entries.get(source));aliases.set(k,source);}fs={...fs,entries,read:p=>inventory&&p===prefix+'tools/editor-inventory.json'?Promise.resolve(inventory.slice()):physicalFs.read(aliases.get(p)??p)};}
const localEditor=p=>p.startsWith('weboldalkezelo/')||p.startsWith('admintools/')||p==='README.md';const readJson=async p=>{if(localEditor(p))fail('A helyi szerkesztő nem webroot.');const e=fs.entries.get(prefix+p);if(!e||e.size>8*1024*1024)fail('Hiányzó vagy túlméretezett JSON.');return JSON.parse(utf8.decode(await fs.read(prefix+p)),(k,v)=>{if(['__proto__','constructor','prototype'].includes(k)||typeof v==='number'&&!Number.isFinite(v))fail('Tiltott JSON kulcs vagy érték.');return v;});};const config=await readJson('json/config.json'),structure=await readJson('json/structure.json');if(!config||typeof config!=='object'||!structure||typeof structure!=='object')fail('Hibás alapkonfiguráció.');const localSnapshot=[...fs.entries.keys()].some(k=>k==='HELYI_FORRASALAP_MANIFEST.json'||k.endsWith('/HELYI_FORRASALAP_MANIFEST.json'));const compatible=!localSnapshot&&supportedRelease(config.release)&&config.schemaVersion==='2.30'&&structure.schema==='csanadi-structure-3.0'&&structure.release===config.release&&Array.isArray(structure.groups)&&structure.groups.length<=100&&structure.groups.every(g=>g&&typeof g.id==='string'&&typeof g.label==='string'&&Array.isArray(g.children)&&g.children.length<=1000&&g.children.every(c=>c&&typeof c.id==='string'&&typeof c.label==='string'));return {fs,physicalFs,prefix,config,structure,compatible,localSnapshot,paths:[...fs.entries.keys()].filter(p=>p.startsWith(prefix)).map(p=>p.slice(prefix.length)).filter(p=>!localEditor(p)).sort(),readJson};}
class Workspace {constructor(project){this.project=project;this.past=[];this.future=[];this.changes=new Map();this.rev=0;}
 apply(path,before,after){if(!this.project.compatible)fail('Nem támogatott séma: csak olvasható.');if(!this.project.paths.includes(path)||!path.endsWith('.json'))fail('Nem szerkeszthető útvonal.');const previous=this.changes.get(path);const next=JSON.stringify(before)===JSON.stringify(after)?undefined:{before:structuredClone(before),after:structuredClone(after)};if(JSON.stringify(previous)===JSON.stringify(next))return;this.past.push({path,previous,next});this.future=[];this.set(path,next);}
 set(p,x){if(x===undefined)this.changes.delete(p);else this.changes.set(p,x);this.rev++;}
 undo(){const x=this.past.pop();if(x){this.set(x.path,x.previous);this.future.push(x);}}
 redo(){const x=this.future.pop();if(x){this.set(x.path,x.next);this.past.push(x);}}
 export(){return {format:'csanadi-local-draft-0.1',release:this.project.config.release,sourcePrefix:this.project.prefix,revision:this.rev,publishable:false,changes:[...this.changes].map(([path,x])=>({path,...x}))};}}
root.CsanadiCore={supportedRelease,releaseWorkNumber,expandedInventory,readExpandedInventory,safePath,crc32,zipOpen,snapshotZip,folderOpen,projectOpen,Workspace};if(typeof module!=='undefined')module.exports=root.CsanadiCore;
})(globalThis);
