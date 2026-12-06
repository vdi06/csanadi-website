#!/usr/bin/env python3
"""Sync the canonical logoSelection settings to gate/legacy configuration and editor inventory.
Local only. Edit json/config.json first. Never writes, creates or removes a logo asset.
Use --check to verify without writes. Only trusted, operator-supplied logo artwork is supported.
"""
import argparse, hashlib, json, math, os, pathlib, re, subprocess, sys, tempfile
from xml.etree import ElementTree as ET

DERIVED=('shared/data/site.json','shared/data/gate-config.json')
CANONICAL='json/config.json'
INVENTORY='tools/editor-inventory.json'
PATTERN=re.compile(r'\./shared/assets/media/logo/[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:svg|png|webp)\Z',re.I)

def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def require(condition,message):
 if not condition: raise ValueError(message)
def read(path): return json.loads(path.read_text(encoding='utf-8'))
def validated(root,options,site):
 require(isinstance(options,dict) and type(options.get('enabled')) is bool and options.get('default') in ('original','alternative'),'Hibás logoSelection kapcsoló vagy alapértelmezés.')
 for name in ('originalLabel','alternativeLabel','alternativeAlt'):
  value=options.get(name);require(isinstance(value,str) and 0<len(value.strip())<=120 and len(value)<=120,'Hibás logófelirat: '+name)
 path=options.get('alternative');require(path is None or isinstance(path,str) and PATTERN.fullmatch(path) and '..' not in path,'Az alternatív útvonal csak helyi SVG, PNG vagy WebP lehet a logo mappában.')
 if path is None:
  require(options.get('preview') is None,'Logóelőnézethez forrás szükséges.')
  require(options['default']!='alternative' or not options['enabled'],'Alternatív alapértelmezéshez szükséges egy fájl.');return None,None
 require(path not in (site.get('crest'),site.get('headerCrest')),'A második logó nem lehet az eredeti fájl.')
 folder=root/'shared/assets/media/logo';candidate=root/path;file=candidate.resolve();require(folder.resolve().is_relative_to(root) and file.is_relative_to(folder.resolve()) and not candidate.is_symlink() and file.is_file(),'Hiányzó alternatív logófájl: '+path)
 require(0<file.stat().st_size<=64*1024*1024,'A logófájl üres vagy meghaladja a 64 MiB-os helyi ellenőrzési korlátot.')
 for original in (site.get('crest'),site.get('headerCrest')):
  if isinstance(original,str) and (root/original).is_file():require(not file.samefile(root/original),'Az alternatív logó az eredeti fájlra mutat.')
 raw=file.read_bytes();suffix=file.suffix.lower()
 if suffix=='.png':require(raw.startswith(b'\x89PNG\r\n\x1a\n') and raw[12:16]==b'IHDR','Hibás PNG fejléc.')
 elif suffix=='.webp':require(raw[:4]==b'RIFF' and raw[8:12]==b'WEBP','Hibás WebP fejléc.')
 else:
  text=raw.decode('utf-8-sig',errors='strict');require('\x00' not in text,'Az SVG UTF-8 kódolású legyen.')
  require(not re.search(r'<!\s*(?:DOCTYPE|ENTITY)',text,re.I),'SVG dokumentumtípus vagy entitás nem engedélyezett.')
  declaration=re.match(r'^\s*<\?xml\s+[^?]*\?>',text,re.I)
  if declaration:
   encoding=re.search(r'''encoding\s*=\s*["']([^"']+)["']''',declaration.group(0),re.I);require(not encoding or encoding.group(1).lower() in ('utf-8','utf8'),'Az SVG XML-deklaráció UTF-8 kódolást használjon.')
  remainder=text[declaration.end():] if declaration else text;require('<?' not in remainder,'SVG feldolgozási utasítás nem engedélyezett.')
  svg=ET.fromstring(text);require(svg.tag=='{http://www.w3.org/2000/svg}svg','Az SVG gyökérelemhez a szabványos SVG névtér szükséges.')
  # Ha van viewBox, az önálló logó látható, véges koordinátatartományt igényel.
  if 'viewBox' in svg.attrib:
   number=r'([-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?)'
   value=svg.attrib['viewBox'];require(len(value)<=512,'Túl hosszú SVG viewBox.')
   fields=re.fullmatch(r'\s*'+r'(?:\s*,\s*|\s+)'.join([number]*4)+r'\s*',value)
   require(fields is not None,'Hibás SVG viewBox.')
   box=[float(v) for v in fields.groups()];require(all(math.isfinite(v) for v in box) and box[2]>0 and box[3]>0,'Az SVG viewBox mérete legyen pozitív és véges.')
  # Explicit root dimensions must be finite and positive; percentages and CSS absolute/font units remain legal.
  for dimension in ('width','height'):
   if dimension in svg.attrib:
    size=re.fullmatch(r'\s*([-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?)(?:px|pt|pc|mm|cm|in|em|ex|rem|ch|vw|vh|vmin|vmax|%)?\s*',svg.attrib[dimension])
    require(size is not None and math.isfinite(float(size.group(1))) and float(size.group(1))>0,'Érvénytelen SVG gyökérméret: '+dimension)
  # Conservative basic checks only. This is not a general SVG sanitizer.
  ids=set();references=set()
  for node in svg.iter():
   if "id" in node.attrib:
    identifier=node.attrib["id"];require(bool(identifier) and not any(c.isspace() for c in identifier) and identifier not in ids,"Üres, szóközös vagy ismételt SVG azonosító.");ids.add(identifier)
   name=node.tag.rsplit('}',1)[-1].lower();require(node.tag.startswith('{http://www.w3.org/2000/svg}'),'Idegen SVG elemnévtér nem engedélyezett.');require(name not in ('script','foreignobject','iframe','object','embed','style','animate','animatetransform','animatemotion','set','discard','mpath','animatecolor','handler','listener'),'Aktív vagy külső SVG elem nem engedélyezett: '+name)
   for k,v in node.attrib.items():
    n=k.rsplit('}',1)[-1].lower();require(not n.startswith('on'),'SVG eseménykezelő nem engedélyezett.');require(n!='base','SVG bázis-URL nem engedélyezett.')
    require('\\' not in v and '/*' not in v and not re.search(r'@import',v,re.I),'SVG CSS-escape vagy import nem engedélyezett.')
    require(not re.search(r'(?:-webkit-)?(?:image-set|cross-fade|image|paint|src)\s*\(',v,re.I),'Nem ellenőrizhető SVG CSS képforrás.')
    if n=='href':
     require(v.startswith('#'),'Külső SVG-hivatkozás nem engedélyezett.');references.add(v[1:])
    for match in re.finditer(r"url\(\s*([^)]*)\)",v,re.I):
     target=match.group(1).strip().strip('\"\'').strip();require(target.startswith('#'),'Külső SVG URL nem engedélyezett.');references.add(target[1:])
  missing=references-ids;require(not missing,'Nem létező belső SVG-hivatkozás: '+repr(sorted(missing)[:5]))
 preview=options.get('preview')
 if preview is not None:
  require(isinstance(preview,dict) and preview.get('source')==path and preview.get('sourceSha256')==hashlib.sha256(raw).hexdigest(),'A logóelőnézet forráslenyomata eltér; készíts új előnézetet vagy töröld a preview mezőt.')
  candidate=preview.get('path');require(isinstance(candidate,str) and PATTERN.fullmatch(candidate) and candidate.lower().endswith('.webp') and '..' not in candidate and candidate!=path and candidate not in (site.get('crest'),site.get('headerCrest')),'Hibás logóelőnézet útvonala.')
  target=root/candidate;require(target.is_file() and not target.is_symlink() and target.resolve().is_relative_to(folder.resolve()) and 0<target.stat().st_size<=4_000_000,'Hiányzó vagy túl nagy logóelőnézet.')
  data=target.read_bytes();require(data[:4]==b'RIFF' and data[8:12]==b'WEBP' and preview.get('sha256')==hashlib.sha256(data).hexdigest(),'Hibás logóelőnézet vagy lenyomat.')
 if len(raw)>4_000_000: print('FIGYELEM: 4 MB felett az offline logógyorsítótár nem garantált.',file=sys.stderr)
 return path,hashlib.sha256(raw).hexdigest()

def atomic(path,data):
 fd,tmp=tempfile.mkstemp(prefix=path.name+'.',dir=path.parent)
 try:
  with os.fdopen(fd,'wb') as f:f.write(data)
  os.chmod(tmp,path.stat().st_mode & 0o777 if path.exists() else 0o644)
  os.replace(tmp,path)
 finally:
  pathlib.Path(tmp).unlink(missing_ok=True)

def check(root,options,asset,asset_sha,canonical_sha):
 require(sha(root/CANONICAL)==canonical_sha,'A központi logókonfiguráció időközben változott.')
 for name in DERIVED:require(read(root/name)['site'].get('logoSelection')==options,'Eltérő logókonfiguráció: '+name)
 inv=read(root/INVENTORY)
 for name in (CANONICAL,DERIVED[0]):require(inv['baseFiles'].get(name)==sha(root/name),'Eltérő szerkesztői alapfájl-lenyomat: '+name)
 if asset:
  require(sha(root/asset)==asset_sha,'Az ellenőrzött logófájl időközben megváltozott.')
  require(inv['assets'].get(asset)=={'size':(root/asset).stat().st_size,'sha256':sha(root/asset)},'Az alternatív logó nincs a szerkesztői leltárban.')
  require(set((CANONICAL,*DERIVED))<=set(inv['assetReferences'].get(asset,[])),'Hiányos logóhivatkozás a szerkesztői leltárban.')

 if options.get('preview'):
  preview=options['preview'];path=preview['path'];require(sha(root/path)==preview['sha256'],'A logóelőnézet időközben változott.')
  require(inv['assets'].get(path)=={'size':(root/path).stat().st_size,'sha256':preview['sha256']},'A logóelőnézet nincs a szerkesztői leltárban.')

def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--root',type=pathlib.Path,default=pathlib.Path(__file__).resolve().parents[1]);ap.add_argument('--check',action='store_true');args=ap.parse_args();root=args.root.resolve()
 canonical=(root/CANONICAL).read_bytes();canonical_sha=hashlib.sha256(canonical).hexdigest();site=json.loads(canonical)['site'];options=site.get('logoSelection');asset,asset_sha=validated(root,options,site)
 if not args.check:
  before={name:(root/name).read_bytes() for name in (*DERIVED,INVENTORY)}
  try:
   for name in DERIVED:
    data=read(root/name);data['site']['logoSelection']=options;atomic(root/name,(json.dumps(data,ensure_ascii=False,indent=2)+'\n').encode())
   subprocess.run([sys.executable,str(root/'tools/editor_inventory.py'),str(root)],check=True,timeout=120)
   check(root,options,asset,asset_sha,canonical_sha)
  except BaseException:
   for name,raw in before.items():atomic(root/name,raw)
   raise
 else:check(root,options,asset,asset_sha,canonical_sha)
 print('OK – a három logókonfiguráció és a szerkesztői leltár egyezik. '+('Alternatív fájl: '+asset if asset else 'Alternatív fájl még nincs megadva.')+' Nincs feltöltés.')

if __name__=='__main__':
 try: main()
 except Exception as error:print('HIBA:',error,file=sys.stderr);sys.exit(1)
