import {visibleMenu,menuRouteState,markMenuRoute} from '../shared/js/data/hub-router.js?v=5.9';
import { element } from "../shared/js/dom.js?v=5.9";
import { trapTab } from "../shared/js/focus.js?v=5.9";
import { isolateModal } from "../shared/js/modal.js?v=5.9";
import { menuPageHref } from "../shared/js/menu-data.js?v=5.9";

/** Asztali kétgyűrűs menü: az almenük valós, JSON-vázlatos belső oldalakra visznek. */
export function createDesktopMenu(config, trigger, beforeOpen = () => {}) {
  const data = visibleMenu(config);
  const crest = element("img", { className: "desktop-wheel-crest", attributes: {
    src: config.site.crest, alt: config.site.crestAlt, width: 512, height: 512
  } });
  const centerButton = element("button", { className: "desktop-wheel-center",
    attributes: { type: "button", "aria-label": data.closeLabel } }, crest);
  const homeLink = element("a", { className: "desktop-wheel-home", text: data.homeGlyph,
    attributes: { href: config.routes.home, "aria-label": data.homeLabel } });
  const innerRing = element("nav", { className: "desktop-wheel-ring-main",
    attributes: { "aria-label": data.categoryLabel } });
  const outerRing = element("nav", { className: "desktop-wheel-ring-sub",
    attributes: { id: "desktop-wheel-outer-ring", "aria-label": data.sectionsLabel, "aria-live": "polite" } });
  outerRing.hidden = true;
  const stage = element("div", { className: "desktop-wheel-stage" },
    element("div", { className: "desktop-wheel-center-group" }, centerButton, homeLink),
    innerRing, outerRing);
  const routeStatus = element("p", { className:"menu-current-location", attributes:{"role":"status"} });
  const dialog = element("section", { className: "desktop-wheel-dialog", attributes: {
    role: "dialog", "aria-modal": "true", "aria-label": data.title
  } }, routeStatus, stage);
  const backdrop = element("div", { className: "desktop-wheel-backdrop", attributes: { "aria-hidden": "true" } });
  const overlay = element("div", { className: "desktop-wheel-overlay", attributes: {
    id: "desktop-main-menu"
  } }, backdrop, dialog);
  overlay.hidden = true;
  let rootIndex = -1;
  let secondControls = [];
  let previousOverflow;
  let destroyed = false;
  let openOrigin = trigger;
  let releaseIsolation = () => {};
  const live=()=>!destroyed&&!overlay.hidden&&overlay.isConnected;
  const guardLink=link=>{link.addEventListener("click",event=>{if(!live()||!overlay.contains(link)){event.preventDefault();event.stopPropagation();}});return link;};
  guardLink(homeLink);

  function itemNode(item, className) {
    return guardLink(element("a", { className, text: item.label,
      attributes: { href: item.href || menuPageHref(item.id) } }));
  }
  function clearSelection() {
    rootIndex = -1;
    for (const button of rootButtons) {
      button.classList.remove("is-selected");
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-expanded", "false");
    }
    secondControls = [];
    outerRing.replaceChildren();
    outerRing.hidden = true;
  }
  function selectRoot(index) {
    if(!live()||!Number.isInteger(index)||!rootButtons[index])return;
    // A kiválasztott főág újabb kattintásra összecsukódik;
    // másik főág választása az előző ág teljes tartalmát lecseréli.
    if (rootIndex === index) { clearSelection(); return; }
    rootIndex = index;
    const selected = data.items[index];
    for (const [i, button] of rootButtons.entries()) {
      if (i === index) button.classList.add("is-selected");
      else button.classList.remove("is-selected");
      button.setAttribute("aria-pressed", String(i === index));
      button.setAttribute("aria-expanded", String(i === index));
    }
    secondControls = [];
    outerRing.replaceChildren(...(selected.children || []).map((item, i, items) => {
      const node = itemNode(item, "desktop-wheel-sub-node");
      secondControls.push(node);
      const here=menuRouteState(config,location.hash).here;markMenuRoute(node,here?.page.id===item.id?(here.current.id===item.id?"page":"location"):null);
      // Minden külső gyűrűn pontosan 360/n szögköz: nincs aszimmetrikus ív.
      const angle = -90 + i * 360 / items.length;
      const radians = angle * Math.PI / 180;
      node.style.left = `${(50 + Math.cos(radians) * 40).toFixed(3)}%`;
      node.style.top = `${(50 + Math.sin(radians) * 40).toFixed(3)}%`;
      return node;
    }));
    outerRing.hidden = secondControls.length === 0;
  }

  const rootButtons = data.items.map((item, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI / data.items.length);
    const button = element("button", { className: "desktop-wheel-node", text: item.label,
      attributes: { type: "button", "aria-pressed": "false" } });
    button.style.left = `${(50 + Math.cos(angle) * 18).toFixed(3)}%`;
    button.style.top = `${(50 + Math.sin(angle) * 18).toFixed(3)}%`;
    button.setAttribute("aria-controls", "desktop-wheel-outer-ring");
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => selectRoot(index));
    innerRing.append(button);
    return button;
  });

  function syncCurrentRoute() {
    if(!live())return;
    const state=menuRouteState(config,location.hash),here=state.here;
    routeStatus.textContent=state.label;
    routeStatus.hidden=!state.label;
    markMenuRoute(homeLink,state.home?"page":null);
    const active=data.items.findIndex(g=>g.id===here?.group.id);
    rootButtons.forEach((button,index)=>markMenuRoute(button,index===active?"location":null));
    if(rootIndex!==active){clearSelection();if(active>=0)selectRoot(active);}
    else if(active>=0){
      for(const [i,node] of secondControls.entries()){const id=data.items[active].children[i].id;markMenuRoute(node,here?.page.id===id?(here.current.id===id?"page":"location"):null);}
    }
  }

  function close(restoreFocus = true) {
    if (overlay.hidden) return;
    overlay.hidden = true;
    window.removeEventListener("hashchange",syncCurrentRoute);
    releaseIsolation();
    releaseIsolation = () => {};
    clearSelection();
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-label", config.home.header.menuOpenLabel);
    if (openOrigin !== trigger) openOrigin.setAttribute("aria-expanded", "false");
    if (document.body) document.body.style.overflow = previousOverflow || "";
    const target=openOrigin.isConnected?openOrigin:trigger;
    if (restoreFocus && target.isConnected && !target.closest?.('[hidden],[inert],[aria-hidden="true"]')) target.focus({preventScroll:true});
    openOrigin = trigger;
  }
  function open(origin = trigger) {
    if (destroyed || !overlay.hidden || !overlay.isConnected || !trigger.isConnected) return;
    beforeOpen();
    if (destroyed || !overlay.hidden || !overlay.isConnected || !trigger.isConnected) return;
    openOrigin = origin;
    previousOverflow = document.body?.style.overflow;
    if (document.body) document.body.style.overflow = "hidden";
    overlay.hidden = false;
    releaseIsolation = isolateModal(overlay);
    trigger.setAttribute("aria-expanded", "true");
    trigger.setAttribute("aria-label", config.home.header.menuCloseLabel);
    if (openOrigin !== trigger) openOrigin.setAttribute("aria-expanded", "true");
    syncCurrentRoute();
    // Újranyitáskor az aktuális oldal jelzése legyen a látható területen.
    dialog.scrollTop = 0;
    window.addEventListener("hashchange",syncCurrentRoute);
    (rootButtons[Math.max(0, rootIndex)]||centerButton).focus({ preventScroll: true });
  }
  const toggle = () => { if (!destroyed) overlay.hidden ? open() : close(); };
  trigger.addEventListener("click", toggle);
  centerButton.addEventListener("click", () => close());
  dialog.addEventListener("keydown", (event) => {
    if(!live())return;
    if (event.key === "Escape") { event.preventDefault(); close(); }
    else trapTab(event, [centerButton, homeLink, ...rootButtons,
      ...secondControls]);
  });
  overlay.addEventListener("click", (event) => {
    if(!live()){if(event.target.closest?.("a[href]"))event.preventDefault();return;}
    if (event.target === backdrop || event.target === overlay) { close(); return; }
    const link = event.target.closest?.("a[href]");
    if (!link || !overlay.contains(link) || event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const destination = link.getAttribute("href");
    if (destination?.startsWith("#/")) {
      // A menü bezárásakor a link DOM-eleme eltűnik. Navigáljunk még előtte,
      // különben a böngésző eldobhatja a leválasztott <a> alapműveletét.
      event.preventDefault();
      const unchanged = location.hash === destination;
      location.hash = destination;
      close(unchanged);
      return;
    }
    close();
  });
  return { overlay, open, close, destroy: () => { if (destroyed) return; destroyed = true; trigger.removeEventListener("click", toggle); close(false); } };
}
