# Csanádi Árpád Sportiskola, Általános Iskola és Gimnázium

**Weboldal 5.9.143 · 178. munkapéldány · Campus Grand Studio – Műhely 0.9.140**

Statikus FTP-tárhelyre tervezett, JSON-adatvezérelt, reszponzív intézményi SPA és önálló grafikus szerkesztői munkakörnyezet. A csomag fejlesztői állapotú, nem RC1 és nem engedélyezett éles kiadás.

A 174. fejlesztés: közös naptárkártya-életciklus, inaktív naptárvezérlők védelme, revíziólista-javítás és a képi kapu erőforrásának felszabadítása. A 36 képi választópont és a hatos sorrend változatlan. A részletes, tényleges vizsgálatok az ATADAS.txt fájlban szerepelnek.

A 175. fejlesztés: közös felvételi állapotmodell és szűrés, rejtett vezérlők védelme és az Asset Studio aszinkron kiválasztásának javítása. A 36 képi választópont és a hatos sorrend változatlan. A tényleges vizsgálatok az ATADAS.txt fájlban szerepelnek.

A 176. fejlesztés: közös órarendi állapotmodell és revízióvezérlő-védelem. A 36 képi választópont és a hatos sorrend változatlan. A tényleges vizsgálatok az ATADAS.txt fájlban szerepelnek.

A 177. fejlesztés: közös információs központ komponensek és navigációs eseményvédelem.

A 178. fejlesztés: közös tematikus központsablon, naponta frissülő eseményindex és diagnosztikai vezérlők eseményvédelme.

## Tartalom és funkciók

| Tartalom | Rekordok |
| --- | ---: |
| Aloldal | 63 |
| Hír | 160 |
| Esemény | 176 |
| Média | 180 |
| Dokumentum | 80 |

A katalógusok között bemutatóadatok találhatók; azok nem igazolt intézményi hírek vagy események. A hivatalos dokumentumokat és a médiajogokat élesítés előtt ellenőrizni kell.

- Nyilvános weboldal: adaptív navigáció, gyűrűmenü, keresés, hírek, naptár, média- és dokumentumközpont, világos és sötét téma.
- Csanádi Stúdió: 29 modul, ZIP/mappaimport, új fájlbehúzó felület, parancsközpont, grafikus szerkesztők, sablonpéldányok, képműhely, audit, helyi kiadási jelöltek.
- Bootstrap: két rögzített verziójú 6.0.0-alpha.2 CDN; ellenőrzött helyi 5.3.6 tartalék, korlátozott kompatibilitással. Azonos 6-os helyi fájl még nem áll rendelkezésre.

A 90. kör új funkciói: tartalmi élesítési teendők (370 ellenőrizendő rekord), kötegelt forrásintegritás és TXT-dokumentumon belüli keresés. A kapcsolati, jogi és intézményi ellenőrzés nem egyenértékű a kiadási engedéllyel.

A 91. kör intézményi Campus Studio arculata: modern belépőillusztráció, hárompaneles mezőszerkesztő és élő oldalterv-előnézet. A nyilvános weboldal 90. körben javított forrása változatlan.

A 92. körben a hárompaneles szerkesztő 30 mezős, ellenőrzött változtatási tálcával és közös helyi mentéssel bővült. A nyilvános TXT-dokumentumkereső találatai közvetlenül a kiemelt szövegsorra vezetnek.

A 93. körben az oldaltervek vizuális kártyavásznat kaptak, a többmezős változtatási tálca külön privát JSON-fájlba menthető, a nyilvános TXT-találatok között rögzített navigációval lehet lépkedni.

A 94. körben egységes 5.9.59-es weboldalkiadás, Campus Studio Pro felső modulcsoportok és fókuszált résznézetek, vizuális kártyamásolás és billentyűzetes találatnavigáció készült. A 63 aloldal kilenc tartalmi profilba sorolt, az asztali kezdőlap és keret vizuális arculata változatlan. A mobil és tablet külön aloldali szabályokat kapott. A 95. munkapéldány weboldalverziója 5.9.60, majd kiadásonként egy patch-számmal nő. A teljes natív grafikus átvétel nyitott.

A 95. körben kompakt felső modulválasztó, aktív munkanézet, legutóbbi modulok és a hosszabb aloldalak szakaszmutatója készült. A 96. körben hat vizuális szövegkártya-minta, hat rögzíthető munkanézet és kereshető szakaszmutató készült. A 97. körben grafikus médiakönyvtár, választható helyi modulrögzítés és kereshető látogatói albumok készültek. A 98. kör: grafikus dokumentumkönyvtár, ellenőrzött TXT-előnézet, visszavonható irat-metaadatok és látogatói PDF/TXT-szűrő. A 99. kör: sportiskolai értékjelképes belépő, a könyvből két irányba induló, lent találkozó rombusz animáció, nyitott táskás ZIP-import és animált átmenet, teljes képernyős bronzkeretes munkatábla alsó modulválasztóval, egymás melletti szerkesztőpanelek helyett elkülönített feladatnézetek, grafikus albumkezelő és kötegelt képaláírás-szerkesztés; látogatói galéria aktív képszűrői. A 100. kör verziója 5.9.65; a következő 5.9.66.

## Mappaszerkezet

```text
weboldal/
  README.md
  index.html
  offline.html
  sw.js
  desktop/
  mobile/
  json/
  shared/
  tools/                  # privát fejlesztői/szerkesztői eszközök
    Weboldalkezelo.html   # önálló, közvetlenül megnyitható alkalmazás
  admintools/             # egybeépített online Stúdió, alapból tiltott
    index.html
    .htaccess
dokumentacio/
  Teljes_kezikonyv.docx
  Teljes_kezikonyv.pdf
```

## Használat és telepítés

A Stúdió közvetlenül a `weboldal/tools/Weboldalkezelo.html` fájl megnyitásával használható; nincs szükség helyi kiszolgálóra. A sportiskolai domborművekkel kialakított képi vizuális zár nem hitelesítés; a sikeres aktiválás után csak ZIP-import látható, és a 29 modul kizárólag sikeres beolvasás után nyílik meg. A későbbi mappaimport helyben továbbra is használható. A ZIP- és mappaimport helyben történik, az alkalmazás nem ír automatikusan az FTP-tárhelyre.

A nyilvános honlap kizárólag ellenőrzött, engedélyezett webroot-exportból telepíthető. A teljes projektet ne másold ki egy az egyben a nyilvános webrootba. A tools/ és a privát naplók, mentések nem szolgálhatók ki nyilvánosan; az admintools/ csak külön igazolt könyvtárszintű védelemmel érhető el. Jelenleg a mintatartalmak miatt az éles kiadás blokkolt.

Az online szerkesztő címe `https://SAJAT-DOMAIN/admintools`. A teljes HTML a weboldal mappáján belül található; Apache 2.4 alatt az alapértelmezett .htaccess minden hozzáférést tilt. A kézikönyv 4/BF fejezete szerint a tárhely kezelőpaneljén HTTPS és valódi könyvtárszintű jelszóvédelem szükséges. A tools/ mappát tilos nyilvánosan kiszolgálni; a védelmet az éles fájlok feltöltése előtt ártalmatlan tesztfájllal ellenőrizd. GitHub Pages vagy más, valódi hozzáférés-védelmet nem biztosító statikus tárhely esetén az admintools/ nem telepíthető. A faragott belépőkapu nem hitelesítés.

## GitHub

A README-t a GitHub a repository gyökérmappájából (a weboldal/ legyen a repository gyökere) automatikusan megjeleníti. A teljes fejlesztői projektet célszerű privát repositoryban tartani. Nyilvános repositoryba csak külön ellenőrzött, közzétételre jogosult anyagok kerülhetnek; ne tölts fel jelszavakat, személyes adatokat, privát szerkesztői csomagokat vagy bizonytalan jogállású tartalmakat.

## Átadás és tesztelés

Az aktuális állapot és az összes nyitott 48/D követelmény a `tools/ATADAS.txt` fájlban és a teljes kézikönyvben szerepel. A futtatható regressziós programok, korábbi naplók és a célzott bizonyítékok külön regressziós ZIP-ben találhatók. A fejlesztői tesztek sikere nem azonos a teljes natív böngészős, biztonsági, WCAG 2.2 AA és éles tárhely-átvétellel.

A Bootstrap helyi fájljaihoz mellékelt MIT-licenc a `shared/vendor/bootstrap-5.3.6/LICENSE.txt` fájlban található; ez nem állapít meg licencet a teljes projektre.


### 100. munkapéldány
Képhez igazított, lekerekített munkatábla, tágas nézet, tíz szerkeszthető kártyaminta és a nyilvános hírközpont aktív szűrői, kiemelt vezető kártyája. Fejlesztői kiadás, nem RC1.


### 101. munkapéldány
Campus Atelier: új háromjelenetes arculat, képhez igazított lekerekített munkatábla, lapozható munkanézetek, aloldali tipográfia és adaptív tartalmi arculat. Fejlesztői kiadás, nem RC1.

### 102. munkapéldány
Önálló tabletpanoráma és fejléc, saját tablet aloldali elrendezés, a meglévő menü megtartásával. Telefonon a nyitó képtörténet a fejléc alatti hasznos területet tölti ki, öt állapotban a saját rövid görgetési szakaszán belül, átugorható. A Műhelyben a görgethető részletes munkanézet helyett feladatonkénti lapozás, a kijelölt listák, előnézetek, parancskereső és a beállítások külön lapjai. A teljes görgetésmentes és natív átvétel még nem igazolt. Nem RC1; éles telepítés nem történt.


### 103. munkapéldány – Adaptive Campus
Mért munkalapok, billentyűs lapozás, követelményszöveg-olvasó, tablet szerkesztett címsáv és kártyarács, mobil képtörténet felső jelzője, módosítás előtti megerősítés. 63 oldal négy méretben izolált DOM-próbán. A görgetésmentes és egyedi 29-modulos átvétel nyitott; rendkívüli túlméret esetén a hozzáférés érdekében figyelmeztetés és átmeneti görgetés engedélyezett. Natív HTTP, SW, teljes CRUD és RC1 nyitott.

### 105. munkapéldány – kompakt munkanézetek

A Műhely a meglévő nézetparancsokat kompakt választóban kínálja, külön munkalapozással. Tabletprofilok, mobil képtörténet finomítása, három katalógusszűrő visszaállítása. Fejlesztői kiadás, nem RC1; teljes átvétel nyitott. A 103. történeti bejegyzése megmarad.


105: belső nézetváltás előtti lapállapot-tisztítás; felfedezőpanel automatikus betöltése; tablet három tartalmi elrendezése; mobil képléptető; média- és dokumentumrendezés. Fejlesztői állapot, teljes átvétel nyitott.

## 106. munkapéldány
Mért parancsválasztó, tablet szerkesztett aszimmetrikus rács és tantestületi profil, eredeti címer tartalék, képléptetési akadálymentes állapotjelzés és meglévő albumok közötti helyi képtagság-tranzakció. A borítók áthelyezése tiltott; az eredeti képállományok változatlanok. Nem RC1; teljes átvétel nyitott.

## 107. munkapéldány – albuméletciklus

Új album, borítócsere, törlés célalbumba, visszavonható helyi képtagság-tranzakciók. Teljes és változás-ZIP exportban ellenőrzött WebP és egyszerű album-megosztási oldal. Betöltött könyvtárak kompakt lapozása, tablet szövegtördelés, telefon fókuszjelzés, offline revízió egységesítése. Nem RC1; teljes bináris CRUD és átvétel nyitott.

## 109. munkapéldány – 5.9.74 / 0.9.71
Helyi JPEG megosztási képek; ellenőrzés második ZIP nélkül; előformázott szöveglapozás és PDF-előkészítés. A teljes átvétel nyitott, publishable=false.

## 110. munkapéldány / 5.9.75 / Műhely 0.9.72
Ellenőrzött helyi ZIP-visszaállítás: saját állapotjelzés és megszakítás. Az export forrásazonosítója a kötelező teljes integritásvizsgálat adataiból készül. A statikus megosztási oldalak JPEG MIME-metaadata és az albumgenerátor Twitter-metaadata egységesült. A tabletes kártyák és a mobilos képtörténet gombjai finomított tördelést kaptak. A külön regresszió és átadó tartalmazza a futtatott teszteket és a nyitott feladatokat. Nem RC1; nincs éles kiadás.

## 112. munkapéldány
Megszakítható ZIP-beolvasás; a kiválasztott fájl megőrzése az ellenőrzés végéig; ellenőrzött ZIP-adatpozíciók; egyszeri bináris beolvasás; helyi szövegpont másolása. A teljes átvétel nyitott, publishable=false.


113. munkapéldány: privát bájttároló a helyi ZIP-ekhez, szakaszos ellenőrzési állapot, helyi szövegpont másik szakaszba helyezése és tabletes tartalomrész-választó. Teljes átvétel nyitott, nem RC1.

A 127. kiadás a nyolc állomás munkapultját szerkezetileg átrendezi, funkció szerint csoportosítja a tényleges munkalapokat, és javítja a dokumentumtár kapcsolódó iratait, valamint a listák továbblapozásának fókuszkezelését.


## 140. munkapéldány – fejlesztési összefoglaló

Közös kiadási lenyomat-adatbázis, zárt kompatibilitási szabály, paraméterezett kártya/alcsoport/pont mezővédelem, indexelt ZIP-mappaellenőrzés és a személyes műszerfal szűrésének optimalizálása. A részletes átadás az ATADAS.txt fájlban, a futtatott tesztek a külön auditcsomagban találhatók. Nem RC1; nem élesíthető.


## 141. munkapéldány – technológiai korszerűsítés

Tömör bináris kiadási jegyzék, paraméterezett párhuzamos WebCrypto-lenyomatképzés, BroadcastChannel alapú titkosított előzmény-ütközési jelzés, közös biztonságos JSON-feldolgozás és nyilvános kereső/képoptimalizálás. A modern böngészőfunkciók hiánya esetén kompatibilis tartalékág működik. A teljes átvétel nyitott; nem RC1 és nem élesíthető. A tesztbizonyítékok külön archívumban.


A 142. kör: különbségalapú kiadási lenyomatjegyzék, újrahasználható korlátozott párhuzamos feldolgozás, választható natív ZIP-tömörítés és megszakítható nyilvános élő adatfrissítés. A formális átvétel nyitott.

A 152. munkapéldány: hivatkozásvédett további helyi albumkép-fájlcsere stabil azonosítóval; közös rekurzív vizuális faszerkesztő; adaptív galériafókusz. Az eredeti 48 átvételi kritérium és a korábbi funkciók megmaradnak. Formális átvétel 0/48, nem publikálható.

A 153. munkapéldány: közös helyi bináris fájlcsere, stabil illusztráció- és borítóazonosítók, exporttal közös teljes helyi oldalterv-előnézet, galériafókusz újrahasznosított találati listával. Formális átvétel 0/48. Nem RC1, nem élesíthető.

A 154. munkapéldány: 360 galériabejegyzés, 352 oldalkártya (mind a 63 oldalon pontos duplázás), 180 eredeti oktatási grafika, stabil helyi PDF-útvonalak. Az új kártyák szerkesztői segédletek, nem hivatalos intézményi előírások. Formális átvétel 0/48, nem RC1, nem élesíthető.

A 155. munkapéldány megőrzi a 360 galériarekordot és 352 kártyát. Nézeti médiaindex, stabil meglévő PDF-tervútvonalak, közös elvetési ellenőrzés és a nyers vizuális faszerkesztés javítása. Formális átvétel 0/48.

## 164. munkapéldány – Campus Grand Command Center

A jóváhagyott 4/D alapján az új hibrid Műhely kezdőképernyője hat tényleges állapotmutatóval, hat meglévő modulhoz vezető gyorsművelettel, módosításlistával és revízióhoz kötött auditállapottal működik. A korábbi kezelőfelület és adatmotorok megmaradtak. A nyilvános keresési kiemelés egybejegyzéses munkamemória-gyorsítótárat használ. Formális átvétel 0/48; éles telepítés nem engedélyezett. Részletes ellenőrzési eredmények: a csomag ATADAS.txt fájlja.


## 172. munkapéldány – Campus Grand Visual Studio

Az 5/D döntés alapján az új hibrid Műhely oldalfa, valódi renderelőt használó vászon és mezőtulajdonság-panel munkaterületeket kapott. Széles nézetben három oszlop, keskeny képernyőn három átkapcsolható panel működik. A menücsoportok szerkeszthető forrásokhoz vezetnek; a központi vászon gombbal indítja a meglévő sandboxolt renderelőt, addig a kiválasztott mező szövegváltozata látható. A meglévő tartalomvalidátor, piszkozat, visszavonás és kiadási korlát változatlan. A nyilvános kereső az összes kategória eredményét újrahasználja és stabil kategóriaazonosítóval őrzi meg a fókuszt. A célzott tesztek nem jelentenek formális átvételt (0/48). A sandboxolt beágyazás teljes ellenőrzése nyitott. Részletek: ATADAS.txt.

## 171 – közös dinamikus oldalsablon

Az asztali és mobil aloldalak a `shared/js/components/page-points.js` közös `renderPageTemplate` függvényét használják. A platformfüggő kártyák és a tablet elrendezés megmaradtak. A `routeModuleKeys` és `prepareRoute` útvonal szerint, dinamikus importtal tölti be a speciális oldalmegjelenítőket, a navigáció a betöltés befejezése előtt nem szereli fel őket. A közös navigációs és keresési adatok, CSS és offline előkészítés még nem teljesen útvonalanként szétválasztottak. A helyi közös előzmény kijelölt állapota egyszer használható, revízióhoz kötött visszaállítási tervvel visszaállítható. Formális átvétel: 0/48, éles kiadás zárva.
