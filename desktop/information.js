import { element } from "../shared/js/dom.js?v=5.9.143";
import { informationView, informationDateText, informationQuickLinks, informationFeed, informationBellRows } from "../shared/js/information-data.js?v=5.9.143";
const el=element;
export function createDesktopInformation(config) {
const vm=informationView(config), {info,date,events,news,schedule,quickLinks}=vm;
const section=el("section",{className:"desktop-info-center",attributes:{"aria-label":"Iskolai információs központ"}},
el("div",{className:"desktop-info-head"},
el("div",{},el("p",{className:"desktop-info-overline",text:info.eyebrow}),
el("h2",{text:"Tudnivalók egy helyen"}),
el("p",{text:"Csengetés, következő események, közlemények és ügyintézési elérések."})),
el("div",{className:"desktop-info-today"},
el("span",{text:info.dateLabel}),
el("time",{attributes:{datetime:date},text:informationDateText(date)}))),
el("div",{className:"desktop-info-quick",attributes:{"aria-label":info.linksTitle}},
...informationQuickLinks(quickLinks,true)),
el("div",{className:"desktop-info-layout"},
el("section",{className:"desktop-info-panel desktop-info-schedule",attributes:{"aria-labelledby":"desktop-info-bells"}},
el("div",{className:"desktop-info-panel-heading"},
el("h2",{attributes:{id:"desktop-info-bells"},text:info.scheduleTitle}),
el("a",{attributes:{href:"#/oldal/information-timetable"},text:"Részletek"})),
el("ol",{className:"desktop-info-bell-grid"},...informationBellRows(schedule,true)),
el("p",{className:"desktop-info-disclaimer",text:info.scheduleNote})),
el("div",{className:"desktop-info-side"},
el("section",{className:"desktop-info-panel",attributes:{"aria-labelledby":"desktop-info-events"}},
el("div",{className:"desktop-info-panel-heading"},
el("h2",{attributes:{id:"desktop-info-events"},text:info.eventsTitle}),
el("a",{attributes:{href:"#/oldal/news-calendar"},text:"Teljes naptár"})),
informationFeed(events,{kind:"event",style:"full",className:"desktop-info-feed",empty:"Jelenleg nincs a naptárban további dátumos esemény."})),
el("section",{className:"desktop-info-panel",attributes:{"aria-labelledby":"desktop-info-news"}},
el("div",{className:"desktop-info-panel-heading"},
el("h2",{attributes:{id:"desktop-info-news"},text:info.newsTitle}),
el("a",{attributes:{href:"#/oldal/news-latest"},text:"Összes hír"})),
informationFeed(news,{kind:"news",style:"iso",className:"desktop-info-feed",empty:"Jelenleg nincs közzétett hír."})))));
return {section,destroy(){}};
}
