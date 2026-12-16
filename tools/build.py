from pathlib import Path
from base64 import b64encode
import re
from tempfile import NamedTemporaryFile
p=Path(__file__).resolve().parent
s=(p/'template.html').read_text(encoding='utf-8')
replacements={}
def put(marker,value):
    if marker in replacements:raise ValueError('Duplicate build marker: '+marker)
    replacements[marker]=value

def assemble(template,values,optional=()):
    # One pass per explicit phase (source, then assets), no recursive substitution.
    pattern=re.compile('|'.join(re.escape(key) for key in values))
    seen=set()
    def replace(match):
        key=match.group()
        if key in seen:raise ValueError('Repeated template marker: '+key)
        seen.add(key)
        return values[key]
    result=pattern.sub(replace,template)
    missing=set(values)-seen-set(optional)
    if missing:raise ValueError('Missing template markers: '+', '.join(sorted(missing)))
    return result

def write_if_changed(path,content):
    data=content.encode('utf-8')
    if path.exists() and path.read_bytes()==data:return
    with NamedTemporaryFile(dir=path.parent,delete=False) as out:
        out.write(data);tmp=Path(out.name)
    try:
        tmp.chmod(path.stat().st_mode & 0o777 if path.exists() else 0o644)
        tmp.replace(path)
    finally:tmp.unlink(missing_ok=True)
for marker,file in [('STYLE','style.css'),('CORE','core.js'),('DATA','data-engine.js'),('CATALOG','catalog-engine.js'),('CONTENT','content-engine.js'),('INST','institution-engine.js'),('DESIGN','design-engine.js'),('EXP','experience-engine.js'),('SEC','security-engine.js'),('BASELINE','release-allowlist.js'),('BLOCK','block-engine.js'),('MEDIARELEASE','media-release-engine.js'),('RELEASE','release-engine.js'),('RCPREP','rcprep-engine.js'),('AUTHOR40','authoring-engine.js'),('RCMATRIX','rcprep-matrix.js'),('WORK41','workplace-engine.js'),('CHECK42','checkpoint-engine.js'),('ROUTES43','routes-engine.js'),('MIGRATION44','migration44-engine.js'),('PROFILES44','profiles44-engine.js'),('CHECK47','checkpoint47-engine.js'),('FEATURE47','feature47-engine.js'),('RECORDS48','records48-engine.js'),('OPERATIONS48','operations48-engine.js'),('SPORTS49','sports49-engine.js'),('TASKS49','tasks49-engine.js'),('CHECK50','checkpoint50-engine.js'),('AUTOSAVE50','autosave50-engine.js'),('SPORTSTATS50','sportstats50-engine.js'),('VISUAL51','visual51-engine.js'),('INTEGRATION52','integration52-engine.js'),('INTEGRATION53','integration53-engine.js'),('HISTORY56','history56-engine.js'),('PERSISTENCE58','persistence58-engine.js'),('EXTENSION59','extension59-engine.js'),('EXTENSION60','extension60-engine.js'),('EXTENSION61','extension61-engine.js'),('EXTENSION62','extension62-engine.js'),('MERGE63','merge63-engine.js'),('MERGE64','merge64-engine.js'),('MERGE65','merge65-engine.js'),('CATALOG66','catalog66-engine.js'),('CATALOG67','catalog67-engine.js'),('CATALOG68','catalog68-engine.js'),('CATALOG69','catalog69-engine.js'),('CATALOG70','catalog70-engine.js'),('EXTENSION71','extension71-engine.js'),('EXTENSION72','extension72-engine.js'),('EXTENSION73','extension73-engine.js'),('EXTENSION74','extension74-engine.js'),('EXTENSION75','extension75-engine.js'),('EXTENSION76','extension76-engine.js'),('EXTENSION77','extension77-engine.js'),('EXTENSION78','extension78-engine.js'),('EXTENSION79','extension79-engine.js'),('EXTENSION80','extension80-engine.js'),('EXTENSION81','extension81-engine.js'),('EXTENSION82','extension82-engine.js'),('EXTENSION83','extension83-engine.js'),('BINARY132','binary-workbench132.js'),('LIFECYCLE133','file-lifecycle133.js'),('EXTENSION84','extension84-engine.js'),('EXTENSION85','extension85-engine.js'),('EXTENSION86','extension86-engine.js'),('EXTENSION90','extension90-engine.js'),('EXTENSION92','extension92-engine.js'),('EXTENSION93','extension93-engine.js'),('APP','app.js'),('CATUI','catalog-ui.js'),('CONTENTUI','content-ui.js'),('INSTUI','institution-ui.js'),('DESIGNUI','design-ui.js'),('EXPUI','experience-ui.js'),('SECUI','security-ui.js'),('RELEASEUI','release-ui.js'),('MEDIARELEASEUI','media-release-ui.js'),('RCUI','rcprep-ui.js'),('AUTHORUI40','authoring-ui.js'),('WORKUI41','workplace-ui.js'),('CHECKUI42','checkpoint-ui.js'),('ROUTESUI43','routes-ui.js'),('MIGRATIONUI44','migration44-ui.js'),('CHECKUI47','checkpoint47-ui.js'),('FEATUREUI47','feature47-ui.js'),('RECORDSUI48','records48-ui.js'),('OPERATIONSUI48','operations48-ui.js'),('SPORTSUI49','sports49-ui.js'),('TASKSUI49','tasks49-ui.js'),('CHECKUI50','checkpoint50-ui.js'),('AUTOSAVEUI50','autosave50-ui.js'),('SPORTSTATSUI50','sportstats50-ui.js'),('VISUALUI51','visual51-ui.js'),('INTEGRATIONUI52','integration52-ui.js'),('INTEGRATIONUI53','integration53-ui.js'),('BLOCKUI54','blocks54-ui.js'),('GROUPUI55','groups55-ui.js'),('HISTORYUI56','history56-ui.js'),('PERSISTENCEUI58','persistence58-ui.js'),('EXTENSIONUI59','extension59-ui.js'),('EXTENSIONUI60','extension60-ui.js'),('EXTENSIONUI61','extension61-ui.js'),('EXTENSIONUI62','extension62-ui.js'),('MERGEUI63','merge63-ui.js'),('MERGEUI64','merge64-ui.js'),('SHELLUI64','shell64-ui.js'),('STUDIOUI65','studio65-ui.js'),('STUDIOUI66','studio66-ui.js'),('STUDIOUI67','studio67-ui.js'),('STUDIOUI68','studio68-ui.js'),('STUDIOUI69','studio69-ui.js'),('STUDIOUI70','studio70-ui.js'),('STUDIOUI71','studio71-ui.js'),('STUDIOUI72','studio72-ui.js'),('STUDIOUI73','studio73-ui.js'),('STUDIOUI74','studio74-ui.js'),('STUDIOUI75','studio75-ui.js'),('STUDIOUI76','studio76-ui.js'),('STUDIOUI77','studio77-ui.js'),('STUDIOUI78','studio78-ui.js'),('STUDIOUI79','studio79-ui.js'),('STUDIOUI80','studio80-ui.js'),('STUDIOUI81','studio81-ui.js'),('STUDIOUI82','studio82-ui.js'),('STUDIOUI83','studio83-ui.js'),('STUDIOUI85','studio85-ui.js'),('STUDIOUI86','studio86-ui.js'),('STUDIOUI90','studio90-ui.js'),('GATE88','gate88-ui.js'),('STUDIOUI91','studio91-ui.js'),('STUDIOUI92','studio92-ui.js'),('STUDIOUI93','studio93-ui.js'),('CATWORK129','catalog-workbench129.js'),('STUDIOUI97','studio97-ui.js'),('STUDIOUI99','studio99-ui.js'),('STUDIOUI98','studio98-ui.js'),('STUDIOUI94','studio94-ui.js'),('BOARD99','board99-ui.js'),('PAGER101','pager101-ui.js'),('GRAND114','grand114-ui.js'),('REBUILD126','rebuild126-ui.js'),('DRAFT147','draft147-engine.js'),('AUTODRAFT148','autodraft148.js'),('INPUT131','input-recovery131.js'),('VISUAL143','visual143-ui.js'),('HYBRID161','hybrid161-ui.js'),('COMMAND164','command164-ui.js'),('VISUAL165','visual165-ui.js'),('BLOCK166','block166-ui.js'),('ASSET167','asset167-ui.js'),('NAV168','navigation168-ui.js'),('REV169','revision169-ui.js'),('ASSURE170','assurance170-ui.js')]:
    put('/*'+marker+'*/',(p/file).read_text(encoding='utf-8'))
put('/*CENTER149*/',re.sub(r'(?m)^export ', '',(p.parent/'shared/js/components/center-collections.js').read_text(encoding='utf-8')))
import sys
sys.dont_write_bytecode=True
from development.preview156_build import bundle
put('/*PREVIEW156*/',bundle(p.parent))
put('/*THEME149*/',(p/'theme149-ui.js').read_text(encoding='utf-8'))
put('<!--SIGNATURE162_ART-->',(p/'signature162.svg').read_text(encoding='utf-8'))
s=assemble(s,replacements)
replacements.clear()
put('/*RUNE89_IMAGE*/',b64encode((p/'campus-entry99.webp').read_bytes()).decode('ascii'))
for name in ('BOARD99_IMAGE','BAG99_IMAGE'):
    put('/*'+name+'*/',b64encode((p/('campus-board101.webp' if name=='BOARD99_IMAGE' else 'campus-bag99.webp')).read_bytes()).decode('ascii'))
put('/*BOARD101_PORTRAIT*/',b64encode((p/'campus-board101-portrait.webp').read_bytes()).decode('ascii'))
put('/*GRAND114_CREST*/',b64encode((p.parent/'shared/assets/media/logo/csanadi-crest-512.webp').read_bytes()).decode('ascii'))
put('/*GRAND115_ROOM*/',(p/'grand115-room.svg').read_text(encoding='utf-8'))
for name in ('surround','media','archive','time','sports','tech','style'):
    put('/*GRAND116_'+name.upper()+'*/',b64encode((p/('grand116-'+name+'.webp')).read_bytes()).decode('ascii'))
for name in ('room','portrait'):
    put('/*GRAND117_'+name.upper()+'*/',b64encode((p/('grand117-'+name+'.webp')).read_bytes()).decode('ascii'))
for name in ('project','content','media','archive','time','sports','tech','style'):
    put('/*GRAND120_'+name.upper()+'*/',b64encode((p/('grand120-'+name+'.webp')).read_bytes()).decode('ascii'))
for name in ('project','content','media','archive','time','sports','tech','style'):
    put('/*GRAND121_'+name.upper()+'*/',b64encode((p/('grand121-'+name+'.webp')).read_bytes()).decode('ascii'))
for name in ('wall',):
    put('/*REBUILD126_'+name.upper()+'*/',b64encode((p/('rebuild126-'+name+'.webp')).read_bytes()).decode('ascii'))
for key,src in {'ARENA':p.parent/'shared/assets/media/web/desktop-hero/hero-sport-2026.webp','ROOM':p/'grand117-room.webp','FIELD':p.parent/'shared/assets/media/web/desktop-hero/hero-athletics-new.webp','LIBRARY':p.parent/'shared/assets/media/web/desktop-hero/hero-library-new.webp','POOL':p.parent/'shared/assets/media/web/desktop-hero/swimming-1600.webp'}.items():
    put('/*SCENE168_'+key+'*/',b64encode(src.read_bytes()).decode('ascii'))
s=assemble(s,replacements,optional=[key for key in replacements if key.startswith('/*GRAND120_')])
write_if_changed(p/'Weboldalkezelo.html',s)
a=p.parent/'admintools';a.mkdir(exist_ok=True)
write_if_changed(a/'index.html',s)
