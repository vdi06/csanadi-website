"""Generate source inventory for the offline editor (no private files)."""
import json, pathlib, hashlib, re, sys
root=pathlib.Path(sys.argv[1]).resolve(); data=root/'shared/data'; cfg=json.loads((root/'json/config.json').read_text());release=cfg['release']
paths=['shared/data/media/catalog.json','shared/data/documents/catalog.json','shared/data/search/details.json','json/config.json','json/structure.json','shared/data/site.json']
media=json.loads((root/paths[0]).read_text())['data'];docs=json.loads((root/paths[1]).read_text())['data'];
refs={'media':{},'documents':{}}; assets={}
# Exact deep links and explicit identifier-valued properties in existing content.
# Exclude generated/derived catalog/search and historical audit; those have separate handling.
excluded=set(paths[:3])|{'shared/data/documents/release-audit.json','tools/editor-inventory.json'}
for p in sorted([*data.rglob('*.json'),*(root/'json').glob('*.json'),*(root/'share').rglob('*.html'),root/'index.html',*root.glob('desktop/*.js'),*root.glob('tablet/**/*.js'),*root.glob('mobile/*.js'),*(root/'shared/js').rglob('*.js'),*(root/'shared/css').rglob('*.css')]):
 rel=p.relative_to(root).as_posix()
 if rel in excluded or rel.startswith('shared/data/documents/text/'):continue
 text=p.read_text(encoding='utf-8')
 for kind,cat,segment in [('media',media,'kep'),('documents',docs,'dokumentum')]:
  for item in cat['items']:
   ident=re.escape(item['id']);
   if re.search(r'/'+segment+r'/'+ident+r'(?![a-z0-9-])',text) or re.search(r'"(?:mediaId|imageId|documentId)"\s*:\s*"'+ident+r'"',text):refs[kind].setdefault(item['id'],[]).append(rel)
 # Normalize literal relative, root and absolute URL references to the same asset key.
 for match in re.finditer(r'(?<![A-Za-z0-9_-])shared/assets/(?:media|documents)/[a-zA-Z0-9_./-]+\.(?:webp|jpg|png|pdf|txt|svg)',text,re.I):
  candidate='./'+match.group()
  if (root/candidate).is_file():assets.setdefault(candidate,[]).append(rel)
files={}
for p in sorted((root/'shared/assets').rglob('*')):
 if p.is_file():files['./'+p.relative_to(root).as_posix()]={'size':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
# Existing album share pages are not silently invalidated by an editor package.
albumShares=[]
for p in sorted((root/'share/album').rglob('index.html')):
 dim,ident=p.relative_to(root/'share/album').parts[:2];albumShares.append([dim,ident])
aux={p.stem:{'path':p.relative_to(root).as_posix(),'size':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in (data/'documents/text').glob('*.json')}
out={'auxiliaryText':aux,'schema':'editor-inventory-1','release':release,'baseFiles':{p:hashlib.sha256((root/p).read_bytes()).hexdigest() for p in paths},'assets':files,'recordReferences':refs,'assetReferences':{k:sorted(set(v)) for k,v in assets.items()},'albumShares':albumShares}
(root/'tools/editor-inventory.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
print('inventory',len(files),'assets',sum(map(len,refs.values())),'referenced record IDs',len(albumShares),'album share pages')
