import {makeCalendarAgenda} from "../shared/js/components/calendar-agenda.js?v=5.9.104";
import { element } from "../shared/js/dom.js?v=5.9.104";
import { checkedCalendar, calendarEntries, schoolMonths, monthLabel } from "../shared/js/calendar-data.js?v=5.9.104";
import { makeCalendarMonth, makeCalendarWeek, createCalendarPopover, schoolWeeks, weekLabel, calendarStart } from "../shared/js/calendar-view.js?v=5.9.104";

export {calendarStart};

/** Asztalon: azonos adatú heti / havi / éves nézet; a hónapok 6 hetes, azonos rácsban. */
export function createDesktopCalendar(config,onInteract=()=>{}) {
  const calendar = checkedCalendar(config);
  const entries=calendarEntries(config).filter(e=>e.category!=="demo");
  const months=schoolMonths(calendar);
  const weeks=schoolWeeks(calendar);
  const popover=createCalendarPopover(config,"desktop",onInteract);
  let {monthIndex,weekIndex}=calendarStart(calendar);
  let mode="month",destroyed=false;
  let views=[];
  // A nézetváltás ne építse újra a teljes, 504 cellás éves naptárat.
  const monthCards = new Map();
  const weekCards = new Map();
  const getMonth = (month) => {
    if (!monthCards.has(month)) monthCards.set(month,makeCalendarMonth(config,entries,month,"desktop",popover));
    return monthCards.get(month);
  };
  const getWeek = (week) => {
    if (!weekCards.has(week)) weekCards.set(week,makeCalendarWeek(config,entries,week,"desktop",popover));
    return weekCards.get(week);
  };
  const host=element("div",{className:"desktop-calendar-display"});
  const range=element("span",{className:"calendar-range-label",attributes:{"aria-live":"polite"}});
  const previous=element("button",{className:"calendar-period-arrow",text:"‹",attributes:{type:"button","aria-label":calendar.monthPreviousLabel}});
  const next=element("button",{className:"calendar-period-arrow",text:"›",attributes:{type:"button","aria-label":calendar.monthNextLabel}});
  const period=element("div",{className:"calendar-period-navigation"},previous,range,next);
  const tabs=Object.entries(calendar.viewLabels).map(([view,label])=>element("button",{
    className:`calendar-view-tab${view===mode?" is-active":""}`,text:label,
    attributes:{type:"button","data-calendar-view":view,"aria-pressed":String(view===mode)}
  }));
  const modeBar=element("div",{className:"calendar-view-switch",attributes:{
    role:"group","aria-label":calendar.viewGroupLabel
  }},...tabs);
  const section=element("section",{className:"desktop-calendar-section school-calendar-section",attributes:{
    "aria-label":calendar.title
  }},element("div",{className:"desktop-calendar-inner"},
    element("div",{className:"desktop-calendar-heading"},
      element("span",{text:calendar.eyebrow}),element("h2",{text:calendar.title}),
      element("p",{text:calendar.intro}),
      element("p",{className:"school-calendar-hint",text:calendar.detailsHint})),
    element("div",{className:"calendar-toolbar"},modeBar,period),host));
  const agenda=makeCalendarAgenda(config,onInteract,"desktop");section.append(agenda);
  function render() {
    popover.close();
    tabs.forEach((tab)=>{
      const isSelected=tab.getAttribute("data-calendar-view")===mode;
      tab.setAttribute("aria-pressed",String(isSelected));
      tab.classList[isSelected?"add":"remove"]("is-active");
    });
    previous.hidden=mode==="year";next.hidden=mode==="year";
    if (mode==="year") {
      range.textContent=calendar.schoolYear;
      views=months.map(getMonth);
      host.replaceChildren(element("div",{className:"desktop-calendar-months"},...views.map((view)=>view.card)));
    } else if (mode==="month") {
      range.textContent=monthLabel(calendar,months[monthIndex]);
      views=[getMonth(months[monthIndex])];
      host.replaceChildren(element("div",{className:"desktop-calendar-focused-month"},views[0].card));
    } else {
      range.textContent=weekLabel(calendar,weeks[weekIndex]);
      views=[getWeek(weeks[weekIndex])];
      host.replaceChildren(element("div",{className:"desktop-calendar-focused-week"},views[0].card));
    }
    previous.disabled=mode==="month" ? monthIndex===0 : weekIndex===0;
    next.disabled=mode==="month" ? monthIndex===months.length-1 : weekIndex===weeks.length-1;
  }
  function changeMode(nextMode) {
    if(destroyed)return;
    if (!Object.hasOwn(calendar.viewLabels,nextMode)) return;
    onInteract();
    mode=nextMode;
    render();
  }
  function changePeriod(step) {
    if(destroyed)return;
    const nextIndex=(mode==="month"?monthIndex:weekIndex)+step;
    if (mode==="month" && nextIndex>=0 && nextIndex<months.length) monthIndex=nextIndex;
    else if (mode==="week" && nextIndex>=0 && nextIndex<weeks.length) weekIndex=nextIndex;
    else return;
    onInteract();render();
  }
  tabs.forEach((tab)=>tab.addEventListener("click",()=>changeMode(tab.getAttribute("data-calendar-view"))));
  previous.addEventListener("click",()=>changePeriod(-1));
  next.addEventListener("click",()=>changePeriod(1));
  section.dataset.adaptiveState="calendar";section.adaptiveCanSwitch=()=>mode!=="year";section.adaptiveSnapshot=()=>({mode,monthIndex,weekIndex,popover:popover.snapshot()});section.adaptiveRestore=state=>{if(destroyed||!state||!["week", "month", "year"].includes(state.mode)||!Number.isInteger(state.monthIndex)||state.monthIndex<0||state.monthIndex>=months.length||!Number.isInteger(state.weekIndex)||state.weekIndex<0||state.weekIndex>=weeks.length)return;mode=state.mode;monthIndex=state.monthIndex;weekIndex=state.weekIndex;render();if(state.popover?.date){const button=[...section.querySelectorAll("[data-calendar-date]")].find(b=>b.dataset.calendarDate===state.popover.date&&!b.disabled);if(button)popover.open(state.popover.date,button,entries,{focusDetails:state.popover.focus});}};
  render();
  return {
    section,closePopover:()=>popover.close(),isOpen:()=>popover.isOpen(),
    showEvent(id) {
      if(destroyed)return false;
      const event=entries.find((entry)=>entry.id===id);
      if (!event) return false;
      const targetMonth=months.indexOf(event.date.slice(0,7));
      if (targetMonth<0) return false;
      monthIndex=targetMonth;
      mode="month";
      render();
      const ok=views[0].openEvent(id);
      if (ok) views[0].card.scrollIntoView?.({block:"center",behavior:"instant"});
      return ok;
    },
    destroy() {if(destroyed)return;destroyed=true;agenda.destroyAgenda();popover.destroy();monthCards.clear();weekCards.clear();}
  };
}
