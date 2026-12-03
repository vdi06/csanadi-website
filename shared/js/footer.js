import {isISODate} from "./data/news-lifecycle.js?v=5.9";
import {fetchJSON} from "./data/json-transport.js?v=5.9";
import { element } from "./dom.js?v=5.9";
import { trapTab } from "./focus.js?v=5.9";
import { isolateModal } from "./modal.js?v=5.9";

/** Közös JSON-adatfolyam: a platformok csak a lábléc elrendezését stílusozzák.
 * Az adatok csak ellenőrzött, teljes válasz esetén cserélődnek le. */
export function validFooter(data, release) {
  if (!data || typeof release !== "string" || !/^\d+\.\d+$/.test(release)) return false;
  for (const name of ["brand", "year", "address", "email", "contactTitle",
    "versionLabel", "modalCloseLabel", "updatedLabel", "checkedLabel", "pendingLabel", "errorLabel"]) {
    if (typeof data[name] !== "string" || !data[name].trim() || data[name].length > 500) return false;
  }
  if ((data.pendingLabel.match(/\{seconds\}/g) || []).length !== 1) return false;
  if (!Number.isInteger(data.refreshSeconds) || data.refreshSeconds < 10 ||
    data.refreshSeconds > 600) return false;
  if (!isISODate(data.updatedAt)) return false;
  if (!Array.isArray(data.notices) || data.notices.length > 8) return false;
  const ids = new Set();
  const glyphs = new Set();
  for (const notice of data.notices) {
    if (!notice || !/^[a-z0-9-]{1,40}$/.test(notice.id || "") || ids.has(notice.id) ||
      typeof notice.glyph !== "string" || !/^\p{Lu}$/u.test(notice.glyph) || glyphs.has(notice.glyph) ||
      typeof notice.title !== "string" || !notice.title.trim() || notice.title.length > 90 ||
      typeof notice.body !== "string" || !notice.body.trim() || notice.body.length > 1000) return false;
    ids.add(notice.id);
    glyphs.add(notice.glyph);
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email);
}

function setMeta(node,label,value) {
  node.replaceChildren(element("span",{className:"footer-meta-label",text:`${label}: `}),element("strong",{className:"footer-meta-value",text:value}));
}

function formatDate(iso) {
  const [year, month, day] = iso.split("-");
  return `${year}. ${month}. ${day}.`;
}

export function makeFooter(config, platform) {
  const first = config.home.footer;
  if (!validFooter(first, config.release)) throw new Error("Érvénytelen tájékoztatási JSON-adatok.");

  const brandLabel = element("span", { className: "footer-brand-label" });
  const brand = element("p", { className: "footer-brand" }, brandLabel);
  const contactTitle = element("h2");
  const address = element("p");
  const email = element("a");
  const notices = element("div", { className: "footer-notices" });
  const updated = element("p", { className: "footer-updated" });
  // Tíz másodpercenkénti háttérellenőrzést a képernyőolvasó ne mondja be újra.
  const checked = element("p", { className: "footer-checked" });
  const version = element("p", { className: "footer-version" });
  const modalTitle = element("h2", { className: "footer-modal-title",
    attributes: { id: `${platform}-footer-modal-title` } });
  const modalContent = element("p", { className: "footer-modal-content" });
  const modalClose = element("button", { className: "footer-modal-close",
    text: config.home.header.closeSymbol,
    attributes: { type: "button", "aria-label": first.modalCloseLabel } });
  const modalDialog = element("section", { className: "footer-modal-dialog",
    attributes: { role: "dialog", "aria-modal": "true",
      "aria-labelledby": `${platform}-footer-modal-title` } },
    modalClose, modalTitle, modalContent);
  const modalBackdrop = element("div", { className: "footer-modal-backdrop",
    attributes: { "aria-hidden": "true" } });
  const modal = element("div", { className: "footer-notice-modal" },
    modalBackdrop, modalDialog);
  modal.hidden = true;
  // Egységes, keret nélküli lábléc: a hitelesítési adatok a Csanádi elérhetőségei alatt.
  // Nincs második panel, dokumentumhivatkozás vagy mobil lapfül.
  const contactPanel = element("section", { className: "footer-contact",
    attributes: { "aria-label": first.contactTitle } },
    brand,
    element("div", { className: "footer-contact-main" }, contactTitle, address, email),
    element("div", { className: "footer-status", "attributes": { "aria-label": "Honlap frissítési adatai" } },
      updated, checked, version));
  const exit=element('button',{className:'footer-gate-exit',attributes:{type:'button','aria-label':'Kilépés a kapuhoz',title:'Kilépés a kapuhoz'}});
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 32 32');icon.setAttribute('aria-hidden','true');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.8');icon.setAttribute('stroke-linecap','round');icon.setAttribute('stroke-linejoin','round');
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M5 28V12a10 10 0 0 1 20 0v5 M5 28h12 M15 8v20 M19 22h11 M26 18l4 4-4 4');icon.append(path);exit.append(icon);exit.addEventListener('click',()=>{if(active&&exit.isConnected)location.replace(config.routes.gate);});
  brand.append(element("span", { className: "footer-brand-separator", text: "·", attributes: { "aria-hidden": "true" } }), exit);
  const footer = element("footer", { className: `${platform}-footer site-footer` },
    element("div", { className: "footer-inner" }, contactPanel), modal);
  let active = true;
  let pending = false;
  let requestController = null;
  let currentNoticeId = null;
  let currentTrigger = null;
  let noticeById = new Map();
  let triggerById = new Map();
  let previousOverflow;
  let releaseIsolation = () => {};

  function closeModal(restoreFocus = true, restoreRoute = true) {
    if (modal.hidden) return;
    const closingId = currentNoticeId;
    modal.hidden = true;
    releaseIsolation();
    releaseIsolation = () => {};
    currentNoticeId = null;
    if (document.body) document.body.style.overflow = previousOverflow || "";
    if (restoreFocus && currentTrigger?.isConnected) currentTrigger.focus({ preventScroll:true });
    currentTrigger = null;
    if (restoreRoute && closingId &&
      location.hash === `${config.routes.home}/tajekoztatas/${closingId}`) {
      location.hash = config.routes.home;
    }
  }
  function openModal(item, trigger) {
    if (!active || triggerById.get(item.id)!==trigger) return;
    currentNoticeId = item.id;
    currentTrigger = trigger;
    modalTitle.textContent = item.title;
    modalContent.textContent = item.body;
    if(modal.hidden){
      previousOverflow = document.body?.style.overflow;
      if (document.body) document.body.style.overflow = "hidden";
      modal.hidden = false;
      releaseIsolation = isolateModal(modal);
    }
    modalClose.focus({ preventScroll:true });
  }
  modalClose.addEventListener("click", () => closeModal());
  modalBackdrop.addEventListener("click", () => closeModal());
  modalDialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { event.preventDefault(); closeModal(); }
    else trapTab(event, [modalClose]);
  });

  function apply(data, release) {
    if (!validFooter(data, release)) return false;
    const nextNotices = new Map();
    const nextTriggers = new Map();
    const items = data.notices.map((item) => {
      const button = element("button", { className: "footer-notice-icon",
        text: item.glyph,
        attributes: { type: "button", "aria-label": item.title, title:item.title } });
      button.addEventListener("click", () => {if(button.isConnected)openModal(item, button);});
      nextNotices.set(item.id, item);
      nextTriggers.set(item.id, button);
      return button;
    });
    brandLabel.textContent = `${data.brand} · ${data.year}`;
    contactTitle.textContent = data.contactTitle;
    address.textContent = data.address;
    email.textContent = data.email;
    email.setAttribute("href", `mailto:${data.email}`);
    notices.replaceChildren(...items); // Az alsó külön tájékoztató ikonblokk megszűnt.
    noticeById = nextNotices;
    triggerById = nextTriggers;
    if (currentNoticeId) {
      const updatedNotice = noticeById.get(currentNoticeId);
      if (updatedNotice) {
        currentTrigger = triggerById.get(currentNoticeId);
        modalTitle.textContent = updatedNotice.title;
        modalContent.textContent = updatedNotice.body;
      } else closeModal(false);
    }
    modalClose.setAttribute("aria-label", data.modalCloseLabel);
    setMeta(updated,data.updatedLabel,formatDate(data.updatedAt));
    setMeta(version,data.versionLabel,release);
    return true;
  }
  apply(first, config.release);
  let appliedRelease = config.release;
  let appliedFooter = JSON.stringify(first);
  const refreshSeconds = first.refreshSeconds;
  checked.textContent = first.pendingLabel.replace("{seconds}", String(refreshSeconds));

  async function checkForUpdates() {
    if (!active || pending || document.visibilityState === "hidden") return false;
    void footer.querySelector(".footer-timeline")?.refreshTimeline?.();
    pending = true;
    requestController = new AbortController();
    const controller = requestController;
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const statusFile=config.contentExpansion?.footerManifest||"site.json";
      if(!['site.json','release-status.json'].includes(statusFile))throw Error('Ismeretlen láblécadat.');
      const readStatus=path=>fetchJSON(`./shared/data/${path}?footer=${Date.now()}`,{cache:'no-store',signal:controller.signal});
      let next;
      try{({data:next}=await readStatus(statusFile));}catch(e){if(statusFile==='site.json'||!/^HTTP \d+\b/.test(e.message))throw e;({data:next}=await readStatus('site.json'));}
      const nextFooter = next?.home?.footer;
      if (!active || controller.signal.aborted || !validFooter(nextFooter, next?.release)) throw new Error("Érvénytelen frissítés.");
      const nextSignature = JSON.stringify(nextFooter);
      if (next.release !== appliedRelease || nextSignature !== appliedFooter) {
        if (!apply(nextFooter, next.release)) throw new Error("Érvénytelen frissítés.");
        appliedRelease = next.release;
        appliedFooter = nextSignature;
      }
      const time = new Intl.DateTimeFormat("hu-HU", {
        timeZone: "Europe/Budapest", hour: "2-digit", minute: "2-digit"
      }).format(new Date());
      setMeta(checked,next.home.footer.checkedLabel,time);
      // Új programkiadásnál friss URL: a böngésző nem használhatja a régi HTML/JS-t.
      if (next.release !== config.release && window.location?.href &&
        typeof window.location.replace === "function") {
        const destination = new URL(window.location.href);
        if (destination.searchParams.get("v") !== next.release) {
          destination.searchParams.set("v", next.release);
          window.location.replace(destination.href);
        }
      }
      return true;
    } catch {
      if (active) checked.textContent = first.errorLabel;
      return false;
    } finally {
      clearTimeout(timeout);
      pending = false;
      requestController = null;
    }
  }
  // Első sikeres ellenőrzés már betöltéskor frissítse az időbélyeget.
  void checkForUpdates();
  const timer = setInterval(() => { void checkForUpdates(); }, refreshSeconds * 1000);
  const onVisibility = () => {
    if (document.visibilityState === "visible") void checkForUpdates();
  };
  document.addEventListener?.("visibilitychange", onVisibility);

  function destroy() {
    if(!active)return;active = false;
    footer.querySelector(".footer-timeline")?.destroyTimeline?.();
    closeModal(false, false);
    clearInterval(timer);
    requestController?.abort();
    document.removeEventListener?.("visibilitychange", onVisibility);
  }
  return { footer, destroy, checkForUpdates,
    openById: (id) => {
      if (!active) return false;
      const notice = noticeById.get(id);
      const trigger = triggerById.get(id);
      if (!notice || !trigger) return false;
      openModal(notice, trigger);
      return true;
    } };
}
