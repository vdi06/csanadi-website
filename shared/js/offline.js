import { element, crest } from "./dom.js?v=5.9.135";

/** Vészhelyzeti, JSON-tól független nézet. Csak a minimális tartalékfeliratok
 * élnek itt: a normál iskolai tartalom továbbra is kizárólag JSON-alapú. */
export function mountOffline(root, retry,config) {
  const retryButton = element("button", { className: "offline-retry",
    text: "Próbálkozás most", attributes: { type: "button" } });
  const status = element("p", { className: "offline-status",
    text: "Az automatikus újrapróbálás aktív.",
    attributes: { "aria-live": "polite" } });
  const recovery=element("a",{className:"offline-retry",text:"Kiadás és gyorsítótár ellenőrzése",attributes:{href:new URL("./helyreallitas.html",location.href).href}});
  const recoveryUrl=new URL(recovery.href);if(location.hash.startsWith("#/")&&location.hash.length<=2048)recoveryUrl.hash=location.hash;recovery.href=recoveryUrl.href;
  let checkingNow=false;
  retryButton.addEventListener("click", () => {if(!checkingNow&&retryButton.isConnected&&!retryButton.disabled)retry();});
  const reason = element("p", { className: "offline-note", attributes: { role: "status" } });
  const heading = element("h1", { className: "offline-title", text: "Átmeneti offline nézet",
    attributes: { tabindex: "-1" } });
  const screen = element("main", { className: "offline-screen" },
    element("section", { className: "offline-card", attributes: {
      "aria-labelledby": "offline-heading"
    } },
    element("div", { className: "offline-brand" },
      config?.site?crest(config,"offline-crest"):element("img", { className: "offline-crest", attributes: {src: "./shared/assets/media/logo/csanadi-crest-512.webp", alt: "Csanádi Sportiskola címere",width: "96", height: "96"} }),
      element("span", { text: "CSANÁDI SPORTISKOLA" })),
    element("div", { className: "offline-signal", text: "KAPCSOLAT-ELLENŐRZÉS" }),
    heading,
    element("p", { className: "offline-description",
      text: "A friss tartalom most nem tölthető be. Ennek oka lehet átmeneti kapcsolati hiba vagy hiányzó, illetve hibás weboldali állomány." }),
    element("p", { className: "offline-description offline-note",
      text: "A rendszer a háttérben ismét próbálkozik, és siker esetén automatikusan visszavált az eredeti oldalra." }),
    reason, element("div", { className: "offline-actions" }, retryButton, recovery, status)));
  heading.setAttribute("id", "offline-heading");
  root.replaceChildren(screen);
  heading.focus({ preventScroll:true });

  return {
    setReason(error) {
      if(!screen.isConnected)return;
      const message = String(error?.message ?? "");
      if(error?.code==="CSANADI_RELEASE_MISMATCH") {reason.textContent=`Kiadásütközés: az indítókód ${error.expected}, a tartalom ${error.actual}. Ellenőrizd a kiadást és a gyorsítótárat a fenti lehetőséggel.`;return;}
      reason.textContent = /^HTTP \d+/.test(message) ? `Egy szükséges állomány nem érhető el (${message}). Ellenőrizd a feltöltést (F12 – Hálózat / Network).` : /kiadás|verzió|paletta|JSON|konfiguráció/i.test(message) ? "A betöltött adatok ellenőrzése nem sikerült. Ellenőrizd, hogy minden fájl ugyanabból a kiadásból származik-e (F12 – Konzol / Console)." : "A részletes hiba a böngésző fejlesztői konzoljában (F12) olvasható.";
    },
    setChecking(checking) {
      if(!screen.isConnected)return;
      checkingNow=Boolean(checking);retryButton.disabled=checkingNow;
      retryButton.setAttribute("aria-busy",String(checkingNow));
      status.replaceChildren(...(checkingNow?[element("span",{className:"spinner-border spinner-sm",attributes:{"aria-hidden":"true"}}),element("span",{text:" Kapcsolat ellenőrzése folyamatban…"})]:[element("span",{text:"Az automatikus újrapróbálás aktív."})]));
    }
  };
}
