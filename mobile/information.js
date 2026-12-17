import { element } from "../shared/js/dom.js?v=5.9.143";
import { informationView, informationDateText, informationQuickLinks, informationFeed, informationBellRows } from "../shared/js/information-data.js?v=5.9.143";
const el=element;
export function createMobileInformation(config) {
const {info,date,events,news,schedule,quickLinks}=informationView(config);
const section=el("section",{className:"mobile-info-center",attributes:{"aria-label":"Iskolai információs központ"}},
el("header",{className:"mobile-info-head"},
el("p",{text:info.eyebrow}),
el("time",{attributes:{datetime:date},text:informationDateText(date,"mobileFull")})),
el("nav",{className:"mobile-info-shortcuts",attributes:{"aria-label":info.linksTitle}},
...informationQuickLinks(quickLinks)),
el("section",{className:"mobile-info-panel"},
el("h2",{text:info.eventsTitle}),
informationFeed(events,{kind:"event",style:"short",className:"mobile-info-feed",empty:"Jelenleg nincs további dátumos naptári esemény."}),
el("a",{className:"mobile-info-more",attributes:{href:"#/oldal/news-calendar"},text:"Teljes tanévi naptár"})),
el("details",{className:"mobile-info-bell-details"},
el("summary",{text:info.scheduleTitle}),
el("ol",{},...informationBellRows(schedule)),
el("p",{text:info.scheduleNote}),
el("a",{attributes:{href:"#/oldal/information-timetable"},text:"Csengetési rend részletesen"})),
el("section",{className:"mobile-info-panel"},
el("h2",{text:info.newsTitle}),
informationFeed(news,{kind:"news",style:"short",className:"mobile-info-feed",empty:"Jelenleg nincs közzétett hír."}),
el("a",{className:"mobile-info-more",attributes:{href:"#/oldal/news-latest"},text:"Hírek megnyitása"})));
return {section,destroy(){}};
}
