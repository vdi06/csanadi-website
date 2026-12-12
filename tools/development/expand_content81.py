from pathlib import Path
from datetime import date,timedelta
import json,sys
from PIL import Image,ImageDraw,ImageFont
r=Path(sys.argv[1]); data=r/'shared/data'; assets=r/'shared/assets'
def load(p): return json.loads((data/p).read_text())
assert len(load('news/public.json')['data'])==80, 'Csak a 80. kiinduló forrásra futtatható.'
def save(p,d): (data/p).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
raw='''Bemelegítés|sport|Fokozatos mozgás|Mozdulatok pontossága|Ráhangolódás értékelése
Levezetés|sport|Intenzitás csökkentése|Légzés megfigyelése|Terhelés utáni reflexió
Egyensúly|sport|Stabil gyakorlótér|Kontrollált testhelyzet|Stabilitás összevetése
Reakcióidő|sport|Egyszerű jelzés|Ismételt mérés|Mérési szóródás
Koordináció|sport|Lassú mozdulatsor|Mozgások összekapcsolása|Ritmus és pontosság
Csapatkommunikáció|sport|Közös jelzések|Helyzetgyakorlat|Félreértések tisztázása
Fair play|sport|Sportszerű döntés|Vitás helyzet elemzése|Döntés indoklása
Taktikai megfigyelés|sport|Játékhelyzet kiválasztása|Helyzetrajz|Alternatív megoldások
Edzésnapló|sport|Cél és gyakorlat|Terhelés megfigyelése|Következő cél
Mozgás és ritmus|sport|Egyenletes ritmus|Egyszerű mozdulatsor|Ritmusváltás
Időbeosztás|tanulas|Heti feladatlista|Határidők és szabadidő|Reális terv ellenőrzése
Jegyzetelés|tanulas|Kulcsfogalmak|Saját példa|Ellenőrző kérdések
Forráskritika|tanulas|Szerző és dátum|Független források|Bizonytalan állítások
Adatvizualizáció|tanulas|Összehasonlítható adatok|Megfelelő diagram|Ábra értelmezése
Táblázatkezelés|tanulas|Oszlopok rendezése|Képletes összesítés|Eredmény ellenőrzése
Algoritmusok|tanulas|Feladat lépésekre bontása|Döntési pontok|Más bemenet kipróbálása
Digitális biztonság|tanulas|Feladó ellenőrzése|Adatérzékenység|Biztonságos válasz
Prezentáció|tanulas|Fő üzenet|Olvasható dia|Időkeretes próba
Szövegértés|tanulas|Teljes szöveg elolvasása|Fő állítás és érvek|Rövid összefoglaló
Önellenőrzés|tanulas|Fogalmak felidézése|Válaszok összevetése|Gyakorlandó részek
Közös cél|kozosseg|Mérhető cél|Szerepek elosztása|Közös értékelés
Visszajelzés|kozosseg|Megfigyelhető erősség|Konkrét fejlesztési ötlet|Másik nézőpontja
Konfliktuskezelés|kozosseg|Tények és érzések|Másik fél meghallgatása|Közös megállapodás
Projekttervezés|kozosseg|Elérendő eredmény|Felelősök és feladatok|Ellenőrzési pontok
Befogadó közösség|kozosseg|Részvételi akadályok|Többféle részvétel|Érintettek visszajelzése
Környezeti tudatosság|kozosseg|Mindennapi szokás|Takarékos megoldás|Változás követése
Önkéntesség|kozosseg|Közösségi igény|Feladat egyeztetése|Segítség értékelése
Médiatudatosság|kozosseg|Tény és vélemény|Cím és tartalom|Pontosabb cím
Iskolai tájékozódás|iskola|Hivatalos információforrás|Frissítés dátuma|Megerősítés kérése
Könyvtári keresés|iskola|Pontos keresőszavak|Találatok rendszerezése|Bibliográfiai adatok
Tanulási környezet|iskola|Zavartalan munkatér|Eszközök rendezése|Koncentráció értékelése
Fenntartható iskola|iskola|Mérhető erőforrás|Megfigyelési adatok|Javítási javaslat
Pályaorientáció|iskola|Érdeklődési területek|Képzési információk|Kérdéslista
Akadálymentes tartalom|iskola|Címsorok vizsgálata|Szöveg olvashatósága|Értelmes képleírás
Digitális rendszerezés|iskola|Következetes fájlnevek|Tematikus mappák|Mentések ellenőrzése
Tanévi célok|iskola|Elérhető cél|Kisebb mérföldkövek|Heti értékelés
Versenyfelkészülés|sport|Felszerelési lista|Indulás előtti teendők|Edzői egyeztetés
Sport és tanulás|tanulas|Heti naptár|Pihenés és utazás|Túlterhelt napok
Közösségi eseményterv|kozosseg|Célcsoport és cél|Szükséges eszközök|Visszajelzés módja
Dokumentumellenőrzés|iskola|Cím és verzió|Hivatalos vagy segédlet|Ellenőrzési forrás'''
topics=[line.split('|') for line in raw.splitlines()]
n=load('news/public.json');c=load('calendar/school-year.json');m=load('media/catalog.json');d=load('documents/catalog.json')
assert [len(n['data']),len(c['data']['events']),len(m['data']['items']),len(d['data']['items'])]==[80,88,90,40]
from collections import Counter
print('existing tags',Counter(t for x in n['data'] for t in x['tags']))
for i in range(80):
 t,k,a,b,e=topics[i%40]; form='Gyakorlati ötlet' if i<40 else 'Reflexiós kérdések';tag={'sport':'sports','tanulas':'studies','kozosseg':'community','iskola':'announcement'}[k]
 n['data'].append(dict(id=f'81-minta-hir-{i+1:03}',title=f'MINTA – {form}: {t}',date=str(date(2026,12,12)-timedelta(days=i%40)),tags=[tag,'demo'],summary=f'BEMUTATÓADAT – {t}: {a.lower()}, {b.lower()} és {e.lower()}.',details=[f'{a}: készíts konkrét feladattervet.',f'{b}: rögzíts két megfigyelést.',f'{e}: indokold a következő lépést.' if i<40 else f'{e}: milyen bizonyíték igazolja a fejlődést?','Szerkesztői gyakorlóanyag; nem hivatalos hír vagy igazolt intézményi esemény.'],verification='demo',featured=False))
c['data']['categories']['demo']='Minta – nem hivatalos program'
for i in range(88):
 t,k,a,b,e=topics[i%40];phase=['Műhelyterv','Gyakorló alkalom','Reflexiós próba'][i//40]
 c['data']['events'].append(dict(id=f'81-minta-esemeny-{i+1:03}',date=str(date(2027,1,4)+timedelta(days=i*2)),title=f'MINTA – {phase}: {t}',summary='Kizárólag naptárbemutató, nem meghirdetett iskolai esemény vagy időpont.',details=[a,b,e,'A dátum fiktív tesztadat; nem jelent részvételi kötelezettséget.'],category='demo',status='tentative',verification='demo'))
fonts='/usr/share/fonts/truetype/dejavu/'
def f(size,b=False):return ImageFont.truetype(fonts+('DejaVuSans-Bold.ttf' if b else 'DejaVuSans.ttf'),size)
for i in range(90):
 t,k,a,b,e=topics[i%40];phase=['Lépések','Ellenőrzés','Tervezés'][i//40]; ident=f'ill81-{i+1:03}';title=f'{t} – {phase}';color={'sport':'#d7b16a','tanulas':'#86c7d8','kozosseg':'#a6d2a4','iskola':'#e0b0a7'}[k]
 im=Image.new('RGB',(1280,736),'#12263b');dr=ImageDraw.Draw(im);dr.rounded_rectangle((40,40,1240,696),36,fill='#1d374d',outline=color,width=3);dr.rectangle((72,75,92,155),fill=color);dr.text((112,74),'CSANÁDI / SZEMLÉLTETŐ GRAFIKA',font=f(23,1),fill=color);dr.text((112,112),title,font=f(39,1),fill='white');dr.line((80,180,1200,180),fill=color,width=2)
 texts=[a,b,e]; prefix=[['1. lépés','2. lépés','3. lépés'],['Ellenőrizd','Figyeld meg','Értékeld'],['Cél','Módszer','Értékelés']][i//40]
 for j,txt in enumerate(texts):
  y=220+j*142;dr.rounded_rectangle((86,y,1194,y+115),22,fill='#29475b');dr.ellipse((111,y+25,175,y+89),outline=color,width=4);dr.text((143,y+57),str(j+1),font=f(29,1),fill=color,anchor='mm');dr.text((205,y+15),prefix[j],font=f(22,1),fill=color);dr.text((205,y+52),txt,font=f(36),fill='white')
 dr.text((88,655),'Saját készítésű oktatási illusztráció • Nem intézményi fénykép',font=f(21),fill='#d3e2ed');dr.text((1186,655),f'{i+1:02}',font=f(21,1),fill=color,anchor='ra')
 path=f'./shared/assets/media/web/imported/{ident}.webp'; im.save(r/path,'WEBP',quality=84,method=2)
 for w in [400,800,1280]:im.resize((w,round(736*w/1280)),Image.Resampling.LANCZOS).save(assets/f'media/gallery/{w}/{ident}.webp','WEBP',quality=82,method=2)
 m['data']['items'].append(dict(id=ident,category=k,title=title,src=path,alt=f'{title}: '+', '.join(texts)+'.',caption='Eredeti, programozott oktatási grafika, nem intézményi fénykép.',href='#/oldal/sports-disciplines' if k=='sport' else '#/oldal/school-values',album=dict(sport='nincs',schoolYear='nincs',event='nincs'),provenance='illustration',publication='published',sourceNote='A 81. munkapéldányhoz készült eredeti szöveg és geometriai grafika; külső kép nélkül. Reprodukálható: expand_content81.py.',license='Saját készítésű grafika; az átadott anyag felhasználható a weboldalon. Betűkészlet: DejaVu.',rightsConfirmed=True,verifiedAt='2026-12-12'))
for i,(t,k,a,b,e) in enumerate(topics,1):
 ident=f'guide81-{i:02}';file=f'./shared/assets/documents/{ident}.txt';title=f'{t} – gyakorló segédlet';text=f'{title}\nSaját készítésű oktatási segédlet – nem hivatalos intézményi dokumentum.\n\n1. {a}\nÍrd le a kiinduló helyzetet és a választott megoldást.\n2. {b}\nRögzíts legalább két konkrét megfigyelést.\n3. {e}\nFogalmazz meg egy következő lépést és ellenőrzési szempontot.\n\nReflexió: mi sikerült, mi változott, milyen bizonyíték alapján értékeled az eredményt?\n'
 (r/file).write_text(text,encoding='utf-8');d['data']['items'].append(dict(id=ident,title=title,category='study-guides',kind='txt',status='available',date='2026-12-12',summary=f'Saját készítésű, nem hivatalos segédlet. {a}; {b}; {e}.',tags=[t,'segédlet','gyakorlás'],file=file))
for p,x in [('news/public.json',n),('calendar/school-year.json',c),('media/catalog.json',m),('documents/catalog.json',d)]:save(p,x)
print('New counts:',len(n['data']),len(c['data']['events']),len(m['data']['items']),len(d['data']['items']))
