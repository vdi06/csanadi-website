import {makePagePoints} from "../shared/js/components/page-points.js?v=5.9.123";
import { collectionView, relatedView, openContentDialog, articleGuide, pageContext125 } from "../shared/js/content-expansion.js?v=5.9.123";
import { element } from "../shared/js/dom.js?v=5.9.123";
import { getMenuPage } from "../shared/js/menu-data.js?v=5.9.123";

const css = (name) => `mobile-page-${name}`;
const {details:pointDetails,point:item}=makePagePoints(css);
function mobileGroup(group, kind) {
  const title = element("h3", { className:css("card-group-title"), text:group.title, attributes:{"data-section-key":group.sectionId,"data-section-alias":group.sectionAlias} });
  const section = element("section", { className:css("card-group") }, title);
  if (kind === "accordion") {
    section.className += " accordion";
    for (const point of group.points) section.append(element("details", {
      className:`${css("accordion-item")} accordion-item`
    }, element("summary", { className:"accordion-button accordion-header", text:point.title }),
      element("div", { className:"accordion-body" },pointDetails(point))));
  } else if (kind === "table") {
    // Telefonon az időadatok kártyás sorok, így nincs vízszintes görgetés.
    section.append(element("dl", { className:css("time-list") },
      ...group.points.flatMap((point) => [
        element("dt", { text:point.title }),
        element("dd", { text:point.details.join(" · ") })
      ])));
  } else if (kind === "badges") {
    section.append(element("div", { className:css("badge-list") },
      ...group.points.map((point) => element("div", { className:css("badge-entry") },
        element("span", { className:"badge theme-secondary rounded-pill", text:point.title }),
        element("p", { text:point.details.join(" ") })))));
  } else {
    const numbered = kind === "steps" || kind === "timeline";
    const className = `${css("card-points")}${numbered ? " list-group list-group-numbered" : ""}` +
      (kind === "timeline" ? ` ${css("timeline")}` : "");
    section.append(element(numbered ? "ol" : "ul", { className },...group.points.map(item)));
  }
  return section;
}
function galleryImages(config, category) {
  const slides = config.home.desktopHero.slides.filter((slide) => slide.pageId === category);
  if (!slides.length) return null;
  return element("div", { className:css("gallery-grid") }, ...slides.map((slide) =>
    element("figure", { className:css("gallery-item") },
      element("img", { attributes:{
        src:`./shared/assets/media/web/desktop-hero/${slide.file}`,
        alt:slide.title, loading:"lazy", decoding:"async", width:1672, height:941
      } }),
      element("figcaption", { text:slide.title }))));
}
export function mobileCard(card, config, page) {
  const kind=card.kind||"card";
  const views=[],navigationGroups=[];
  for(const group of card.groups){
    const groupIndex=views.length;navigationGroups.push({group,groupIndex});
    for(let n=0;n<group.points.length;n+=2){
      const chunk={...group,points:group.points.slice(n,n+2)};
      views.push(()=>element("div",{className:"content-card-view"},n===0?element("p",{text:card.summary}):null,mobileGroup(chunk,kind==="accordion"?"list":kind)));
    }
  }
  if(kind==="gallery"&&page.galleryCategory)views.push(()=>galleryImages(config,page.galleryCategory)||element("p",{text:"Jelenleg nincs kép."}));
  const button=element("button",{className:"content-tile mobile-compact-panel",attributes:{type:"button","aria-haspopup":"dialog"}},element("span",{className:"content-kicker",text:kind==="timeline"?"Idővonal":kind==="steps"?"Útmutató":kind==="table"?"Adatok":"Tudnivalók"}),element("strong",{text:card.title}),element("span",{className:"content-tile-summary",text:card.summary}),element("span",{className:"content-tile-arrow",text:"Részletek"}));
  button.addEventListener("click",()=>{if(button.isConnected&&!button.disabled)openContentDialog({title:card.title,views,trigger:button});});
  const groupLinks=navigationGroups.filter(({group})=>group.sectionId).map(({group,groupIndex})=>{const target=element("span",{text:group.title,attributes:{hidden:"", "data-mobile-group-section":"", "data-section-key":group.sectionId,"data-section-alias":group.sectionAlias}});target.openNavigationSection=()=>{if(target.isConnected&&button.isConnected&&!button.disabled)openContentDialog({title:card.title,views,trigger:button,initialIndex:groupIndex});};return target;});
  // Az azonnal fontos hivatalos közlések maradjanak láthatók, ne csak a részletekben.
  return element("section",{className:`${css("card")} mobile-compact-card ${kind==="alert"?"is-important":""}`},element("h2",{className:"visually-hidden",text:card.title,attributes:{"data-section-key":card.sectionId,"data-section-alias":card.sectionAlias}}),...groupLinks,button,kind==="alert"?element("p",{className:"content-important",text:card.groups.flatMap(g=>g.points.flatMap(p=>p.details)).join(" ")}):null);
}

/** Mobilos, külön szerkesztett és reszponzív komponensváltozat. */
export function createMobilePage(config, id, { hideHeading = false, hideIntro = false, hideCards = false, extraContent = null } = {}) {
  const page = getMenuPage(config,id);
  if (!page) throw new Error("Ismeretlen mobilos oldalazonosító.");
  const cards=hideCards?[]:page.items.map(card=>mobileCard(card,config,page));
  const guide=hideCards?null:articleGuide(cards,page.items,"mobile");
  return element("article", { className:css("preview") },
    ...(hideHeading ? [] : [element("h1", { className:css("title"), text:page.title,
      attributes:{tabindex:"-1"} })]),
    ...(hideIntro ? [] : [element("p", { className:css("intro"), text:page.intro })]),
    pageContext125(config,id,page,cards,"mobile"),
    ...(extraContent ? [extraContent] : []),
    ...(page.collectionId ? [collectionView(config,page.collectionId,"mobile")] : []),
    ...(guide ? [guide] : []),
    ...(hideCards ? [] : [element("div", { className:`${css("cards")} row` },
      ...cards)]) );
}
