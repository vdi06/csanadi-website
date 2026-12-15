from pathlib import Path
import sys,json,hashlib,base64,struct,subprocess,tempfile,argparse,re
# Only execute a trusted local build input; never imported user content.
def read(source):
 return json.loads(subprocess.check_output(['node','-e',"require(process.argv[1]);process.stdout.write(JSON.stringify(Object.fromEntries(Object.keys(globalThis).filter(k=>/^CsanadiReleaseBaseline[0-9]*$/.test(k)).map(k=>[k,globalThis[k]]))))",str(source.resolve())],text=True))
def compact(maps):
 paths=[];digests=[];pindex={};dindex={};orders=[];orderindex={};indices={};revs={}
 def intern(value,pool,index):
  if value not in index:index[value]=len(pool);pool.append(value)
  return index[value]
 def packed(values,widths):
  out=bytearray();acc=used=0
  for i,value in enumerate(values):
   bits=widths[i%len(widths)]
   if not 0<=value<1<<bits:raise ValueError('Index out of range')
   acc|=value<<used;used+=bits
   while used>=8:out.append(acc&255);acc>>=8;used-=8
  if used:out.append(acc)
  return base64.b64encode(out).decode()
 for name,m in maps.items():
  if not re.fullmatch(r'CsanadiReleaseBaseline[0-9]*',name):raise ValueError(name)
  order=[];rows=[]
  for path,digest in m.items():
   if not isinstance(path,str) or not re.fullmatch(r'[0-9a-f]{64}',digest):raise ValueError(path)
   order.append(intern(path,paths,pindex));rows.append(intern(digest,digests,dindex))
  oi=intern(tuple(order),orders,orderindex);indices[name]=(oi,rows)
 pathbits,digestbits,posbits=[max(1,(n-1).bit_length()) for n in (len(paths),len(digests),max(map(len,orders)))]
 if max(pathbits,digestbits,posbits)>32:raise ValueError('Index too wide')
 # Path order is independent of the hash sequence. Use bounded deltas between same-length orders.
 orderrecords=[];depths=[]
 for i,order in enumerate(orders):
  best=[None,packed(order,[pathbits]),len(order)];depth=0
  for j,old in enumerate(orders[:i]):
   if len(old)!=len(order) or depths[j]>=7:continue
   delta=[v for at,(a,b) in enumerate(zip(old,order)) if a!=b for v in (at,b)]
   data=packed(delta,[posbits,pathbits])
   if len(data)<len(best[1]):best=[j,data,len(delta)];depth=depths[j]+1
  orderrecords.append(best);depths.append(depth)
 previous=None;depth=0
 for name,(oi,rows) in indices.items():
  old=indices[previous][1] if previous else []
  delta=[v for i,(a,b) in enumerate(zip(old,rows)) if a!=b for v in (i,b)]
  if previous and len(old)==len(rows) and len(delta)//2*(posbits+digestbits)<len(rows)*digestbits and depth<7:
   revs[name]=[oi,previous,packed(delta,[posbits,digestbits]),len(delta)];depth+=1
  else:revs[name]=[oi,None,packed(rows,[digestbits]),len(rows)];depth=0
  previous=name
 dump=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
 return '''/* 147: independent path-order and digest dictionaries; bounded checkpoint deltas. */
(function(root){'use strict';
const paths='''+dump(paths)+''';
const widths='''+dump([pathbits,digestbits,posbits])+''';
const digestText='''+dump(base64.b64encode(b''.join(bytes.fromhex(d) for d in digests)).decode())+''';
const orders='''+dump(orderrecords)+''';
const revisions='''+dump(revs)+''';
function decode(text){return typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(text):Uint8Array.from(atob(text),c=>c.charCodeAt(0));}
function indexReader(text,fields,count){const bytes=decode(text),stride=fields.reduce((a,b)=>a+b,0);if(!Number.isSafeInteger(count)||count<0||count%fields.length||fields.some(w=>w<1||w>32))throw Error('Sérült kiadási index');const bits=count/fields.length*stride;if(bytes.length!==Math.ceil(bits/8)||(bits%8&&bytes.at(-1)>=2**(bits%8)))throw Error('Sérült kiadási index');return {length:count,at(i){if(!Number.isSafeInteger(i)||i<0||i>=count)throw Error('Sérült kiadási pozíció');const field=i%fields.length,w=fields[field],start=Math.floor(i/fields.length)*stride+(field?fields[0]:0),shift=start%8,offset=Math.floor(start/8),n=Math.ceil((shift+w)/8);let value=0;for(let j=n-1;j>=0;j--)value=value*256+bytes[offset+j];return Math.floor(value/2**shift)%2**w;}};}
let digestBytes;const digestCache=[],orderCache=[];
function digest(i){if(digestCache[i]!==undefined)return digestCache[i];digestBytes??=decode(digestText);const bytes=digestBytes.subarray(i*32,(i+1)*32);if(bytes.length!==32)throw Error('Sérült SHA-256 index');return digestCache[i]=typeof bytes.toHex==='function'?bytes.toHex():Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');}
function reconstruct(base,text,count,width){if(base===null){const r=indexReader(text,[width],count);return Array.from({length:r.length},(_,i)=>r.at(i));}const rows=base.slice(),delta=indexReader(text,[widths[2],width],count);for(let i=0;i<delta.length;i+=2){const at=delta.at(i);if(at>=rows.length)throw Error('Sérült kiadási pozíció');rows[at]=delta.at(i+1);}return rows;}
function pathOrder(i,depth=0){if(depth>7||!Number.isSafeInteger(i)||i<0||i>=orders.length)throw Error('Sérült útvonalsorrend');if(orderCache[i])return orderCache[i];const [prior,text,count]=orders[i];if(prior!==null&&prior>=i)throw Error('Sérült útvonallánc');const rows=reconstruct(prior===null?null:pathOrder(prior,depth+1),text,count,widths[0]);if(new Set(rows).size!==rows.length||rows.some(n=>n>=paths.length))throw Error('Sérült útvonalindex');return orderCache[i]=rows;}
function revisionIndices(name,depth=0){if(depth>7||!Object.hasOwn(revisions,name))throw Error('Sérült kiadási lánc');const [,prior,text,count]=revisions[name];return reconstruct(prior===null?null:revisionIndices(prior,depth+1),text,count,widths[1]);}
function materialize(name){const order=pathOrder(revisions[name][0]),indices=revisionIndices(name);if(order.length!==indices.length)throw Error('Sérült kiadási sorrend');return Object.freeze(Object.fromEntries(order.map((p,i)=>[paths[p],digest(indices[i])])));}
for(const name of Object.keys(revisions)){Object.defineProperty(root,name,{configurable:true,enumerable:true,get(){const value=materialize(name);Object.defineProperty(root,name,{value,writable:true,configurable:true,enumerable:true});return value;},set(value){Object.defineProperty(root,name,{value,writable:true,configurable:true,enumerable:true});}});}
})(globalThis);
''',{'maps':len(maps),'entries':sum(map(len,maps.values())),'paths':len(paths),'digests':len(digests),'path_orders':len(orders),'bit_widths':[pathbits,digestbits,posbits],'delta_revisions':sum(v[1] is not None for v in revs.values())}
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
