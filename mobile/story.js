import { assignHeroImage } from "../shared/js/responsive-media.js?v=5.9.135";
import { dataSaving } from "../shared/js/layout-controller.js?v=5.9.135";
import { element } from "../shared/js/dom.js?v=5.9.135";

const imageRoot = "./shared/assets/media/web/mobile-story/";
const clamp = (value) => Math.max(0, Math.min(1, value));

/** Az öt képi állapotot a saját, lezáruló képtörténet útján osztjuk el. */
export function mobileStoryStateAtScroll(scrollTop, maxScroll) {
  if (!Number.isFinite(scrollTop) || !Number.isFinite(maxScroll) || maxScroll <= 0) return 0;
  const progress = clamp(scrollTop / maxScroll);
  if (progress < .16) return 0;
  if (progress < .37) return 1;
  if (progress < .58) return 2;
  if (progress < .79) return 3;
  return 4;
}

/** Hat képből témánként három különbözőt sorsolunk: egyet a nyitó,
 * egyet a különálló és egyet a záró állapothoz. Új oldalnyitás = új sorsolás. */
export function selectMobileStoryPhotos(topics, random = Math.random) {
  if (!Array.isArray(topics) || topics.length !== 3 ||
    !topics.every((topic) => Array.isArray(topic.photos) && topic.photos.length === 6 &&
      new Set(topic.photos).size === 6)) {
    throw new Error("Mindhárom mobilos témához pontosan hat különböző kép szükséges.");
  }
  return topics.map((topic) => {
    const order = Array.from({ length: 6 }, (_, index) => index);
    for (let i = 5; i > 0; i--) {
      const draw=random();if(!Number.isFinite(draw))throw new RangeError("Érvénytelen véletlen érték.");
      const j = Math.min(i, Math.max(0, Math.floor(draw * (i + 1))));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return {
      intro: topic.photos[order[0]],
      focus: topic.photos[order[1]],
      outro: topic.photos[order[2]]
    };
  });
}

/** Öt képi állapot a normál oldalgörgetésre; a tartalom rögtön alatta indul. */
export function createMobileStory(config, presentation = "mobile") {
  const data = config.home?.mobileStory;
  const ids = ["sport", "tudas", "kozosseg"];
  const required = ["ariaLabel", "introTitle", "introSubtitle", "outroTitle", "outroSubtitle"];
  if (!data || !required.every((key) => typeof data[key] === "string" && data[key].trim()) ||
    !Array.isArray(data.topics) || data.topics.length !== 3 ||
    !data.topics.every((topic, index) => topic.id === ids[index] &&
      typeof topic.title === "string" && topic.title.trim() &&
      typeof topic.subtitle === "string" && topic.subtitle.trim() &&
      Array.isArray(topic.photos) && topic.photos.length === 6 &&
      topic.photos.every((file) => /^[a-z0-9-]+\.webp$/.test(file))) ||
    new Set(data.topics.flatMap((topic) => topic.photos)).size !== 18) {
    throw new Error("Érvénytelen mobilos képes történet-JSON.");
  }
  const picks = selectMobileStoryPhotos(data.topics);
  const states = [
    { id: "intro", mode: "trio", title: data.introTitle, subtitle: data.introSubtitle,
      photos: picks.map((choice) => choice.intro) },
    ...data.topics.map((topic, index) => ({ id: topic.id, mode: "single",
      title: topic.title, subtitle: topic.subtitle, photos: [picks[index].focus] })),
    { id: "outro", mode: "trio", title: data.outroTitle, subtitle: data.outroSubtitle,
      photos: picks.map((choice) => choice.outro) }
  ];
  if (presentation === "tablet") {
    // Tablet: a szerkesztett panoráma nem a telefon görgetési animációja.
    const photos = data.topics.map((topic,i) => {
      const img = element("img", {attributes:{alt:"", decoding:"async", width:"1672", height:"941"}});
      assignHeroImage(img,imageRoot,picks[i].intro,true,3);
      return element("article", {className:"tablet102-topic"},img,
        element("div", {className:"tablet102-topic-copy"},element("h2",{text:topic.title}),element("p",{text:topic.subtitle})));
    });
    const track=element("section",{className:"tablet102-hero",attributes:{"aria-label":data.ariaLabel}},
      element("div",{className:"tablet102-hero-heading"},element("span",{className:"tablet102-eyebrow",text:"CSANÁDI · SPORTISKOLA"}),element("h1",{text:data.introTitle}),element("p",{text:data.introSubtitle})),
      element("div",{className:"tablet102-panels"},...photos),
      element("div",{className:"tablet102-hero-end"},element("strong",{text:data.outroTitle}),element("span",{text:data.outroSubtitle})));
    return {track,updateScroll(){},destroy(){}};
  }
  // A kilenc kiválasztott képet előre kérjük: görgetéskor a következő
  // állapotot nem üres, még betöltetlen képhelyekre úsztatjuk rá.
  const warmedPhotos = new Map();
  function warm(state){if(dataSaving()||/^(slow-2g|2g)$/.test(navigator.connection?.effectiveType||""))return;for(const file of state?.photos||[]){if(warmedPhotos.has(file))continue;const photo=new Image();photo.decoding="async";photo.fetchPriority="low";assignHeroImage(photo,imageRoot,file,true,state.photos.length);warmedPhotos.set(file,photo);}}
  // Kettős képréteg: a témák közötti váltásnál az előző kép megmarad
  // a háttérben, amíg az új fotóréteg finoman ráúszik.
  const imageLayers = Array.from({ length: 2 }, () => Array.from({ length: 3 }, () =>
    element("img", { className: "mobile-story-photo", attributes: {
      alt: "", decoding: "async", width: "1672", height: "941"
    } })));
  const layerNodes = imageLayers.map((photos) => element("div", {
    className: "mobile-story-visual", attributes: { "aria-hidden": "true" }
  }, ...photos));
  const title = element("h1", { className: "mobile-story-title" });
  const subtitle = element("p", { className: "mobile-story-subtitle" });
  const step = element("span", {className:"story102-count",attributes:{"aria-hidden":"true"}});
  const progress = element("div", {className:"story102-progress",attributes:{"aria-hidden":"true"}},...states.map(()=>element("span")));
  const skip=element("button",{className:"story102-skip",text:"Tovább a kezdőlap tartalmához",attributes:{type:"button"}});
  const back=element("button",{className:"story105-step",text:"‹",attributes:{type:"button","aria-label":"Előző kép"}});
  const forward=element("button",{className:"story105-step",text:"›",attributes:{type:"button","aria-label":"Következő kép"}});
  const announcement=element("span",{className:"visually-hidden",attributes:{role:"status","aria-live":"polite"}});
  const stage = element("div", { className: "mobile-story-stage" },announcement,
    ...layerNodes,
    element("div", {className:"story103-top",attributes:{"aria-hidden":"true"}},step,progress),
    element("div", { className: "mobile-story-shade", attributes: { "aria-hidden": "true" } }),
    element("div", { className: "mobile-story-copy" }, title, subtitle, element("div",{className:"story105-actions"},back,skip,forward)));
  const track = element("section", { className: "mobile-story-track story102-track", attributes: {
    "aria-label": data.ariaLabel
  } }, stage);

  skip.addEventListener("click",()=>{const next=track.nextElementSibling;if(!next)return;next.setAttribute("tabindex","-1");next.focus({preventScroll:true});const top=track.getBoundingClientRect().bottom+window.scrollY-(parseFloat(getComputedStyle(stage).top)||0);window.scrollTo({top:Math.max(0,top),behavior:"auto"});});
  let index = -1;
  let activeLayer = 1;
  let disposed = false;
  let frame = null;
  function renderState(nextIndex) {
    if (nextIndex === index || disposed) return;
    index = nextIndex;
    const state = states[index];
    stage.dataset.storyState = state.id;
    stage.dataset.storyMode = state.mode;
    step.textContent = `${String(index+1).padStart(2,"0")} / 05`;
    back.disabled=index===0;forward.disabled=index===states.length-1;
    skip.textContent=index===states.length-1?"Tovább a kezdőlapra":"Képtörténet átugrása";
    [...progress.children].forEach((n,i)=>n.classList.toggle("is-current",i===index));
    [...progress.children].forEach((n,i)=>n.classList.toggle("is-past",i<index));
    title.textContent = state.title;
    subtitle.textContent = state.subtitle;
    const nextLayer = 1 - activeLayer;
    for (const [slot, photo] of imageLayers[nextLayer].entries()) {
      const file = state.photos[slot];
      photo.hidden = !file;
      if (file && photo.dataset.imageFile!==file){photo.dataset.imageFile=file;assignHeroImage(photo,imageRoot,file,true,state.photos.length);}
    }
    layerNodes[nextLayer].dataset.mode = state.mode;
    layerNodes[nextLayer].dataset.active = "true";
    layerNodes[activeLayer].dataset.active = "false";
    activeLayer = nextLayer;
    warm(states[index+1]);
  }
  function stepTo(i){if(i<0||i>=states.length)return;announcement.textContent=`${i+1}. kép / ${states.length}: ${states[i].title}`;const rect=track.getBoundingClientRect(),travel=Math.max(1,rect.height-stage.getBoundingClientRect().height),top=parseFloat(getComputedStyle(stage).top)||0;
    if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches||window.innerHeight<580){renderState(i);return;}
    window.scrollTo({top:Math.max(0,window.scrollY+rect.top-top+travel*[0,.26,.48,.68,.9][i]),behavior:"auto"});renderState(i);
  }
  back.addEventListener("click",()=>stepTo(index-1));forward.addEventListener("click",()=>stepTo(index+1));
  function updateScroll() {
    if (disposed) return;
    if (!track.isConnected) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || window.innerHeight < 580) {return;}
    const rect=track.getBoundingClientRect(), stageRect=stage.getBoundingClientRect();
    const stickyTop=parseFloat(getComputedStyle(stage).top)||0;
    const travel=Math.max(1,rect.height-stageRect.height);
    renderState(mobileStoryStateAtScroll(stickyTop-rect.top, travel));
  }
  const onScroll = () => {
    if (frame !== null || disposed) return;
    frame = requestAnimationFrame(()=>{frame=null;updateScroll();});
  };
  window.addEventListener?.("scroll", onScroll, { passive: true });
  window.addEventListener?.("resize", onScroll, { passive: true });
  renderState(0);
  return { track, updateScroll, destroy() {
    if(disposed)return;disposed = true;
    if(frame!==null){cancelAnimationFrame(frame);frame=null;}
    warmedPhotos.clear();
    window.removeEventListener?.("scroll", onScroll);
    window.removeEventListener?.("resize", onScroll);
  } };
}
