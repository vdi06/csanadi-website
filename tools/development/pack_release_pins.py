from pathlib import Path
import sys,json,hashlib,base64,struct,subprocess,tempfile,argparse,re
# Only execute a trusted local build input; never imported user content.
def read(source):
 return json.loads(subprocess.check_output(['node','-e',"require(process.argv[1]);process.stdout.write(JSON.stringify(Object.fromEntries(Object.keys(globalThis).filter(k=>/^CsanadiReleaseBaseline[0-9]*$/.test(k)).map(k=>[k,globalThis[k]]))))",str(source.resolve())],text=True))
def compact(maps):
 paths=[];digests=[];pairs=[];pindex={};dindex={};pairindex={};revs={}
 def intern(value,pool,index):
  if value not in index:index[value]=len(pool);pool.append(value)
  return index[value]
 def packed(values):
  # Little-endian, explicit and platform-independent. Wider fallback for future growth.
  return base64.b64encode(struct.pack('<'+'I'*len(values),*values) if width==4 else struct.pack('<'+'H'*len(values),*values)).decode()
 indices={}
 for name,m in maps.items():
  if not re.fullmatch(r'CsanadiReleaseBaseline[0-9]*',name):raise ValueError(name)
  rows=[]
  for path,digest in m.items():
   if not isinstance(path,str) or not re.fullmatch(r'[0-9a-f]{64}',digest):raise ValueError(path)
   x=intern(path,paths,pindex);y=intern(digest,digests,dindex);rows.append(intern((x,y),pairs,pairindex))
  indices[name]=rows
 width=2 if max(len(paths),len(digests),len(pairs))<=65536 else 4
 for name,rows in indices.items():revs[name]=packed(rows)
 dump=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
 return '''/* 141: packed little-endian release pins. Build with pack_release_pins.py. */
(function(root){'use strict';
const paths='''+dump(paths)+''';
const width='''+str(width)+''';
const digestText='''+dump(base64.b64encode(b''.join(bytes.fromhex(d) for d in digests)).decode())+''';
const pairText='''+dump(packed([v for pair in pairs for v in pair]))+''';
const revisions='''+dump(revs)+''';
function decode(text){return typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(text):Uint8Array.from(atob(text),c=>c.charCodeAt(0));}
function indexReader(text){const bytes=decode(text);if(bytes.byteLength%width)throw Error('Sérült kiadási index');const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);return {length:bytes.byteLength/width,at:i=>width===2?view.getUint16(i*width,true):view.getUint32(i*width,true)};}
let pairIndex,digestBytes;const digestCache=[];
function digest(i){if(digestCache[i]!==undefined)return digestCache[i];digestBytes??=decode(digestText);const bytes=digestBytes.subarray(i*32,(i+1)*32);if(bytes.length!==32)throw Error('Sérült SHA-256 index');return digestCache[i]=typeof bytes.toHex==='function'?bytes.toHex():Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');}
function materialize(text){pairIndex??=indexReader(pairText);const indices=indexReader(text),rows=[];for(let i=0;i<indices.length;i++){const j=indices.at(i)*2;rows.push([paths[pairIndex.at(j)],digest(pairIndex.at(j+1))]);}return Object.freeze(Object.fromEntries(rows));}
for(const [name,text] of Object.entries(revisions)){Object.defineProperty(root,name,{configurable:true,enumerable:true,get(){const value=materialize(text);Object.defineProperty(root,name,{value,writable:true,configurable:true,enumerable:true});return value;},set(value){Object.defineProperty(root,name,{value,writable:true,configurable:true,enumerable:true});}});}
})(globalThis);
''',{'maps':len(maps),'entries':sum(map(len,maps.values())),'paths':len(paths),'digests':len(digests),'pairs':len(pairs),'index_width':width}
def main():
 p=argparse.ArgumentParser(description='Pack trusted local release-pin JS and verify exact round-trip. Never run on an imported source.');p.add_argument('--source',type=Path,default=Path(__file__).resolve().parents[1]/'release-allowlist.js');p.add_argument('--output',type=Path);a=p.parse_args();target=a.output or a.source
 maps=read(a.source);content,stats=compact(maps)
 with tempfile.NamedTemporaryFile(suffix='.js',dir=target.parent,delete=False) as tmp:
  candidate=Path(tmp.name);tmp.write(content.encode())
 try:
  if json.dumps(maps,ensure_ascii=False)!=json.dumps(read(candidate),ensure_ascii=False):raise ValueError('Round-trip mismatch')
  candidate.replace(target)
 finally:candidate.unlink(missing_ok=True)
 print(json.dumps({**stats,'bytes':target.stat().st_size}))
if __name__=='__main__':main()
