import { createHomeDataStrip } from "../shared/js/home-data-strip.js?v=5.9.136";
import { activityView } from "../shared/js/page-activities.js?v=5.9.136";
import { relatedView, practicalView } from "../shared/js/content-expansion.js?v=5.9.136";
import { installMobilePanelDialogs } from "../shared/js/content-expansion.js?v=5.9.136";
import { centerRouteKind, routeModuleKeys } from "../shared/js/feature-centers-data.js?v=5.9.136";
import { element } from "../shared/js/dom.js?v=5.9.136";
import { mountGate } from "../shared/js/gate.js?v=5.9.136";
import { makeFooter } from "../shared/js/footer.js?v=5.9.136";
import { makeMobileHeader } from "./header.js?v=5.9.136";
import { createMobilePage } from "./page.js?v=5.9.136";

// Only a requested route imports its specialist modules. Retain resolved modules for later navigation.
const loaded=Object.create(null), pending=new Map();
const loaders={hero:()=>import("./story.js?v=5.9.136"),successes:()=>import("./successes.js?v=5.9.136"),calendar:()=>import("./calendar.js?v=5.9.136"),carousel:()=>import("../shared/js/home-carousel.js?v=5.9.136"),news:()=>import("../shared/js/news-page.js?v=5.9.136"),centers:()=>import("./centers.js?v=5.9.136"),information:()=>import("./information.js?v=5.9.136"),gallery:()=>import("./gallery.js?v=5.9.136"),timetable:()=>import("./timetable.js?v=5.9.136"),documents:()=>import("./documents.js?v=5.9.136"),admissions:()=>import("./admissions.js?v=5.9.136")};
export async function prepareRoute(page){await Promise.all(routeModuleKeys(page).map(key=>{
if(!pending.has(key))pending.set(key,loaders[key]().then(module=>{Object.assign(loaded,module);}).catch(error=>{pending.delete(key);throw error;}));
return pending.get(key);
}));}

/** Önálló mobilos nézet: saját fejléc, JSON-vázlatos aloldal és kompakt lábléc. */
export function mount(root, config, page, enterGate=()=>{location.hash=config.routes.home;}, presentation="mobile") {
const platformRoot = element("div", { className: presentation === "tablet" ? "mobile-app tablet-app" : "mobile-app" });
root.replaceChildren(platformRoot);
if (page === "gate") {
return mountGate(platformRoot, config, "mobile", enterGate);
}
const {createMobileStory,createMobileSuccesses,createMobileCalendar,createHomeCarousel,createNewsArchivePage,createMobileFeatureCenter,createMobileInformation,createMobileMedia,createMobileTimetable,createMobileDocuments,createMobileAdmissions,createMobileAdmissionLinks}=loaded;
let disposed=false;
const cleanups=[];
const own=value=>{if(value?.destroy)cleanups.push(()=>value.destroy());return value;};
const dispose=()=>{if(disposed)return;disposed=true;let error;for(const cleanup of cleanups.splice(0).reverse()){try{cleanup();}catch(e){error??=e;}}if(error)throw error;};
try {
const home = element("div", { className: "mobile-home" });
const mobileHeader = own(makeMobileHeader(config, home, presentation));
const mobileFooter = own(makeFooter(config, "mobile"));
const main = element("main", { className: "mobile-main", attributes: { id: "content", tabindex: "-1" } });
if(page.startsWith("page:")){
const id=page.slice(5);main.dataset.campus94=id==='school-staff'?'people':id==='sports-gallery'?'media':id==='information-documents'||id==='admission-documents'?'documents':id==='news-calendar'?'events':id.startsWith('news-')?'news':id.startsWith('sports-')?'sport':id.startsWith('admission-')||id.startsWith('education-')?'education':id.startsWith('information-')?'information':'institution';
}
const skipLink = element("a", { className: "skip-to-content", text: config.home.header.skipLinkLabel,
attributes: { href: "#content" } });
skipLink.addEventListener("click", (event) => {
event.preventDefault();
if(disposed||!main.isConnected)return;
main.focus({ preventScroll:true });
main.scrollIntoView?.({ block:"start", behavior:"instant" });
});
const story = own(page === "home" ? createMobileStory(config, presentation) : null);
const isNewsPage = ["page:news-latest","page:news-announcements","page:news-archive"].includes(page);
const newsId = page.slice(5);
const storyId = /^#\/oldal\/(?:news-latest|news-announcements|news-archive)\/hir\/([a-z0-9-]+)$/.exec(location.hash)?.[1];
const newsPage = own(isNewsPage ? createNewsArchivePage(config, newsId, "mobile", storyId) : null);
const isCalendarPage = page === "page:news-calendar";
const fullCalendar = own(isCalendarPage ? createMobileCalendar(config) : null);
const isInformation = page === "page:information-daily";
const infoCenter = own(isInformation ? createMobileInformation(config) : null);
const isMediaPage = page === "page:sports-gallery";
const mediaCenter = own(isMediaPage ? createMobileMedia(config) : null);
const isTimetable = page === "page:information-timetable";
const timetableCenter = own(isTimetable ? createMobileTimetable(config) : null);
const isDocuments = page === "page:information-documents";
const documentsCenter = own(isDocuments ? createMobileDocuments(config) : null);
const admissionPageId = page.startsWith("page:admission-") ? page.slice(5) : null;
const isAdmissionHub = ["admission-guide","admission-deadlines","admission-primary","admission-secondary"].includes(admissionPageId);
const admissionsCenter = own(isAdmissionHub ? createMobileAdmissions(config, admissionPageId) : null);
const admissionLinks = admissionPageId && !isAdmissionHub ? createMobileAdmissionLinks(config) : null;
const featurePageId = page.startsWith("page:") ? page.slice(5) : "";
const featureKind = centerRouteKind(featurePageId);
const featureCenter = own(featureKind ? createMobileFeatureCenter(config,featureKind,featurePageId) : null);
const isArchive = page === "page:sports-results";
const successes = own(story || isArchive ? createMobileSuccesses(config, { archive:isArchive }) : null);
const carousel = own(story ? createHomeCarousel(config,successes.section,
(onInteract) => createMobileCalendar(config,onInteract),"mobile") : null);
if (story) {
main.append(story.track, carousel.section);
if(presentation === "tablet") {
const strip = createHomeDataStrip(config,"mobile");
if(strip) {strip.classList.add("tablet102-data");main.insertBefore(strip,carousel.section);}
main.classList.add("tablet102-home-main");
}
}
else if (isArchive) main.append(successes.section,
createMobilePage(config, "sports-results", { hideHeading:true }));
else if (featureCenter) main.append(createMobilePage(config,featurePageId,{hideCards:true,hideIntro:true}),featureCenter.section);
else if (isInformation) main.append(createMobilePage(config, "information-daily", {hideCards:true}), infoCenter.section);
else if (isMediaPage) main.append(createMobilePage(config, "sports-gallery", {hideCards:true}), mediaCenter.section);
else if (isTimetable) main.append(createMobilePage(config, "information-timetable", {hideCards:true}), timetableCenter.section);
else if (isDocuments) main.append(createMobilePage(config, "information-documents", {hideCards:true,hideIntro:true}), documentsCenter.section);
else if (isCalendarPage) main.append(createMobilePage(config, "news-calendar", {hideCards:true}), fullCalendar.section);
else if (isAdmissionHub) main.append(createMobilePage(config, admissionPageId, {hideCards:true}), admissionsCenter.section);
else if (admissionLinks) main.append(createMobilePage(config, admissionPageId, {extraContent:admissionLinks}));
else if (isNewsPage) main.append(createMobilePage(config, newsId, {hideCards:true}), newsPage.section);
else if (page.startsWith("page:")) main.append(createMobilePage(config, page.slice(5)));
if(page.startsWith("page:")) {
const activity=activityView(config,page.slice(5),"mobile"),note=practicalView(config,page.slice(5)),related=relatedView(config,page.slice(5));
if(activity){const article=main.querySelector("article.mobile-page-preview"); const cards=article?.querySelector(".mobile-page-cards"); if(cards) article.insertBefore(activity,cards); else main.append(activity); }
if(note)main.append(note); if(related)main.append(related);
}
if (story && presentation !== "tablet") { const strip = createHomeDataStrip(config,"mobile"); if (strip) mobileFooter.footer.querySelector(".footer-inner").prepend(strip); }
home.append(skipLink, mobileHeader.header,
...(successes ? [successes.overlay] : []),
main,
mobileFooter.footer);
platformRoot.replaceChildren(home);
const removePanelDialogs=installMobilePanelDialogs(main);
cleanups.push(removePanelDialogs);
story?.updateScroll();
const successId = /^#\/kezdolap\/sportsiker\/([a-z0-9-]+)$/.exec(location.hash)?.[1];
const archiveId = /^#\/oldal\/sports-results\/sportsiker\/([a-z0-9-]+)$/.exec(location.hash)?.[1];
const noticeId = /^#\/kezdolap\/tajekoztatas\/([a-z0-9-]+)$/.exec(location.hash)?.[1];
const eventId = /^#\/kezdolap\/esemeny\/([a-z0-9-]+)$/.exec(location.hash)?.[1];
if (successId) successes?.openById(successId);
if (archiveId) successes?.openById(archiveId);
if (noticeId) mobileFooter.openById(noticeId);
if (eventId) carousel?.showEvent(eventId);
const pageEventId = /^#\/oldal\/news-calendar\/esemeny\/([a-z0-9-]+)$/.exec(location.hash)?.[1];
if (pageEventId) fullCalendar?.showEvent(pageEventId);
if (storyId) newsPage?.showStory(storyId);
return dispose;
}catch(error){try{dispose();}catch(cleanupError){console.warn("[Csanádi] Nézet lezárási hiba.",cleanupError);}throw error;}
}
