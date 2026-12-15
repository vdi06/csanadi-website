import {createGateState,gateTransition,portableFamily,resolveGateChoice,defaultMode} from "./state/gate-policy.js?v=5.9.113";
import {trapTab} from "./focus.js?v=5.9.113";
import {dataSaving,layoutNow,physicalDeviceFamily,updatePreference} from "./layout-controller.js?v=5.9.113";
import {withLocalPersonalLock} from "./components/local-files.js?v=5.9.113";
import { element, crest, schoolDisplayNames } from "./dom.js?v=5.9.113";

const NS = "http://www.w3.org/2000/svg";
const DOOR_SHAPE = "M 6 78 C 37 48 76 17 140 12 C 204 17 243 48 274 78 L 274 510 Q 274 514 269 514 L 11 514 Q 6 514 6 510 Z";

/** Több sérült egymás melletti képnél is a folyamatban levő fázishoz
 * legközelebbi használható képet választjuk, soha nem ugrunk az elejére. */
export function nearestAvailableFrame(available, desired) {
  if (!Array.isArray(available) || !available.length || !Number.isFinite(desired)) return -1;
  const center = Math.max(0, Math.min(available.length - 1, Math.round(desired)));
  for (let distance = 0; distance < available.length; distance++) {
    const before = center - distance;
    const after = center + distance;
    if (before >= 0 && available[before]) return before;
    if (distance && after < available.length && available[after]) return after;
  }
  return -1;
}

function svgNode(tag, attributes = {}, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  for (const child of children) node.append(child);
  return node;
}

/** Az 1.53-as kapusziluett, a 2.02-ben jóváhagyott aranyperemmel és fényhatással. */
function makeOutline() {
  const svg = svgNode("svg", { class: "gate-outline", viewBox: "0 0 1600 900",
    preserveAspectRatio: "none", "aria-hidden": "true" });
  const gradient = svgNode("linearGradient", { id: "csanadi-gold", x1: "0%", y1: "0%", x2: "100%", y2: "40%" },
    svgNode("stop", { offset: "0%", "stop-color": "#8e5d24" }),
    svgNode("stop", { offset: "28%", "stop-color": "#fbe7aa" }),
    svgNode("stop", { offset: "58%", "stop-color": "#c29346" }),
    svgNode("stop", { offset: "100%", "stop-color": "#f7d890" }));
  svg.append(svgNode("defs", {}, gradient));
  svg.append(svgNode("g", { transform: "translate(666 284) scale(.96 .95)" },
    svgNode("path", { d: DOOR_SHAPE, fill: "none", stroke: "#38230f", "stroke-width": 13 }),
    svgNode("path", { d: DOOR_SHAPE, fill: "none", stroke: "url(#csanadi-gold)", "stroke-width": 8 }),
    svgNode("path", { d: DOOR_SHAPE, fill: "none", stroke: "#fff0bc", "stroke-width": 2.2,
      "stroke-opacity": .78 }),
    svgNode("path", { d: "M 140 12 L 140 513", fill: "none", stroke: "#d9ac61",
      "stroke-width": 2.5, "stroke-opacity": .8 })));
  return svg;
}

export function mountGate(root, config, platform, enter) {
  const settings = config.gate;
  let state=createGateState(physicalDeviceFamily());
  const frames = [];
  let destroyed = false,choiceBusy=false;
  let opening = false;
  let entered = false;
  let animationFrame = 0;
  let finishTimer = 0;
  let decodeTimer=0;
  const pendingDecodes=new Set();
  let lowerFrame = -1;
  let upperFrame = -1;
  const available = Array(settings.frames).fill(false);
  const compact=!!settings.compactSuffix&&dataSaving();
  const imagePath = (index, mobile, small=false) => {
    const name = `${settings.framePrefix}${String(index).padStart(2, "0")}${small ? settings.compactSuffix : mobile ? settings.mobileSuffix : ""}${settings.extension}`;
    return `${settings.assetDirectory}${name}`;
  };
  const frameHost = element("div", { className: "gate-frames", attributes: { "aria-hidden": "true" } });
  for (let index = 0; index < settings.frames; index++) {
    const picture = element("img", { className: `gate-frame${index === 0 ? " is-visible" : ""}`,
      attributes: { src: imagePath(index, platform === "mobile",compact), alt: "", draggable: "false",
        decoding: "async", loading: "eager" } });
    picture.fetchPriority = index === 0 ? "high" : "low";
    frameHost.append(picture);
    frames.push(picture);
  }

  // Az 1.53-as kódból átvett elv: egyetlen képet sem jelenítünk meg dekódolás előtt.
  // Asztalon hibás képnél a hozzá tartozó kisebb változattal próbálkozunk.
  async function decodeImage(picture) {
    if (typeof picture.decode === "function") await picture.decode();
    else if (!picture.complete) await new Promise((resolve, reject) => {
      const finish=(error)=>{picture.removeEventListener("load",loaded);picture.removeEventListener("error",failed);pendingDecodes.delete(cancel);error?reject(error):resolve();};
      const loaded=()=>finish(),failed=()=>finish(new Error("Képhiba")),cancel=()=>finish(new Error("Megszakított dekódolás"));
      pendingDecodes.add(cancel);picture.addEventListener("load",loaded);picture.addEventListener("error",failed);
    });
    if (!Number.isFinite(picture.naturalWidth)||picture.naturalWidth <= 0) throw new Error("Nem dekódolható képkocka.");
  }
  const decoded = frames.map(async (picture, index) => {
    try {
      await decodeImage(picture);
      if (destroyed) return;
      available[index] = true;
    } catch {
      if (destroyed) return;
      if (platform === "desktop" || compact) {
        picture.src = imagePath(index, true);
        try {
          await decodeImage(picture);
          if (destroyed) return;
          available[index] = true;
          return;
        } catch { /* Az előző használható képkocka marad. */ }
      }
      if (destroyed) return;
      console.warn(`[Csanádi kapu] Nem tölthető be a(z) ${index}. képkocka.`);
    }
  });

  const button = element("button", { className: "gate-door-button", attributes: {
    type: "button", "aria-label": settings.actionLabel
  } });
  const stage = element("div", { className: "gate-stage" },
    frameHost,
    makeOutline(),
    element("div", { className: "gate-glass-crest" }, crest(config)),
    button);
  const screen = element("main", { className: "gate-screen", attributes: {
    "aria-label": settings.title
  } },
    stage,
    element("div", { className: "gate-bottom-bar" },
      element("div", { className: "gate-bottom-copy" },
        element("h1", { className: "gate-school-name", text: schoolDisplayNames(config.site.fullName).caption }))));
  const duration = platform === "mobile" ? settings.mobileDurationMs : settings.desktopDurationMs;
  screen.style.setProperty("--opening-duration", `${duration}ms`);
  screen.style.setProperty("--finish-duration", `${settings.finishFadeMs}ms`);
  screen.style.setProperty("--finish-blur", `${settings.finishBlurPx}px`);
  const choices=element('div',{className:'gate-choice-options',attributes:{role:'group','aria-label':'Megjelenítési mód'}});
  const status=element('p',{className:'gate-choice-status',attributes:{role:'status'},text:'Érintsd meg a kívánt nézetet a belépéshez.'});
  const chooser=element('dialog',{className:'gate-choice-dialog',attributes:{'aria-labelledby':'gate-choice-title','aria-modal':'true','aria-describedby':'gate-choice-hint'}},
    element('span',{className:'gate-choice-eyebrow',text:'CSANÁDI · SPORTISKOLA'}),
    element('h2',{text:'Melyik nézetet választod?',attributes:{id:'gate-choice-title'}}),
    element('p',{className:'gate-choice-hint',text:'Válassz a készülékedhez illő megjelenítést.',attributes:{id:'gate-choice-hint'}}),choices,status);
  function deviceIcon(mode){
    const tablet=mode==='tablet';
    return svgNode('svg',{viewBox:'0 0 64 64',class:'gate-choice-icon','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':2.4,'stroke-linecap':'round','stroke-linejoin':'round'},
      svgNode('rect',{x:tablet?8:20,y:tablet?13:5,width:tablet?48:24,height:tablet?38:54,rx:5}),
      svgNode('path',{d:tablet?'M14 20H50V43H14Z M28 47H36':'M24 13H40V48H24Z M29 9H35 M29 54H35'}));
  }
  for(const [mode,label,detail] of [['tablet','Tablet','Tágasabb elrendezés'],['mobile','Telefon','Kompakt elrendezés']]){
    const recommended=state.family===mode;
    const b=element('button',{className:'gate-choice-card',attributes:{type:'button','data-mode':mode,'data-recommended':String(recommended),'aria-label':`${label} – belépés${recommended?', ajánlott nézet':''}`} },
      deviceIcon(mode),element('span',{className:'gate-choice-label',text:label}),element('span',{className:'gate-choice-description',text:detail}),
      element('span',{className:'gate-choice-recommendation',text:recommended?'Ajánlott nézet':'',attributes:{'aria-hidden':'true'}}));
    b.addEventListener('click',async()=>{
      if(destroyed||entered||state.phase!=='choice'||choiceBusy||!b.isConnected)return;
      choiceBusy=true;choices.setAttribute('aria-busy','true');
      const current=()=>!destroyed&&!entered&&state.phase==='choice'&&b.isConnected;
      let width,height,result;
      const commitChoice=()=>{
        const viewport=window.visualViewport;
        width=Math.floor(viewport?.width??window.innerWidth);height=Math.floor(viewport?.height??window.innerHeight);
        result=resolveGateChoice(state.family,mode,width,height);
        try{updatePreference({mode:result.mode});}
        catch{result={mode:defaultMode(state.family),reason:'error'};updatePreference({mode:result.mode});}
      };
      try{
        if(typeof globalThis.navigator?.locks?.request==='function')await withLocalPersonalLock(commitChoice,{isCurrent:current});else commitChoice();
      }catch{if(current()){status.textContent='A nézet beállítása nem sikerült. Próbáld újra.';status.dataset.warning='true';}return;}finally{choiceBusy=false;choices.removeAttribute('aria-busy');}
      if(!current())return;
      const selected=gateTransition(state,{type:'SELECT',mode:result.mode});if(selected===state)return;
      const next=gateTransition(selected,{type:'CONFIRM'});if(next===selected)return;
      state=next;
      choices.querySelector(`[data-mode="${state.selected}"]`).dataset.selected='true';
      for(const control of choices.querySelectorAll('button'))control.disabled=true;
      const chosenLabel=state.selected==='tablet'?'Tablet':'Telefon';
      if(result.reason){
        status.dataset.warning='true';
        status.textContent=result.reason==='size'?`A ${label.toLowerCase()} nézethez kevés a rendelkezésre álló hely (${width} × ${height} px). A készüléked saját, ${chosenLabel.toLowerCase()} nézetével lépsz be.`:`A választott nézet nem állítható be biztonságosan. A készüléked saját, ${chosenLabel.toLowerCase()} nézetével lépsz be.`;
        status.setAttribute('tabindex','-1');status.focus({preventScroll:true});status.scrollIntoView({block:'nearest'});
      }else{delete status.dataset.warning;status.textContent=`${chosenLabel} nézet beállítva. Belépés…`;}
      chooser.classList.add('is-confirmed');
      const finish=()=>{if(destroyed||entered)return;screen.classList.add('is-finishing');finishTimer=setTimeout(navigate,layoutNow().motion==='reduced'?0:settings.finishFadeMs);};
      if(result.reason)finishTimer=setTimeout(finish,3500);else finish();
    });choices.append(b);
  }
  chooser.addEventListener('cancel',e=>e.preventDefault());
  chooser.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();return;}if(state.phase==='confirmed'){if(e.key==='Tab')e.preventDefault();return;}trapTab(e,[...choices.querySelectorAll('button')]);});
  if(portableFamily(state.family))screen.append(chooser);root.replaceChildren(screen);
  function opened(){
    if(destroyed||entered)return;state=gateTransition(state,{type:'OPENED'});
    if(state.phase==='choice'){screen.classList.add('is-awaiting-choice');if(typeof chooser.showModal==='function')chooser.showModal();else{chooser.setAttribute('open','');stage.inert=true;}choices.querySelector('[data-recommended=true]')?.focus();}
    else if(state.phase==='confirmed'){screen.classList.add('is-finishing');finishTimer=setTimeout(navigate,layoutNow().motion==='reduced'?0:settings.finishFadeMs);}
  }

  // 30 képfázis között is folyamatosan, a kijelző képfrissítéséhez igazodva
  // keverjük a két szomszédos fotót. Nincs opacity CSS-transition és képcsere.
  function showProgress(position) {
    const lower = Math.min(frames.length - 1, Math.floor(position));
    const upper = Math.min(frames.length - 1, lower + 1);
    if (!available[lower] || !available[upper]) {
      const fallback = available[lower] ? lower : available[upper] ? upper
        : nearestAvailableFrame(available, position);
      if (fallback < 0) return;
      if (lowerFrame !== fallback || upperFrame !== -1) {
        frames.forEach((frame, index) => { frame.style.opacity = index === fallback ? "1" : "0"; });
        lowerFrame = fallback;
        upperFrame = -1;
      }
      return;
    }
    if (lowerFrame !== lower || upperFrame !== upper) {
      frames.forEach((frame, index) => {
        if (index !== lower && index !== upper) frame.style.opacity = "0";
      });
      lowerFrame = lower;
      upperFrame = upper;
    }
    frames[lower].style.opacity = "1";
    if (upper !== lower) frames[upper].style.opacity = String(position - lower);
  }
  function navigate() {
    if (destroyed || entered) return;
    const next=gateTransition(state,{type:"ENTER"});if(next===state)return;state=next;
    entered = true;
    if(chooser.open&&typeof chooser.close==="function")chooser.close();
    enter();
  }
  function startOpening() {
    if (opening || destroyed) return;
    opening = true;state=gateTransition(state,{type:"OPEN"});
    button.disabled = true;
    const reduced = layoutNow().motion==="reduced" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let resumed=false;
    const proceed=()=>{if(resumed||destroyed||entered)return;resumed=true;clearTimeout(decodeTimer);decodeTimer=0;
    if(reduced){showProgress(settings.frames-1);screen.classList.add("is-opening");opened();return;}
      if (destroyed || entered) return;
      if (!available.some(Boolean)) { opened(); return; }
      showProgress(0);
      screen.classList.add("is-opening");
      let startedAt;
      const step = (time) => {
        if (destroyed || entered) return;
        if (startedAt === undefined) startedAt = time;
        const progress = Math.min(1, (time - startedAt) / duration);
        const eased = (1 - Math.cos(progress * Math.PI)) / 2;
        showProgress(eased * (settings.frames - 1));
        if (progress >= 1) {
          // Az utolsó, teljesen nyitott képet sötét háttérbe úsztatjuk,
          // majd ugyanebből a háttérből jelenik meg a külön kezdőlap.
          opened();
        } else animationFrame = requestAnimationFrame(step);
      };
      animationFrame = requestAnimationFrame(step);
    };
    decodeTimer=setTimeout(proceed,8000);
    Promise.all(decoded).then(proceed);
  }
  button.addEventListener("click", startOpening);
  return () => {
    if(destroyed)return;destroyed = true;state=gateTransition(state,{type:"DESTROY"});
    if(chooser.open&&typeof chooser.close==="function")chooser.close();
    cancelAnimationFrame(animationFrame);
    clearTimeout(finishTimer);clearTimeout(decodeTimer);
    for(const cancel of [...pendingDecodes])cancel();
  };
}
