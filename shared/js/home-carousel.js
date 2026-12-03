import { reducedMotion } from "./layout-controller.js?v=5.9";
import { createHomeCenter } from "./home-centers.js?v=5.9";
import { createPersonalWidgets } from "./personal-widgets.js?v=5.9";
import { element } from "./dom.js?v=5.9";
import { checkedHomeCarousel } from "./carousel-data.js?v=5.9";
import { createNewsPanel } from "./news-panel.js?v=5.9";
import { menuPageHref } from "./menu-data.js?v=5.9";

/** JSON-vezérelt, állapottartó panelváltó; nem a v6 scroll-snap Carousel. */
export function createHomeCarousel(config, successesSection, makeCalendar, platform) {
  const data = checkedHomeCarousel(config);
  const id = `${platform}-feature-carousel`;
  const activePanels = data.activePanels;
  const calendarIndex = activePanels.findIndex((panel) => panel.type === "calendar");
  let current = 0;
  const motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const canHover = window.matchMedia?.("(hover:hover) and (pointer:fine)");
  let manualHoldUntil = 0;
  let visible = true;
  let destroyed = false;
  let pointerInside = false;
  let userPaused = false;
  let nextAt = Date.now() + data.autoplayMs;

  const holdForReading = () => {
    manualHoldUntil = Math.max(manualHoldUntil, Date.now() + data.interactionHoldMs);
  };
  // Minden panelnek saját tartalma és életciklusa van; a sorrend kizárólag JSON.
  const instances = activePanels.map((panel) => {
    const {type} = panel;
    if (type === "successes") return { section:successesSection, destroy(){} };
    if (type === "calendar") return makeCalendar(holdForReading);
    if (type === "news") return createNewsPanel(config,holdForReading,panel);
    if (type === "center") return createHomeCenter(config,panel,platform,holdForReading);
    if (type === "widgets") return createPersonalWidgets(config,holdForReading,platform);
    throw new Error(`Ismeretlen kezdőlapi Carousel-panel: ${type}`);
  });
  instances[0].activate?.();
  const calendar = instances[calendarIndex];
  if (calendar?.section) calendar.section.append(element("nav",{
    className:"calendar-full-page-link",attributes:{"aria-label":"Naptár további lehetőségei"}},
    element("a",{text:"Teljes tanévi eseménynaptár",attributes:{href:menuPageHref("news-calendar")}})));
  const slides = instances.map((instance,index) => element("div", {
    className:`home-carousel-item${index === 0 ? " active" : ""}`,
    attributes:{id:`${id}-panel-${index}`,role:"tabpanel",
      "aria-labelledby":`${id}-tab-${index}`,"aria-hidden":index === 0 ? "false" : "true"}
  },instance.section));
  slides.forEach((slide,index) => { slide.inert = index !== 0; });
  const tabs = activePanels.map((panel,index) => element("button", {
    className:`home-carousel-tab${index === 0 ? " is-active" : ""}`,
    attributes:{type:"button",id:`${id}-tab-${index}`,role:"tab",
      "aria-controls":slides[index].getAttribute("id"),"data-panel-type":panel.type,
      "aria-selected":index === 0 ? "true" : "false",tabindex:index === 0 ? "0" : "-1"}
  },element("span",{className:"home-tab-label",attributes:{"aria-label":panel.label}},...(panel.labelParts ? panel.labelParts.flatMap((part,i)=>i?[element("wbr"),part]:[part]):[panel.label]))));
  const pauseButton=element("button",{className:"adaptive-control home-carousel-pause59",text:"Automatikus váltás szüneteltetése",attributes:{type:"button","aria-pressed":"false"}});
  function reflectPause(){pauseButton.setAttribute("aria-pressed",String(userPaused));}
  pauseButton.addEventListener("click",()=>{if(destroyed)return;userPaused=!userPaused;reflectPause();nextAt=Date.now()+data.autoplayMs;});
  const descriptionId = `${id}-usage-hint`;
  const tabBar = element("div", {className:"home-carousel-tabs",attributes:{
    role:"tablist","aria-label":data.ariaLabel
  }},...tabs);
  const usageHint = element("p",{className:"visually-hidden home-carousel-accessibility-hint",
    text:"A fülek között a bal és jobb nyílbillentyűvel válthat. Az automatikus váltás billentyűzetes fókusz, illetve egérmutató alatt megáll; az egyes fülek külön is kiválaszthatók. Az automatikus váltás tartósan szüneteltethető a külön gombbal.",
    attributes:{id:descriptionId}});
  const section = element("section", {className:"home-feature-carousel",
    attributes:{id,"aria-label":data.ariaLabel,"aria-roledescription":"váltakozó tartalmak",
      "aria-describedby":descriptionId}
  },element("div",{className:"home-carousel-controls"},tabBar,pauseButton,usageHint),
    element("div",{className:"home-carousel-inner",attributes:{"aria-live":"off"}},...slides));

  function reflect(index,updateClasses=false) {
    current = index;
    instances[index].activate?.();
    instances.forEach((instance,i) => {
      if (i !== index) { instance.closePopover?.(); instance.closeDetails?.(); }
    });
    slides.forEach((slide,i) => {
      if (updateClasses) slide.classList[i === index ? "add" : "remove"]("active");
      slide.inert = i !== index;
      slide.setAttribute("aria-hidden",i === index ? "false" : "true");
      tabs[i].setAttribute("aria-selected",i === index ? "true" : "false");
      tabs[i].setAttribute("tabindex",i === index ? "0" : "-1");
      tabs[i].classList[i === index ? "add" : "remove"]("is-active");
    });
  }

  function show(index,byUser=false) {
    if (destroyed || !Number.isInteger(index) || index < 0 || index >= slides.length) return;
    if (byUser) holdForReading();
    nextAt = Date.now() + data.autoplayMs;
    if (index !== current) instances[current].closePopover?.();
    if (index !== current) instances[current].closeDetails?.();
    reflect(index,true);
  }
  tabs.forEach((tab,index) => {
    tab.addEventListener("click",() => show(index,true));
    tab.addEventListener("keydown",(event) => {
      if (destroyed || !["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
      event.preventDefault();
      const nextIndex = event.key === "Home" ? 0 :
        event.key === "End" ? tabs.length - 1 :
        (index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
      show(nextIndex,true);
      tabs[nextIndex].focus();
    });
  });

  // A :hover lekérdezés néhány böngészőben/érintéses emulációban ragadhat vagy
  // nem követi a valós mutatóhelyzetet; a pointerenter/leave állapot az elsődleges.
  const pointerEntered = (event) => { if (event.pointerType !== "touch") pointerInside = true; };
  const pointerLeft = () => { pointerInside = false; };
  section.addEventListener("pointerenter",pointerEntered);
  section.addEventListener("pointerleave",pointerLeft);
  const visibilityChanged = () => { nextAt = Date.now() + data.autoplayMs; };
  document.addEventListener?.("visibilitychange",visibilityChanged);
  let observer = null;
  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? false;
    },{threshold:0.1});
    observer.observe(section);
  }
  const timer = globalThis.setInterval(() => {
    const now=Date.now();
    const pause = () => { nextAt=now+data.autoplayMs; };
    if (destroyed || userPaused || reducedMotion() || motionPreference?.matches || now < manualHoldUntil || !visible ||
        document.visibilityState === "hidden") { pause(); return; }
    // WCAG 2.2.2: az olvasni kívánt tartalom ne váltson el egér alatt, illetve
    // a billentyűzetes felhasználó aktív fókusza alatt. Telefonon a tap utáni
    // ragadós :hover állapot viszont nem fagyaszthatja le a Carouselt.
    if (canHover?.matches && (pointerInside || section.matches?.(":hover"))) { pause(); return; }
    const active = document.activeElement;
    if (active && section.contains?.(active)) { pause(); return; }
    if (instances[current].isOpen?.() || document.querySelector("dialog[open], [role=dialog][aria-modal=true]:not([hidden])") && [...document.querySelectorAll("dialog[open], [role=dialog][aria-modal=true]")].some(n=>!n.closest("[hidden]")&&n.getClientRects().length&&getComputedStyle(n).visibility!=="hidden")) { pause(); return; }
    if(now >= nextAt) show((current + 1) % slides.length);
  },250);

  section.adaptiveSnapshot=()=>({index:current,paused:userPaused,remaining:Math.max(0,nextAt-Date.now()),hold:Math.max(0,manualHoldUntil-Date.now())});
  section.adaptiveRestore=(state)=>{if(destroyed||!state||typeof state!=="object")return;userPaused=state.paused===true;reflectPause();const index=Number.isInteger(state.index)?state.index:0;if(index>=0&&index<slides.length){reflect(index,true);}nextAt=Date.now()+(Number.isFinite(state.remaining)?Math.max(0,Math.min(state.remaining,data.autoplayMs)):data.autoplayMs);manualHoldUntil=Date.now()+(Number.isFinite(state.hold)?Math.max(0,Math.min(state.hold,data.interactionHoldMs)):0);};
  return {
    section,show,
    showEvent(eventId) {
      if(destroyed || calendarIndex<0)return false;
      if(current!==calendarIndex)show(calendarIndex,true);else holdForReading();
      return calendar.showEvent?.(eventId) ?? false;
    },
    destroy() {
      if(destroyed)return;
      destroyed = true;
      globalThis.clearInterval(timer);
      observer?.disconnect();
      section.removeEventListener("pointerenter",pointerEntered);
      section.removeEventListener("pointerleave",pointerLeft);
      document.removeEventListener?.("visibilitychange",visibilityChanged);
      instances.forEach((instance) => instance.destroy?.());
    }
  };
}
