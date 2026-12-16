import { assignHeroImage } from "../shared/js/responsive-media.js?v=5.9.123";
import { reducedMotion } from "../shared/js/layout-controller.js?v=5.9.123";
import { crest, element } from "../shared/js/dom.js?v=5.9.123";
import { getMenuPage, menuPageHref } from "../shared/js/menu-data.js?v=5.9.123";

const clamp = (value) => Math.max(0, Math.min(1, value));
const mediaRoot = "./shared/assets/media/web/desktop-hero/";

/** Új sorrend minden órában: minden kép pontosan egyszer, a körök határán
 * sincs egymás utáni ismétlés. A tesztelhetőség miatt a sorsoló injektálható. */
export function shuffledHeroOrder(count, previous = -1, random = Math.random) {
  if (!Number.isInteger(count) || count < 2) throw new Error("Legalább két nyitókép szükséges.");
  const sequence = Array.from({ length: count }, (_, index) => index);
  for (let i = count - 1; i > 0; i--) {
    const draw=random();if(!Number.isFinite(draw))throw new RangeError("Érvénytelen véletlen érték.");
    const j = Math.max(0, Math.min(i, Math.floor(draw * (i + 1))));
    [sequence[i], sequence[j]] = [sequence[j], sequence[i]];
  }
  if (sequence[0] === previous) [sequence[0], sequence[1]] = [sequence[1], sequence[0]];
  return sequence;
}

/** Asztali nyitás: a fotó a következő szakaszig kitart, a címer csak a
 * ragadós nyitószakasz végére ér a fejlécbe. Mobilon ez a modul nincs betöltve. */
export function createDesktopHero(config, { openMenu, headerCrest, setCompact }) {
  const data = config.home.desktopHero;
  if (!Array.isArray(data?.slides) || data.slides.length < 2 ||
    !data.slides.every((slide) => /^[a-z0-9-]+\.webp$/.test(slide.file) &&
      getMenuPage(config, slide.pageId))) throw new Error("Érvénytelen asztali nyitókép-JSON.");

  const photo = element("img", { className: "desktop-hero-photo", attributes: {
    alt: "", decoding: "async", fetchpriority: "high", width: "1672", height: "941"
  } });
  const eyebrow = element("span", { className: "desktop-hero-story-eyebrow" });
  const storyTitle = element("strong", { className: "desktop-hero-story-title" });
  const story = element("a", { className: "desktop-hero-story" },
    element("span", { className: "desktop-hero-story-channel", text: data.newsLabel }),
    eyebrow, storyTitle);
  const previous = element("button", { className: "desktop-hero-arrow desktop-hero-arrow--prev", text: "‹",
    attributes: { type: "button", "aria-label": data.previousLabel } });
  const next = element("button", { className: "desktop-hero-arrow desktop-hero-arrow--next", text: "›",
    attributes: { type: "button", "aria-label": data.nextLabel } });
  const heroCrest = element("button", { className: "desktop-hero-crest", attributes: {
    type: "button", "aria-label": data.menuTitle,
    "aria-controls": "desktop-main-menu", "aria-expanded": "false"
  } }, crest(config, "desktop-hero-crest-image"));
  // A teljes intézménynév és a mottó már a fejlécben olvasható.
  // A nyitóképen nem ismételjük meg őket, de a főcím a felolvasóknak megmarad.
  const accessibleTitle = element("h1", {
    className: "desktop-hero-accessible-title", text: data.schoolTitle
  });
  const imageLayer = element("div", { className: "desktop-hero-image",
    attributes: { "aria-hidden": "true" } }, photo,
    element("div", { className: "desktop-hero-shade" }));
  const stage = element("div", { className: "desktop-hero-stage" },
    imageLayer, accessibleTitle, heroCrest, previous, next,
    element("div", { className: "desktop-hero-controls" }, story));
  const track = element("section", { className: "desktop-hero-track", attributes: {
    "aria-label": data.ariaLabel
  } },
    element("div", { className: "desktop-hero-after", attributes: { "aria-hidden": "true" } }),
    stage);
  let sequence = shuffledHeroOrder(data.slides.length);
  let position = 0;
  let activeIndex = sequence[position];
  let lastFolded = null;
  let lastCrestHidden = null;
  let scrollRatio = 0;
  let frame = null;
  let disposed = false;
  const failed = new Set();
  const foldingControls = [heroCrest, previous, next];

  function showSlide() {
    activeIndex = sequence[position];
    const slide = data.slides[activeIndex];
    photo.hidden = false;
    assignHeroImage(photo,mediaRoot,slide.file);
    eyebrow.textContent = slide.eyebrow;
    storyTitle.textContent = slide.title;
    story.setAttribute("href", menuPageHref(slide.pageId));
    story.setAttribute("aria-label", `${slide.title}. ${slide.summary}`);
  }
  function changeSlide(direction) {
    if (disposed) return;
    if (direction > 0) {
      position++;
      if (position === sequence.length) {
        sequence = shuffledHeroOrder(data.slides.length, activeIndex);
        position = 0;
      }
    } else position = (position - 1 + sequence.length) % sequence.length;
    showSlide();
  }
  photo.addEventListener("load", () => {if(!disposed)failed.delete(activeIndex);});
  photo.addEventListener("error", () => {
    if(disposed || photo.getAttribute("srcset")) return;
    failed.add(activeIndex);
    // Egy hibás képfájl miatt ne válasszunk újra már sikertelen képet.
    for (let step = 1; step < sequence.length; step++) {
      const candidate = (position + step) % sequence.length;
      if (!failed.has(sequence[candidate])) { position = candidate; showSlide(); return; }
    }
    photo.hidden = true;
  });
  previous.addEventListener("click", () => {if(!lastFolded)changeSlide(-1);});
  next.addEventListener("click", () => {if(!lastFolded)changeSlide(1);});
  heroCrest.addEventListener("click", () => {if(!disposed&&!lastCrestHidden)openMenu(heroCrest);});
  stage.addEventListener("keydown", (event) => {
    if (disposed || lastFolded || event.target?.closest?.("button,a")) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault(); changeSlide(event.key === "ArrowLeft" ? -1 : 1);
    }
  });

  const controls=stage.querySelector(".desktop-hero-controls");
  const measure=()=>{if(disposed)return;const h=controls.getBoundingClientRect().height;if(Number.isFinite(h)&&h>=0)stage.style.setProperty("--news-strip-height",`${h}px`);};
  const observer=typeof ResizeObserver==="function"?new ResizeObserver(measure):null;observer?.observe(controls);
  // A valódi ragadós szakasz magasságát mérjük, nem a teljes képernyőt.
  // Keskeny vagy alacsony nézetben a fejléc címerének eleve látszania kell,
  // de ettől a képlapozók és a hírsáv nem válhatnak inaktívvá.
  const foldLength = () => Math.max(0, track.offsetHeight - stage.offsetHeight);
  function updateScroll() {
    if (disposed) return;
    measure();
    const length = foldLength();
    const hasFold = getComputedStyle(stage).position === "sticky" && length > 0;
    const trackTop = track.getBoundingClientRect().top + (window.scrollY || 0);
    scrollRatio = hasFold ? clamp(((window.scrollY || 0) - trackTop) / length) : 0;
    // A felfelé mozgás eleinte lassú, és pontosan a ragadós szakasz végén ér célba.
    const progress = reducedMotion() ? (scrollRatio >= 1 ? 1 : 0)
      : scrollRatio * scrollRatio * scrollRatio;
    const bounds = stage.getBoundingClientRect?.() || { left:0, top:0,
      width:window.innerWidth || 1440, height:window.innerHeight || 900 };
    const target = headerCrest?.getBoundingClientRect?.() || { left:bounds.width/2 - 38,
      top:0, width:76, height:76 };
    const startX = bounds.width / 2;
    const startY = Math.max(0, bounds.height - controls.getBoundingClientRect().height) / 2;
    const targetX = target.left + target.width / 2 - bounds.left;
    const targetY = target.top + target.height / 2 - bounds.top;
    const moveX = (targetX - startX) * progress;
    const moveY = (targetY - startY) * progress;
    const sourceCrestWidth = heroCrest.offsetWidth || Math.min(234,
      Math.max(158, (window.innerWidth || 1100) * .16));
    const endScale = Math.min(1, target.width / sourceCrestWidth);
    stage.style.setProperty("--hero-crest-x", `${moveX.toFixed(2)}px`);
    stage.style.setProperty("--hero-crest-y", `${moveY.toFixed(2)}px`);
    stage.style.setProperty("--hero-crest-scale", String(1 + (endScale - 1) * progress));
    stage.style.setProperty("--hero-crest-opacity", String(clamp((1 - progress) / .045)));
    stage.style.setProperty("--hero-fold-opacity", String(clamp((1 - scrollRatio) / .35)));
    const folded = hasFold && scrollRatio >= .995;
    setCompact(!hasFold || folded);
    const crestHidden = !hasFold || folded;
    if (crestHidden !== lastCrestHidden || folded !== lastFolded) {
      const active = document.activeElement;
      if ((crestHidden && active === heroCrest) || (folded && (active === previous || active === next))) {
        headerCrest?.focus?.({preventScroll:true});
      }
      for (const control of foldingControls) {
        const hidden = control === heroCrest ? crestHidden : folded;
        control.setAttribute("tabindex", hidden ? "-1" : "0");
        control.setAttribute("aria-hidden", String(hidden));
      }
      // A hírsáv a nyitókép része marad, nem halványodik vagy tiltódik le.
      lastCrestHidden = crestHidden;
      lastFolded = folded;
    }
  }
  const onScroll = () => {
    if (frame !== null || disposed) return;
    frame = requestAnimationFrame(()=>{frame=null;updateScroll();});
  };
  window.addEventListener?.("scroll", onScroll, { passive: true });
  window.addEventListener?.("resize", onScroll, { passive: true });
  const intervalMs = Math.max(1000, Math.min(360000, Number(data.intervalMs) || 180000));
  const timer = setInterval(() => {
    if (!disposed && !reducedMotion() && document.visibilityState !== "hidden" &&
      !stage.contains?.(document.activeElement)) changeSlide(1);
  }, intervalMs);
  showSlide();
  updateScroll();
  return { track, updateScroll, destroy() {
    if(disposed)return;disposed = true;observer?.disconnect();
    if(frame!==null){cancelAnimationFrame(frame);frame=null;}
    clearInterval(timer);
    window.removeEventListener?.("scroll", onScroll);
    window.removeEventListener?.("resize", onScroll);
    setCompact(false);
  } };
}
