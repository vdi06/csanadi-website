import {tabletPanorama} from "../tablet/components/navigation.js?v=5.9";
import {visibleMenu,menuRouteState,markMenuRoute} from '../shared/js/data/hub-router.js?v=5.9';
import { element } from "../shared/js/dom.js?v=5.9";
import { trapTab } from "../shared/js/focus.js?v=5.9";
import { isolateModal } from "../shared/js/modal.js?v=5.9";
import { menuPageHref } from "../shared/js/menu-data.js?v=5.9";

/** Mobilos iránytű: kizárólag főpontok és egyetlen almenürács. */
export function createMobileMenu(config, trigger, beforeOpen = () => {}, presentation = "mobile") {
  const data = visibleMenu(config);
  const tablet = presentation === "tablet";
  const crest = element("img", { className:"mobile-compass-crest-image",
    attributes: { src:tablet?(config.site.headerCrest||config.site.crest):config.site.crest, alt:config.site.crestAlt, width:512, height:512 } });
  const centerButton = element("button", { className:"mobile-compass-center",
    attributes: { type:"button", "aria-label":data.closeLabel, title:data.closeLabel } }, crest);
  const homeLink = element("a", { className:"mobile-compass-home", text:data.homeGlyph,
    attributes: { href:config.routes.home, "aria-label":data.homeLabel } });
  const compass = tablet ? null : element("nav", { className:"mobile-compass-stage",
    attributes: { "aria-label":data.categoryLabel } },
    element("span", { className:"mobile-compass-arc mobile-compass-arc-upper",
      attributes: { "aria-hidden":"true" } }),
    element("span", { className:"mobile-compass-arc mobile-compass-arc-lower",
      attributes: { "aria-hidden":"true" } }),
    element("div", { className:"mobile-compass-center-group" }, centerButton, homeLink));

  const panorama = tablet ? tabletPanorama(config,data,centerButton,homeLink) : null;
  const stage = panorama?.stage || compass;
  const subHeading = element("h3", { className:"mobile-compass-grid-heading" });
  const subGrid = element("div", { className:"mobile-compass-sub-grid" });
  const subSection = element("section", { className:"mobile-compass-sub-section",
    attributes: { id:"mobile-compass-submenu", "aria-label":data.sectionsLabel } },
    subHeading, subGrid);
  subSection.hidden = true;

  let currentRoot = -1;
  let secondControls = [];
  let previousOverflow;
  let destroyed = false;
  let releaseIsolation = () => {};
  const live=()=>!destroyed&&!overlay.hidden&&overlay.isConnected;
  const guardLink=link=>{link.addEventListener("click",event=>{if(!live()||!overlay.contains(link)){event.preventDefault();event.stopPropagation();}});return link;};
  guardLink(homeLink);

  function clearRoot() {
    currentRoot = -1;
    rootButtons.forEach((button) => {
      button.classList.remove("is-selected");
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-pressed", "false");
    });
    subSection.hidden = true;
    subGrid.replaceChildren();
    secondControls = [];
  }
  function selectRoot(index) {
    if(!live()||!Number.isInteger(index)||!rootButtons[index])return;
    if (currentRoot === index) { clearRoot(); return; }
    clearRoot();
    currentRoot = index;
    const selected = data.items[index];
    rootButtons[index].classList.add("is-selected");
    rootButtons[index].setAttribute("aria-expanded", "true");
    rootButtons[index].setAttribute("aria-pressed", "true");
    subHeading.textContent = selected.label;
    secondControls = (selected.children || []).map((child) =>
      guardLink(element("a", { className:"mobile-compass-grid-item mobile-compass-grid-target",
        text:child.label, attributes: { href:child.href || menuPageHref(child.id) } })));
    const here=menuRouteState(config,location.hash).here;
    for(const [i,node] of secondControls.entries()){const id=selected.children[i].id;markMenuRoute(node,here?.page.id===id?(here.current.id===id?"page":"location"):null);}
    subGrid.replaceChildren(...secondControls);
    if(tablet)subGrid.getAnimations?.().forEach(a=>a.cancel());
    subSection.hidden = secondControls.length === 0;
    if(tablet&&!subSection.hidden&&document.documentElement.dataset.layoutMotion!=="reduced"&&!matchMedia("(prefers-reduced-motion: reduce)").matches)subGrid.animate?.([{opacity:0.65},{opacity:1}],{duration:180,easing:"ease-out"});
  }

  const rootButtons = data.items.map((item, index) => {
    const button = element("button", { className:tablet?"tablet-panorama-node":"mobile-compass-node",
      attributes: { type:"button", "aria-label":item.label,
        "aria-controls":"mobile-compass-submenu", "aria-expanded":"false", "aria-pressed":"false" } },
      element("span", { className:"mobile-compass-number", text:String(index + 1).padStart(2,"0"),
        attributes: { "aria-hidden":"true" } }),
      element("span", { className:"mobile-compass-label", text:item.label }));
    button.dataset.sector = String(index + 1);
    button.addEventListener("click", () => selectRoot(index));
    stage.append(button);
    return button;
  });

  // Tablet: a horizontal touch gesture changes the active category once;
  // vertical scrolling and ordinary button taps retain their native behavior.
  let touch=null,suppressUntil=0;
  if(tablet){
    stage.addEventListener('pointerdown',e=>{if(!live())return;suppressUntil=0;touch=null;if(e.pointerType==='touch'&&e.isPrimary)touch={id:e.pointerId,x:e.clientX,y:e.clientY};});
    stage.addEventListener('pointercancel',()=>{touch=null;});
    stage.addEventListener('pointerup',e=>{if(!live()){touch=null;return;}if(!touch||e.pointerId!==touch.id)return;const dx=e.clientX-touch.x,dy=e.clientY-touch.y;touch=null;if(Math.abs(dx)<55||Math.abs(dx)<1.5*Math.abs(dy))return;const start=currentRoot<0?(dx<0?-1:0):currentRoot;selectRoot((start+(dx<0?1:-1)+rootButtons.length)%rootButtons.length);suppressUntil=performance.now()+400;});
    stage.addEventListener('click',e=>{if(live()&&e.detail!==0&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();suppressUntil=0;}},true);
  }

  const routeStatus = element("p", { className:"menu-current-location", attributes:{"role":"status"} });
  const dialog = element("section", { className:tablet?"mobile-menu-dialog tablet-panorama-dialog":"mobile-menu-dialog", attributes: {
    role:"dialog", "aria-modal":"true", "aria-label":data.title
  } }, element("h2", { className:"mobile-menu-title", text:data.title }),
  routeStatus, panorama?.top, stage, subSection);
  const backdrop = element("div", { className:"mobile-menu-backdrop",
    attributes: { "aria-hidden":"true" } });
  const overlay = element("div", { className:"mobile-menu-overlay",
    attributes: { id:"mobile-main-menu" } }, backdrop, dialog);
  overlay.hidden = true;

  function syncCurrentRoute() {
    if(!live())return;
    const state=menuRouteState(config,location.hash),here=state.here;
    routeStatus.textContent=state.label;
    routeStatus.hidden=!state.label;
    markMenuRoute(homeLink,state.home?"page":null);
    const active=data.items.findIndex(g=>g.id===here?.group.id);
    rootButtons.forEach((button,index)=>markMenuRoute(button,index===active?"location":null));
    if(currentRoot!==active){clearRoot();if(active>=0)selectRoot(active);}
    else if(active>=0){
      for(const [i,node] of secondControls.entries()){const id=data.items[active].children[i].id;markMenuRoute(node,here?.page.id===id?(here.current.id===id?"page":"location"):null);}
    }
  }

  function close(restoreFocus = true) {
    if (overlay.hidden) return;
    overlay.hidden = true;
    touch=null;suppressUntil=0;subGrid.getAnimations?.().forEach(a=>a.cancel());
    window.removeEventListener("hashchange",syncCurrentRoute);
    releaseIsolation();
    releaseIsolation = () => {};
    clearRoot();
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-label", config.home.header.menuOpenLabel);
    if (document.body) document.body.style.overflow = previousOverflow || "";
    if (restoreFocus && trigger.isConnected && !trigger.closest?.('[hidden],[inert],[aria-hidden="true"]')) trigger.focus({ preventScroll:true });
  }
  function open() {
    if (destroyed || !overlay.hidden || !overlay.isConnected || !trigger.isConnected) return;
    beforeOpen();
    if (destroyed || !overlay.hidden || !overlay.isConnected || !trigger.isConnected) return;
    previousOverflow = document.body?.style.overflow;
    if (document.body) document.body.style.overflow = "hidden";
    overlay.hidden = false;
    releaseIsolation = isolateModal(overlay);
    clearRoot();
    trigger.setAttribute("aria-expanded", "true");
    trigger.setAttribute("aria-label", config.home.header.menuCloseLabel);
    syncCurrentRoute();
    // Újranyitáskor az aktuális oldal jelzése legyen a látható területen.
    dialog.scrollTop = 0;
    window.addEventListener("hashchange",syncCurrentRoute);
    centerButton.focus({ preventScroll:true });
  }
  const toggle = () => { if (!destroyed) overlay.hidden ? open() : close(); };
  trigger.addEventListener("click", toggle);
  centerButton.addEventListener("click", () => close());
  dialog.addEventListener("keydown", (event) => {
    if(!live())return;
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    if(tablet&&rootButtons.includes(document.activeElement)&&["ArrowLeft","ArrowRight","Home","End"].includes(event.key)){event.preventDefault();const i=rootButtons.indexOf(document.activeElement);rootButtons[event.key==="Home"?0:event.key==="End"?rootButtons.length-1:(i+(event.key==="ArrowLeft"?-1:1)+rootButtons.length)%rootButtons.length].focus();return;}
    trapTab(event, [centerButton, homeLink, ...rootButtons, ...secondControls]);
  });
  overlay.addEventListener("click", (event) => {
    if(!live()){if(event.target.closest?.("a[href]"))event.preventDefault();return;}
    if (event.target === backdrop || event.target === overlay) { close(); return; }
    const link = event.target.closest?.("a[href]");
    if (!link || !overlay.contains(link) || event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const destination = link.getAttribute("href");
    if (destination?.startsWith("#/")) {
      event.preventDefault();
      const unchanged = location.hash === destination;
      location.hash = destination;
      close(unchanged);
      return;
    }
    close();
  });
  return { overlay, close, destroy: () => { if (destroyed) return; destroyed = true; trigger.removeEventListener("click", toggle); close(false); } };
}
