import {validatePalette,applyRootAppearance} from "./appearance.js?v=5.1";
import {refreshIntervals,stageRefresh} from "./data/live-refresh30.js?v=5.1";
import {resolveRoute,sportDetailRoute} from "./data/app-route.js?v=5.1";
import {mountNotFound} from "./components/not-found.js?v=5.1";
import {attachStructure,resolveHub} from "./data/hub-router.js?v=5.1";
import {mountHubNavigation} from "./components/hub-navigation.js?v=5.1";
import {mountCenteredCollections} from "./components/center-collections.js?v=5.1";
import {mountChoiceControls} from "./components/choice-controls.js?v=5.1";
import {mountWayfinding} from "./components/wayfinding.js?v=5.1";
import {fetchJSON} from "./data/json-transport.js?v=5.1";
import {mountViewportAdaptation} from "./components/viewport-adaptation.js?v=5.1";
import {mountPageLibrary} from "./components/page-library.js?v=5.1";
import {hydrateStartupDomains,ensureDocuments} from "./data/domain-loader.js?v=5.1";
import {ensurePage} from "./data/page-loader.js?v=5.1";
import {installHealth,recordConfig} from "./layout-health.js?v=5.1";
installHealth();
import { trackLiveState, resetSwitchState, switchBlocked, captureState, restoreState, noteDeferred } from "./layout-state.js?v=5.1";
import { configureLegacyMedia } from "./layout-controller.js?v=5.1";
import { configureResponsiveMedia } from "./responsive-media.js?v=5.1";
import { initLayout, layoutNow } from "./layout-controller.js?v=5.1";
import { mountLayoutPanel } from "./layout-panel.js?v=5.1";
import { loadActivity } from "./page-activities.js?v=5.1";
/** Egyetlen HTML, közvetlen kezdőlap és valódi menüvégpont-útvonalak. */
import { validateMenu, getMenuPage } from "./menu-data.js?v=5.1";
import { featuredSportSuccesses, archivedSportSuccesses } from "./successes-data.js?v=5.1";
import { eventById } from "./calendar-data.js?v=5.1";
import { mountOffline } from "./offline.js?v=5.1";
import {ASSET_REVISION, validateContentRelease, normalizeReleaseUrl} from "./data/release-check.js?v=5.1";
// A régi verzióparamétert már induláskor egységesítjük, offline állapotban is.
if (window.location?.href && window.history?.replaceState) {
  const current = new URL(window.location.href);
  const normalized = normalizeReleaseUrl(current.href);
  if (current.href !== normalized.href) {
    try { window.history.replaceState(window.history.state, "", normalized); } catch { /* A megjelenítés nem függhet a history írási jogától. */ }
  }
}
const root = document.getElementById("app");
const wantedRenderer = () => layoutNow().family;
const settingsUrl = new URL("../data/site.json", import.meta.url); // Legacy relative base for activity files
const canonicalSettingsUrl = new URL("../../json/config.json", import.meta.url);
let config;
let fullConfigPromise=null;
import {gateRoutePolicy} from "./state/gate-policy.js?v=5.1";
import {physicalDeviceFamily,updatePreference} from "./layout-controller.js?v=5.1";
let visualGateActive=false,gateConfirmed=false,pendingGateTarget=null;
const gateHash=()=>!location.hash||location.hash==="#/"||location.hash==="#/kapu";
let destroyCurrent = () => {};
let serial = 0;
let activePlatform = null;
let activeModule = null;
let hasRendered = false;
let lastRenderedRoute = null;
let routeAnimation=null;
let lastMountedHash = null;
let initialized = false;
let checkingConfig = false;
let retryTimer = 0;
let failedAttempts = 0;
let offlineView = null;
let platformRetryTimer = 0;
let platformRetryFailures = 0;
let switchTimer=0;
trackLiveState(root);
mountChoiceControls(document.body);
mountCenteredCollections(document.body);
function requestStructural(){clearTimeout(switchTimer);switchTimer=setTimeout(()=>{if(!initialized||gateHash()||lastMountedHash!==location.hash||wantedRenderer()===activePlatform)return;const why=switchBlocked(root,route());if(why){noteDeferred(why);return;}void render(true).catch(console.error);},180);}
root.addEventListener("close",requestStructural,true);
root.addEventListener("click",()=>{if(wantedRenderer()!==activePlatform)requestStructural();},true);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&wantedRenderer()!==activePlatform)requestStructural();});

// A reszponzív stílus átmeneti fájl-/hálózati hibáját is újrapróbáljuk.
// Enélkül a 767/768 px-es váltás után a régi mobil/asztali nézet maradhat a képernyőn.
function retryPlatformLater() {
  if (platformRetryTimer || !initialized) return;
  const delay = Math.min(30000, 1500 * 2 ** Math.min(platformRetryFailures - 1, 4));
  platformRetryTimer = setTimeout(() => {
    platformRetryTimer = 0;
    if (!initialized || !config || !activeModule) return;
    const wanted = wantedRenderer();
    if (wanted === activePlatform) { platformRetryFailures = 0; return; }
    const same=lastMountedHash===location.hash;
    if(same&&switchBlocked(root,route()))return;
    void render(same).catch((error) => {
      console.warn("[Csanádi] A reszponzív nézet átmenetileg nem tölthető be.", error);
    });
  }, delay);
}


function route() { return resolveRoute(config,location.hash); }

function mountView(platform, module, selectedRoute, snapshot=null) {
  if(!snapshot)resetSwitchState();
  const routeChanged = hasRendered && selectedRoute !== lastRenderedRoute;
  routeAnimation?.cancel();routeAnimation=null;
  const destroyPrevious=destroyCurrent;
  destroyCurrent=()=>{};
  destroyPrevious();
  document.documentElement.dataset.platform = platform === "tablet" ? "mobile" : platform;
  document.documentElement.dataset.renderer = platform;
  document.documentElement.dataset.route = selectedRoute.startsWith("page:") ? "page" : selectedRoute;
  const menuPage = selectedRoute.startsWith("page:") ? getMenuPage(config, selectedRoute.slice(5)) : null;
  document.title = selectedRoute==="not-found" ? `Az oldal nem található – ${config.site.fullName}` : menuPage ? `${menuPage.title} – ${config.site.fullName}` : config.site.fullName;
  if(selectedRoute==='gate'){if(!visualGateActive){visualGateActive=true;gateConfirmed=false;pendingGateTarget=null;}}
  else {visualGateActive=false;gateConfirmed=false;pendingGateTarget=null;}
  const enterGate=()=>{gateConfirmed=true;const target=pendingGateTarget||config.routes.home;pendingGateTarget=null;location.hash=target;};
  // Minden sikeresen felépített részhez azonnal regisztráljuk a lezárást,
  // hogy egy későbbi komponens hibája ne hagyjon hátra aktív figyelőket.
  const cleanups=[];
  const register=fn=>{if(typeof fn==='function')cleanups.push(fn);};
  destroyCurrent=()=>{let firstError;for(const fn of cleanups.splice(0).reverse()){
    try{fn();}catch(error){firstError??=error;}
  }if(firstError)throw firstError;};
  register(module.mount(root, config, selectedRoute, enterGate));
  register(mountHubNavigation(root,config,selectedRoute));
  if(selectedRoute==="not-found")mountNotFound(root,config);
  register(mountLayoutPanel(root,config));
  register(mountViewportAdaptation(root,config));
  register(mountPageLibrary(root,config,selectedRoute));
  register(mountWayfinding(root,config,selectedRoute));
  if (routeChanged) window.scrollTo?.({ top:0, behavior:"instant" });
  if(routeChanged&&lastRenderedRoute!=='gate'&&selectedRoute!=='gate'&&layoutNow().motion!=='reduced'){
    const main=root.querySelector('main');if(main?.animate){const duration=platform==='desktop'?360:platform==='tablet'?300:220;routeAnimation=main.animate([{opacity:.55,transform:'perspective(1000px) rotateY(-2.5deg) translateX(8px)'},{opacity:1,transform:'none'}],{duration,easing:'cubic-bezier(.15,.7,.25,1)',fill:'none'});}
  }
  if (hasRendered) {
    const searchDetailOpen = (selectedRoute.startsWith("page:news-") &&
      /^#\/oldal\/(news-latest|news-announcements|news-archive)\/hir\/[a-z0-9-]+$/.test(location.hash)) || (selectedRoute === "page:news-calendar" &&
      /^#\/oldal\/news-calendar\/esemeny\/[a-z0-9-]+$/.test(location.hash)) || (selectedRoute === "home" &&
      /^#\/kezdolap\/(sportsiker|tajekoztatas|esemeny)\/[a-z0-9-]+$/.test(location.hash)) ||
      (selectedRoute === "page:sports-results" &&
        /^#\/(?:oldal\/sports-results|kezdolap)\/sportsiker\/[a-z0-9-]+$/.test(location.hash));
    const focusTarget = selectedRoute==="not-found" ? root.querySelector(".route-not-found h1") : searchDetailOpen ? null : menuPage
      ? root.querySelector(`.${platform === "tablet" ? "mobile" : platform}-page-title`)
      : selectedRoute === "home" ? root.querySelector(".home-brand")
      : root.querySelector(".gate-door-button");
    if (focusTarget) {
      focusTarget.focus({ preventScroll:true });
    }
  }
  hasRendered = true;
  lastRenderedRoute = selectedRoute;
  lastMountedHash = location.hash;
  if(snapshot)restoreState(root,snapshot);
}

// Independently scheduled, validated same-release text/navigation refresh. Never
// tear down an active dialog, a pending navigation or an opaque interaction.
let refreshBusy=false,refreshNext={page:0,structure:0};
async function tickContentRefresh(){
 if(!initialized||config?.gateOnly||gateHash()||document.visibilityState==='hidden'||refreshBusy||inFlightRender||!activeModule||lastMountedHash!==location.hash)return;
 const intervals=refreshIntervals(config),now=Date.now();
 const kind=['structure','page'].filter(k=>now>=refreshNext[k]).sort((a,b)=>refreshNext[a]-refreshNext[b])[0];if(!kind)return;
 const current=config,hash=location.hash,selected=route(),platform=activePlatform,epoch=serial;
 if(switchBlocked(root,selected))return;
 refreshBusy=true;refreshNext[kind]=now+intervals[kind];
 try{
  const candidate=await stageRefresh(current,selected,kind);if(!candidate)return;
  if(!initialized||config!==current||hash!==location.hash||serial!==epoch||activePlatform!==platform||inFlightRender||document.visibilityState==='hidden'||switchBlocked(root,selected))return;
  const snapshot=captureState(root);if(!candidate.apply())return;
  try{mountView(platform,activeModule,route(),snapshot);}
  catch(error){
    try{if(!candidate.rollback())throw Error('A frissítés alapállapota időközben megváltozott.');mountView(platform,activeModule,selected,snapshot);}
    catch(rollbackError){console.warn('[Csanádi] A korábbi nézet visszaállítása nem sikerült.',rollbackError);enterRecovery(rollbackError);}
    throw error;
  }
 }catch(error){console.warn('[Csanádi] A tartalmi frissítés nem alkalmazható; az előző érvényes adat megmarad.',error);}
 finally{refreshBusy=false;}
}
setInterval(()=>{void tickContentRefresh();},5000);
let inFlightRender=null;
function render(structural=false){const key=JSON.stringify([location.hash,wantedRenderer(),structural]);if(inFlightRender?.key===key)return inFlightRender.promise;const promise=renderActual(structural).finally(()=>{if(inFlightRender?.promise===promise)inFlightRender=null;});inFlightRender={key,promise};return promise;}
// A már lerombolt nézet hibájánál nem maradhat üres oldal. A régi,
// még működő nézetet puszta alternatív CSS/JS-betöltési hiba miatt nem dobjuk el.
function mountOrRecover(platform,module,selectedRoute,snapshot=null){
  try { mountView(platform,module,selectedRoute,snapshot); }
  catch(error){
    if(!initialized)throw error;
    console.warn('[Csanádi] A nézet felépítése nem sikerült.',error);
    enterRecovery(error);
  }
}
function enterRecovery(error){
  initialized=false;
  ++serial;
  failedAttempts++;
  clearTimeout(platformRetryTimer);platformRetryTimer=0;platformRetryFailures=0;
  clearTimeout(switchTimer);switchTimer=0;
  window.removeEventListener('hashchange',onHashChange);
  showOffline(error);scheduleRetry();
}

async function renderActual(structural=false) {
  if (!config) return;
  const version = ++serial;
  const platform = wantedRenderer();
  const initialHash = location.hash;
  const superseded = () => version !== serial || initialHash !== location.hash || platform !== wantedRenderer();
  if(config.gateOnly&&!gateHash()){
    try{await ensureFullConfig();}catch(error){if(superseded())return;if(!initialized)throw error;console.warn('[Csanádi] Tartalmi konfiguráció nem elérhető.',error);enterRecovery(error);return;}
    if(superseded())return;
  }
  // A korábban kiemelt, de már archivált eredmény megosztott linkje
  // az aktuális céloldalra mutasson, új előzménybejegyzés nélkül.
  const sport=sportDetailRoute(config,location.hash);
  if(sport&&sport.hash!==location.hash){
    const url=new URL(location.href);url.hash=sport.hash;
    try{history.replaceState(history.state,"",url);}catch{/* A részlet megnyitása a régi hash-sel is működik. */}
  }
  const selectedRoute = route();
  const requestedHash = location.hash;
  const isStale = () => version !== serial || requestedHash !== location.hash || platform !== (wantedRenderer());
  // A teljes, validált kiadási állomány már tartalmazza az oldalt.
  // Csak a különálló interaktív modult kell lekérni.
  if(selectedRoute.startsWith("page:")){
    const id=selectedRoute.slice(5);
    try{await Promise.all([ensurePage(config,id),loadActivity(config,id,settingsUrl),...(id==="information-documents"?[ensureDocuments(config)]:[])]);}catch(error){if(isStale())return;if(!initialized)throw error;console.warn("[Csanádi] Oldaladat nem elérhető.",error);enterRecovery(error);return;}
  }
  if (isStale()) return;
  if(structural && switchBlocked(root,selectedRoute)){noteDeferred(switchBlocked(root,selectedRoute));return;}
  if (activePlatform === platform && activeModule) {
    if(structural)return;
    mountOrRecover(platform, activeModule, selectedRoute);
    return;
  }
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = `./${platform === "tablet" ? "mobile" : platform}/styles.css?v=${encodeURIComponent(ASSET_REVISION)}`;
  stylesheet.dataset.platformStyle = platform;
  stylesheet.media="not all";
  let cssTimeout;
  const loaded = new Promise((resolve, reject) => {
    cssTimeout = setTimeout(() => reject(new Error("A platformstílus betöltése túllépte az időkorlátot.")), 8000);
    stylesheet.addEventListener("load", resolve, { once: true });
    stylesheet.addEventListener("error", () => reject(new Error("A platformstílus nem tölthető be.")), { once: true });
  });
  document.head.insertBefore(stylesheet, document.querySelector("link[data-tablet-css]"));
  let rendererLoaded=false;
  try {
    // A CSS-betöltés hibáját azonnal figyeljük: egy gyors hálózati elutasítás
    // ne okozzon külön kezeletlen Promise-rejectiont a JS-import ideje alatt.
    const [module] = await Promise.all([
      import(`../../${platform}/app.js?v=${encodeURIComponent(ASSET_REVISION)}`),
      loaded
    ]);
    rendererLoaded=true;
    if (isStale()) { stylesheet.remove(); return; }
    if(structural && switchBlocked(root,selectedRoute)){stylesheet.remove();noteDeferred(switchBlocked(root,selectedRoute));return;}
    const snapshot=structural?captureState(root):null;
    configureLegacyMedia(stylesheet.sheet);stylesheet.media="all";
    document.querySelectorAll("link[data-platform-style]").forEach((node) => {
      if (node !== stylesheet) node.remove();
    });
    activePlatform = platform;
    activeModule = module;
    platformRetryFailures = 0;
    if (platformRetryTimer) { clearTimeout(platformRetryTimer); platformRetryTimer = 0; }
    mountOrRecover(platform, module, selectedRoute,snapshot);
  } catch (error) {
    stylesheet.remove();
    // Egy alternatív nézet hibás CSS/JS betöltése esetén egyszer a saját
    // készülékcsaládra váltunk; a saját nézet hibája nem okoz végtelen hurkot.
    if(!rendererLoaded&&!isStale()&&platform!==physicalDeviceFamily()){
      const own=physicalDeviceFamily();const name={desktop:'Számítógép',tablet:'Tablet',mobile:'Telefon'}[own];
      window.alert(`A kiválasztott nézet nem tölthető be. ${name} nézet lesz használva.`);
      updatePreference({mode:own});return render(structural);
    }
    if (initialized && version === serial && activeModule) {
      platformRetryFailures++;
      retryPlatformLater();
    }
    throw error;
  } finally {
    clearTimeout(cssTimeout);
  }
}

async function ensureFullConfig(){
  if(!config?.gateOnly)return;
  if(!fullConfigPromise)fullConfigPromise=(async()=>{
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),8000);
    try{const u=new URL(canonicalSettingsUrl);u.searchParams.set('check',String(Date.now()));
      const {data:parsed,bytes,fetchMs,parseMs}=await fetchJSON(u,{cache:'no-store',signal:controller.signal});recordConfig(bytes,fetchMs,parseMs);validateContentRelease(parsed);const next=await attachStructure(await hydrateStartupDomains(parsed));
      validateContentRelease(next);
      if(next.release!==config.release||next.schemaVersion!==config.schemaVersion||next.gateOnly)throw Error('Eltérő tartalmi kiadás.');
      validatePalette(next);await ensurePage(next,"information-timetable");validateMenu(next,{deferDocuments:true});Object.defineProperty(next,'__staticContent',{value:true});config=next;configureResponsiveMedia(config.adaptiveLayout?.responsiveMedia);
    }finally{clearTimeout(timer);}
  })().finally(()=>{fullConfigPromise=null;});
  return fullConfigPromise;
}
function onHashChange(){
 if(!initialized||!config)return;
 const policy=gateRoutePolicy({family:physicalDeviceFamily(),active:visualGateActive,confirmed:gateConfirmed,requested:location.hash,gate:config.routes.gate});
 if(policy.blocked){pendingGateTarget=location.hash;const u=new URL(location.href);u.hash=policy.hash;history.replaceState(history.state,'',u);return;}
 void render().catch(console.error);
}
function clearRetry() {
  clearTimeout(retryTimer);
  retryTimer = 0;
}

function showOffline(error) {
  if (!offlineView || !root.querySelector(".offline-screen")) {
    const destroyPrevious=destroyCurrent;
    destroyCurrent = () => {};
    try { destroyPrevious(); } catch(error) { console.warn("[Csanádi] A korábbi nézet lezárása nem sikerült.",error); }
    activePlatform = null;
    activeModule = null;
    visualGateActive=false;gateConfirmed=false;pendingGateTarget=null;
    document.querySelectorAll("link[data-platform-style]").forEach((node) => node.remove());
    document.documentElement.dataset.platform = "offline";
    document.documentElement.dataset.route = "offline";
    document.title = "Csanádi – Átmeneti offline nézet";
    offlineView = mountOffline(root, () => { clearRetry(); void loadConfig(); });
  }
  offlineView.setChecking(false);
  offlineView.setReason(error);
}

function scheduleRetry() {
  if (initialized || retryTimer) return;
  const delay = Math.min(30000, 5000 * 2 ** Math.min(failedAttempts - 1, 3));
  retryTimer = setTimeout(() => {
    retryTimer = 0;
    void loadConfig();
  }, delay);
}

async function loadConfig() {
  if (initialized || checkingConfig) return;
  checkingConfig = true;
  offlineView?.setChecking(true);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const freshSettings = new URL(gateHash()?"gate-config.json":canonicalSettingsUrl,settingsUrl);
    freshSettings.searchParams.set("check", String(Date.now()));
    
    const {data:parsed,bytes,fetchMs,parseMs}=await fetchJSON(freshSettings,{cache:"no-store",signal:controller.signal});recordConfig(bytes,fetchMs,parseMs);validateContentRelease(parsed);const nextConfig=await attachStructure(await hydrateStartupDomains(parsed));
    if (nextConfig?.schemaVersion !== "2.30" || !nextConfig.routes?.home ||
      nextConfig.routes.gate !== "#/" || nextConfig.gate?.frames !== 30) {
      throw new Error("A honlap JSON-beállításai hibásak.");
    }
    if(nextConfig.gateOnly===true){if(!nextConfig.site?.fullName||!nextConfig.site?.crest||!nextConfig.adaptiveLayout||!nextConfig.theme)throw Error("Hiányos kapukonfiguráció.");}else {await ensurePage(nextConfig,"information-timetable");validateMenu(nextConfig,{deferDocuments:true});}
    validateContentRelease(nextConfig);
    // A betöltött kiadás nem írható vissza szerverre; a kereső gyorsítótárát
    // csak teljes, validált új JSON-betöltéskor szabad cserélni.
    Object.defineProperty(nextConfig, "__staticContent", { value:true });
    config = nextConfig;
    configureResponsiveMedia(config.adaptiveLayout?.responsiveMedia);
    initLayout(config, () => {
      if(initialized && lastMountedHash !== location.hash) void render().catch(console.error);
      else if(initialized && wantedRenderer()!==activePlatform)requestStructural();
    });
    document.title = config.site.fullName;
    validatePalette(config);
    applyRootAppearance(config);
    // A kapu külön kezdőútvonalon jelenik meg; a közvetlen oldalhivatkozások nem sérülnek.
    document.documentElement.style.setProperty("--home-reveal-duration", `${config.gate.homeRevealMs}ms`);
    // A betöltés közben változó hash és töréspont ne vesszen el.
    let requestedHash, requestedMobile;
    do {
      requestedHash = location.hash;
      requestedMobile = wantedRenderer();
      await render();
    } while (requestedHash !== location.hash || requestedMobile !== wantedRenderer() || !activeModule);
    initialized = true;
    const intervals=refreshIntervals(config);refreshNext={page:Date.now()+intervals.page,structure:Date.now()+intervals.structure};
    offlineView = null;
    failedAttempts = 0;
    clearRetry();
    window.addEventListener("hashchange", onHashChange);

  } catch (error) {
    console.warn("[Csanádi] Átmeneti betöltési hiba, újrapróbálás következik.", error);
    failedAttempts++;
    showOffline(error);
    scheduleRetry();
  } finally {
    clearTimeout(timeout);
    checkingConfig = false;
  }
}

window.addEventListener("online", () => {
  if (!initialized) { clearRetry(); void loadConfig(); }
});
void loadConfig();
