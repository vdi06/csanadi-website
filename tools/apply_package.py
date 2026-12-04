#!/usr/bin/env python3
"""Offline, non-destructive overlay application. Python 3 + Node.js 22.
Usage: python apply_package.py BASE.zip PATCH.zip OUTPUT.zip [--allow-deletions] [--next-release 5.4]
No network calls, no FTP, no writes to the original archive.
"""
import argparse, hashlib, json, os, pathlib, re, stat, subprocess, sys, tempfile, zipfile
P=pathlib.Path
MAX_TOTAL=1024*1024*1024; MAX_PATCH=100*1024*1024
CATALOGS={'shared/data/media/catalog.json','shared/data/documents/catalog.json','shared/data/search/details.json'}
ASSET=re.compile(r'shared/assets/(?:media/(?:web/imported|gallery/(?:400|800|1280))/[a-z0-9_-]+\.webp|media/gallery/covers/(?:sport|schoolYear|event)-[a-z0-9-]+\.webp|documents/(?:[a-z0-9_-]+/)*[a-z0-9_-]+\.(?:pdf|txt|png|jpg|webp))\Z')
AUX=re.compile(r'shared/data/documents/text/[a-z0-9-]+\.json\Z')
def require(c,msg):
 if not c:raise ValueError(msg)
def read_json(p):
 def pairs(seq):
  out={}
  for k,v in seq:
   require(k not in out and k not in ('__proto__','prototype','constructor'),'Hibás JSON-kulcs: '+k);out[k]=v
  return out
 return json.loads(p.read_bytes(),object_pairs_hook=pairs,parse_constant=lambda k:(_ for _ in ()).throw(ValueError('Hibás JSON-szám')))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
# Regenerate only the existing reviewed local core set, never discover CDN or new paths.
CORE_PATTERN=re.compile(r'const CORE_DIGESTS=Object\.freeze\((\{[^\n]*?\})\);')
REV_PATTERN=re.compile(r'const CORE_CACHE_REVISION="([0-9a-f]{20})";')
CORE_PATH=re.compile(r'(?:shared|desktop|tablet|mobile)/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+\.(?:js|css)\Z')
def core_inventory(root):
 sw=root/'sw.js';source=sw.read_text(encoding='utf-8');matches=list(CORE_PATTERN.finditer(source));revisions=list(REV_PATTERN.finditer(source))
 require(len(matches)==len(revisions)==1,'Hiányzó vagy többszörös offline core-leltár')
 def pairs(seq):
  out={}
  for k,v in seq:
   require(k not in out,'Duplikált core-leltári útvonal: '+k);out[k]=v
  return out
 original=json.loads(matches[0][1],object_pairs_hook=pairs)
 require(isinstance(original,dict) and {'index.html','json/bootstrap-components.json'}<=set(original),'Hiányos core-leltár')
 actual={}
 for name,digest in original.items():
  require(name in ('index.html','json/bootstrap-components.json') or CORE_PATH.fullmatch(name),'Nem engedélyezett core útvonal: '+name)
  require(isinstance(digest,str) and re.fullmatch(r'[0-9a-f]{64}',digest),'Hibás core-lenyomat: '+name)
  path=root/name;require(path.is_file() and path.resolve().is_relative_to(root.resolve()) and not path.is_symlink() and path.stat().st_size<=1000000,'Hiányzó vagy túl nagy core fájl: '+name)
  actual[name]=sha(path)
 raw=json.dumps(actual,ensure_ascii=False,separators=(',',':'));revision=hashlib.sha256(raw.encode('utf-8')).hexdigest()[:20]
 return sw,source,matches[0],revisions[0],original,actual,raw,revision

def verify_core(root):
 _,_,_,rev,original,actual,_,revision=core_inventory(root)
 require(original==actual and rev[1]==revision,'Elavult vagy sérült offline core-leltár; a kiadás nem csomagolható')
 return {'files':len(actual),'revision':revision}

def regenerate_core(root):
 sw,source,match,rev,original,actual,raw,revision=core_inventory(root)
 edits=[(match.start(1),match.end(1),raw),(rev.start(1),rev.end(1),revision)]
 for start,end,value in sorted(edits,reverse=True):source=source[:start]+value+source[end:]
 sw.write_text(source,encoding='utf-8');return verify_core(root)

def replace_release_tokens(data,old,new):
 # A version token is a complete query value, not a prefix of 5.90 etc.
 data=re.sub(rb'([?&]v=)'+re.escape(old)+rb"(?=$|[&#\s\"'<>\)])",lambda m:m.group(1)+new,data)
 return re.sub(rb'("release"\s*:\s*)"'+re.escape(old)+rb'"',lambda m:m.group(1)+b'"'+new+b'"',data).replace(b'CONTENT_RELEASE = "'+old+b'"',b'CONTENT_RELEASE = "'+new+b'"')

def safe_extract(z,root,limit):
 seen=set();total=0
 for i in z.infolist():
  n=i.filename; parts=n.rstrip('/').split('/')
  require(n not in seen and not n.startswith('/') and '\\' not in n and ':' not in n and all(s not in ('','.','..') for s in parts) and not stat.S_ISLNK(i.external_attr>>16),'Nem biztonságos ZIP-tétel: '+n);seen.add(n);total+=i.file_size;require(total<=limit,'Túl nagy archívum')
 require(z.testzip() is None,'Sérült ZIP')
 z.extractall(root)
 return {i.filename for i in z.infolist() if not i.is_dir()}
NODE_CHECK=r'''
import {readFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const root=resolve(process.argv[1]),patch=resolve(process.argv[2]);const read=async(p)=>new Blob([await readFile(join(root,p.replace(/^\.\//,'')))]);const json=async(p,at=root)=>JSON.parse(await readFile(join(at,p),'utf8'));
const config=await json('json/config.json'),m=await json('shared/data/media/catalog.json'),d=await json('shared/data/documents/catalog.json'),s=await json('shared/data/search/details.json'),inventory=await json('tools/editor-inventory.json'),manifest=await json('manifest.json',patch);
const version=config.release,mod=pathToFileURL(join(root,'tools/editor-model.js')).href+'?v='+version;const {createWorkspace}=await import(mod);const {validateStructure}=await import(pathToFileURL(join(root,'shared/js/data/hub-router.js')).href+'?v='+version);config.structure3=validateStructure(await json('json/structure.json'),config);
const w=createWorkspace({config,media:m,documents:d,search:s,inventory});const files=[];for(const [p,meta] of Object.entries(manifest.files)){if(p.startsWith('shared/assets/'))files.push({path:'./'+p,sha256:meta.sha256,base64:(await readFile(join(patch,p))).toString('base64')});}
await w.restore({schema:'csanadi-editor-backup-1',release:version,baseFiles:inventory.baseFiles,revision:0,media:(await json('shared/data/media/catalog.json',patch)).data,documents:(await json('shared/data/documents/catalog.json',patch)).data,files,deleted:Object.keys(manifest.deleteFiles).filter(p=>p.startsWith('shared/assets/')).map(p=>'./'+p),log:[]});
const result=await w.exportPackage({approved:true,readExisting:read});for(const key of ['schema','release','baseFiles','files','requiredAssets','deleteFiles','reviewOnlyOrphanCandidates'])assert.deepEqual(result.manifest[key],manifest[key],key+' mismatch');console.log('PASS independently reconstructed package manifest and catalogue validation');
'''
def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('base',type=P);ap.add_argument('patch',type=P);ap.add_argument('output',type=P);ap.add_argument('--allow-deletions',action='store_true');ap.add_argument('--next-release');a=ap.parse_args();require(a.base.is_file() and a.patch.is_file(),'Hiányzó bemeneti ZIP');require(not a.output.exists(),'A célfájl már létezik; felülírás nincs');require(a.output.resolve() not in (a.base.resolve(),a.patch.resolve()),'A bemenet nem írható felül');require(a.output.parent.is_dir(),'A célkönyvtár nem létezik');
 with tempfile.TemporaryDirectory(prefix='csanadi-editor-') as tmp:
  t=P(tmp);b=t/'base';p=t/'patch';b.mkdir();p.mkdir()
  with zipfile.ZipFile(a.base) as z:base_names=safe_extract(z,b,MAX_TOTAL)
  with zipfile.ZipFile(a.patch) as z:patch_names=safe_extract(z,p,MAX_PATCH)
  root=b/'weboldal' if (b/'weboldal/json/config.json').is_file() else b;prefix='weboldal/' if root!=b else ''
  verify_core(root)
  cfg=read_json(root/'json/config.json');inventory=read_json(root/'tools/editor-inventory.json');manifest=read_json(p/'manifest.json');release=cfg['release']
  require(manifest.get('schema')=='csanadi-editor-overlay-1' and manifest.get('release')==release and inventory.get('release')==release,'Eltérő kiadás');require(manifest['baseFiles']==inventory['baseFiles'],'Eltérő alapkiadás-lenyomatok');
  for name,h in manifest['baseFiles'].items():require(name in CATALOGS|{'json/config.json','json/structure.json','shared/data/site.json'} and sha(root/name)==h,'Eltérő alapfájl: '+name)
  files=manifest['files'];required=manifest['requiredAssets'];deleted=manifest['deleteFiles'];require(isinstance(files,dict) and isinstance(required,dict) and isinstance(deleted,dict),'Hibás manifest');require(CATALOGS<=set(files) and patch_names==set(files)|{'manifest.json'},'Hiányzó vagy többlet overlay-fájl');require(not(set(files)&set(deleted)) and not(set(required)&set(deleted)) and not(set(files)&set(required)),'Ütköző fájlművelet');require(not deleted or a.allow_deletions,'Törléshez --allow-deletions külön engedély szükséges')
  for name,meta in files.items():
   require(name in CATALOGS or ASSET.fullmatch(name),'Nem engedélyezett fájl: '+name);source=p/name;require(source.is_file() and source.stat().st_size==meta['size'] and sha(source)==meta['sha256'],'Sérült módosítás: '+name);old=root/name;require((sha(old) if old.is_file() else None)==meta['previous'],'Eltérő cserélendő fájl: '+name)
  for name,meta in required.items():require('./'+name in inventory['assets'] and meta==inventory['assets']['./'+name] and (root/name).is_file() and (root/name).stat().st_size==meta['size'] and sha(root/name)==meta['sha256'],'Hiányzó vagy eltérő alap-asset: '+name)
  for name,meta in deleted.items():
   require(ASSET.fullmatch(name) or name in [x['path'] for x in inventory.get('auxiliaryText',{}).values()] or './'+name in inventory['assets'],'Nem engedélyezett törlés: '+name);require((root/name).is_file() and (root/name).stat().st_size==meta['size'] and sha(root/name)==meta['sha256'],'Eltérő törlendő fájl: '+name)
  for cat,id in [('shared/data/media/catalog.json','media'),('shared/data/documents/catalog.json','documents')]:
   d=read_json(p/cat);require(d.get('id')==id and d.get('schema')=='domain-1' and d.get('release')==release,'Hibás katalógus: '+cat);require(all(x.get('publication')!='draft' and x.get('editorDraft') is not True for x in d['data']['items']),'Magántervezet a kiadási csomagban')
  subprocess.run(['node','--input-type=module','-e',NODE_CHECK,str(root),str(p)],check=True,timeout=240)
  for name in files:
   target=root/name;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes((p/name).read_bytes())
  for name in deleted:(root/name).unlink()
  if a.next_release:
   v=a.next_release;require(re.fullmatch(r'\d+\.\d+',v) and tuple(map(int,v.split('.')))>tuple(map(int,release.split('.'))),'Az új verziónak nagyobbnak kell lennie');old=release.encode();new=v.encode()
   for f in root.rglob('*'):
    if f.is_file() and f.suffix in ('.js','.css','.html','.json'):
     x=f.read_bytes();y=replace_release_tokens(x,old,new)
     if f==root/'offline.html':y=y.replace(b'data-release="'+old+b'"',b'data-release="'+new+b'"').replace('Helyi tartalékoldal · '.encode()+old,'Helyi tartalékoldal · '.encode()+new)
     if f==root/'tools/index.html':y=re.sub(rb'(SZERKESZT\xc5\x90ESZK\xc3\x96Z \xc2\xb7 )\d+\.\d+',lambda m:m.group(1)+new,y)
     if y!=x:f.write_bytes(y)
  subprocess.run([sys.executable,str(root/'tools/editor_inventory.py'),str(root)],check=True,timeout=120)
  if a.next_release:print('Offline core újragenerálva:',regenerate_core(root))
  else:print('Offline core ellenőrizve:',verify_core(root))
  # The final ZIP is written to a sibling temporary file and atomically moved; no in-place extraction onto the project.
  fd,name=tempfile.mkstemp(prefix='csanadi-',suffix='.zip',dir=a.output.parent);os.close(fd);tmpout=P(name)
  try:
   with zipfile.ZipFile(tmpout,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for f in sorted(b.rglob('*')):
     if f.is_file():z.write(f,f.relative_to(b).as_posix())
   with zipfile.ZipFile(tmpout) as z:require(z.testzip() is None,'Sérült kimeneti archívum')
   require(not a.output.exists(),'A cél időközben létrejött');os.link(tmpout,a.output) # atomic no-overwrite on same filesystem
  finally:tmpout.unlink(missing_ok=True)
 print('Új helyi ZIP:',a.output,'; az eredeti változatlan. Feltöltés nem történt.')
 if not a.next_release:print('Azonos verziójú helyi előnézeti ZIP. Éles közzétételhez új kiadásazonosító és további jóváhagyás szükséges.')
if __name__=='__main__':
 try:main()
 except Exception as e:print('HIBA:',e,file=sys.stderr);sys.exit(1)
