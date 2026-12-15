import {withLocalPersonalLock} from "./components/local-files.js?v=5.9.104";
/** Közös témabeállítás; a fejléc gombja közvetlenül váltja a témát. */
const preferencesByStore=new WeakMap(),preferencesWithoutStore=new Map();
function browserStore(){try{return globalThis.localStorage;}catch{return undefined;}}
function themeMemory(store){if(!store)return preferencesWithoutStore;let m=preferencesByStore.get(store);if(!m){m=new Map();preferencesByStore.set(store,m);}return m;}
export function clearAppearanceMemory(config,store=browserStore()){themeMemory(store).delete(config.appearance.storageKey);}
const writeToken=(style,key,value)=>{if(style.getPropertyValue(key)!==value)style.setProperty(key,value);};
let patternSignature;
const PALETTE_KEYS = ["background", "backgroundSecondary", "surface", "surfaceSecondary", "surfaceFeatured", "header", "footer", "text", "muted", "brandPrimary", "brandSecondary", "accent", "buttonPrimary", "buttonSecondary", "border", "link", "info", "success", "warning", "danger", "headerSecondary", "headerScrolled", "footerSecondary", "dialogSurface", "dialogBackdrop", "educationSurface", "sportSurface", "newsSurface", "documentSurface", "calendarSurface", "gallerySurface", "selectedSurface", "hoverSurface", "buttonHover", "buttonPressed", "focus", "borderStrong", "goldText", "pattern", "disabledText"];
export function validatePalette(config) {
 const palettes=[config.appearance?.light,config.theme]; const colors=[];
 for(const palette of palettes){if(!palette||Object.keys(palette).length!==40)throw Error('Érvénytelen 4.0 paletta.');for(const key of PALETTE_KEYS){const value=palette[key];if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))throw Error('Hibás színtoken: '+key);colors.push(value.toUpperCase());}}
 if(new Set(colors).size!==80)throw Error('Nem egyedi 4.0 színpaletta.');
}
const systemMedia=()=>{try{return (globalThis.matchMedia||globalThis.window?.matchMedia)?.call(globalThis.window,"(prefers-color-scheme: dark)")||{matches:false};}catch{return {matches:false};}};
export function applyRootAppearance(config){
 const selected=initialPreference(config);const effective=selected==='auto'?(systemMedia().matches?'dark':'light'):selected;
 const root=document.documentElement;root.dataset.siteTheme=effective;root.dataset.bsTheme=effective;root.style.colorScheme=effective;
 const palette=effective==='light'?config.appearance.light:config.theme;
 for(const [name,value] of Object.entries(palette))writeToken(root.style,'--'+name,value);
 const nextPatternSignature=effective+':'+palette.pattern;
 if(patternSignature!==nextPatternSignature||!root.style.getPropertyValue('--pattern40')){
 root.style.removeProperty('--pattern40');
 const fallbackPattern=getComputedStyle(root).getPropertyValue('--sport-pattern').trim();
 if(/^url\([\"']?data:image\/svg\+xml,/.test(fallbackPattern))root.style.setProperty('--pattern40',fallbackPattern.replace(/stroke%3D%22%23[0-9a-f]{6}%22/i,'stroke%3D%22%23'+palette.pattern.slice(1)+'%22'));
 patternSignature=nextPatternSignature;
 }
 for(const [name,value] of Object.entries(config.appearance.decorations||{}))if(/^#[0-9a-f]{6}$/i.test(value))writeToken(root.style,'--'+name,value);
 return effective;
}

const subscribers = new Set();

function initialPreference(config,store=browserStore()) {
  const key=config.appearance.storageKey,memory=themeMemory(store),entry=memory.get(key);
  let saved=entry?.value;
  if(store)try{const raw=store.getItem(key);if(!entry?.pending||(entry.observed?raw!==entry.raw:raw!==null)){saved=raw;memory.set(key,{value:saved,pending:false});}}catch{/* Az utolsó ismert érték marad. */}
  return config.appearance.cycle.includes(saved) ? saved : config.appearance.defaultMode;
}

function savePreference(config, value) {
  const store=browserStore(),key=config.appearance.storageKey,memory=themeMemory(store);
  let raw,observed=false;try{raw=store.getItem(key);observed=true;}catch{}
  try { store.setItem(key,value);if(store.getItem(key)!==value)throw Error("Storage write not confirmed");memory.set(key,{value,pending:false}); } catch { memory.set(key,{value,pending:true,raw,observed}); }
  for (const update of subscribers) update();
}

export function currentAppearanceMode(config,store=browserStore()) { return initialPreference(config,store); }
export function chooseAppearanceMode(config, value) {
  if (!config.appearance.cycle.includes(value)) throw new Error("Érvénytelen megjelenési mód.");
  savePreference(config, value);
}

export function nextAppearanceMode(cycle,current){return cycle[(cycle.indexOf(current)+1)%cycle.length];}
export function bindAppearance(config, home, themeButton) {
  const appearance = config.appearance;
  const media = systemMedia();
  const modeIcon = document.createElement("span");
  modeIcon.className = "theme-mode-icon";
  modeIcon.setAttribute("aria-hidden", "true");
  const modeMark = document.createElement("span");
  modeMark.className = "theme-mode-mark";
  modeMark.setAttribute("aria-hidden", "true");
  themeButton.replaceChildren(modeIcon, modeMark);
  const apply = () => {
    if(disposed)return;
    const selected = initialPreference(config);
    const effective = selected === "auto" ? (media.matches ? "dark" : "light") : selected;
    home.dataset.themePreference = selected;
    home.dataset.theme = effective;
    home.style.setProperty("color-scheme", effective);
    const colors = effective === "light" ? appearance.light : config.theme;
    for (const [name, value] of Object.entries(colors)) writeToken(home.style,`--${name}`,value);
    applyRootAppearance(config);
    // Detached native dialogs used by content, gallery and document tools must follow live theme changes.
    for (const dialog of document.querySelectorAll('dialog[open]')) {
      if (dialog.closest('.mobile-home,.desktop-home')) continue;
      dialog.dataset.theme = effective;
      for (const [name,value] of Object.entries(colors)) writeToken(dialog.style,`--${name}`,value);
    }
    themeButton.dataset.themeMode = selected;
    modeIcon.textContent = appearance.glyphs[selected];
    modeMark.textContent = appearance.shortLabels[selected];
    const label = `${config.home.header.themeLabel}: ${appearance.labels[selected]} téma`;
    themeButton.setAttribute("aria-label", label);
    themeButton.setAttribute("title", label);
  };
  let disposed=false;
  const live=()=>!disposed&&themeButton.isConnected;
  const cycleTheme=()=>{if(!live())return;const change=()=>chooseAppearanceMode(config,nextAppearanceMode(appearance.cycle,initialPreference(config)));const nav=globalThis.navigator;if(typeof nav?.locks?.request==='function'){withLocalPersonalLock(change,{nav,isCurrent:live}).catch(()=>{if(live())apply();});}else change();};
  const onStorage=event=>{if(!disposed&&(event.key===appearance.storageKey||event.key===null)&&(!event.storageArea||event.storageArea===browserStore()))apply();};
  const onRestore=event=>{if(!disposed&&event.persisted)apply();};
  const destroy=()=>{
    if(disposed)return;disposed=true;
    themeButton.removeEventListener('click',cycleTheme);
    window.removeEventListener('storage',onStorage);
    window.removeEventListener('pageshow',onRestore);
    subscribers.delete(apply);
    if (typeof media.removeEventListener === "function") media.removeEventListener("change", apply);
    else if (typeof media.removeListener === "function") media.removeListener(apply);
  };
  try{
    if (typeof media.addEventListener === "function") media.addEventListener("change", apply);
    else if (typeof media.addListener === "function") media.addListener(apply);
    themeButton.addEventListener('click',cycleTheme);
    window.addEventListener('storage',onStorage);
    window.addEventListener('pageshow',onRestore);
    subscribers.add(apply);
    apply();
  }catch(error){try{destroy();}catch{/* Az eredeti hiba marad. */}throw error;}
  return destroy;
}
