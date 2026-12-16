/** Közös, adatvezérelt tanévnaptár. A newsRef a már meglévő hírt használja. */
import {newsVisible,budapestDay} from "./data/news-lifecycle.js?v=5.9.138";
const isoPattern = /^\d{4}-\d{2}-\d{2}$/;

export function validDay(date) {
  if (typeof date !== "string" || !isoPattern.test(date)) return false;
  const time = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date;
}

function dayNumber(date) { return Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000); }
// Date.UTC a 0–99 közötti éveket 1900–1999-re értelmezné.
const utcDate=(year,month,day)=>{const d=new Date(0);d.setUTCFullYear(year,month,day);return d;};
const fromNumber=n=>new Date(n*86400000).toISOString().slice(0,10);
/** Bounded daily/weekly/monthly/yearly recurrence. Impossible month dates are skipped,
 * rather than drifting (31 Jan -> 31 Mar, leap day -> next leap year).
 * COUNT counts valid scheduled dates before exceptions, just like RFC 5545. */
export function recurringEvents(event,lastDay){
 const rule=event.recurrence;if(rule==null)return [event];
 const allowed=['frequency','interval','count','until','exceptions'];
 if(!validDay(event.date)||!validDay(lastDay)||event.endDate!=null&&(!validDay(event.endDate)||event.endDate<event.date)||typeof rule!=='object'||Array.isArray(rule)||Object.keys(rule).some(k=>!allowed.includes(k))||!['daily','weekly','monthly','yearly'].includes(rule.frequency)||!Number.isInteger(rule.interval??1)||(rule.interval??1)<1||(rule.interval??1)>366||(!rule.until&&rule.count==null)||rule.until!=null&&(!validDay(rule.until)||rule.until<event.date)||rule.count!=null&&(!Number.isInteger(rule.count)||rule.count<1||rule.count>366)||rule.exceptions!=null&&(!Array.isArray(rule.exceptions)||rule.exceptions.length>366||rule.exceptions.some(d=>!validDay(d)||d<event.date)))throw Error('Érvénytelen ismétlődés: '+event.id);
 const first=dayNumber(event.date),end=Math.min(dayNumber(lastDay),rule.until?dayNumber(rule.until):Infinity),duration=dayNumber(event.endDate??event.date)-first,occupiedDuration=dayNumber(eventLastDay(event))-first,interval=rule.interval??1,exceptions=new Set(rule.exceptions??[]),out=[];
 const [year,month,day]=event.date.split('-').map(Number);
 let scheduled=0;
 for(let i=0;scheduled<(rule.count??366);i++){
  let n;
  if(rule.frequency==='daily'||rule.frequency==='weekly')n=first+i*interval*(rule.frequency==='weekly'?7:1);
  else {
   const offset=i*interval*(rule.frequency==='yearly'?12:1),monthStart=utcDate(year,month-1+offset,1);
   if(!Number.isFinite(+monthStart)||Math.floor(+monthStart/86400000)>end)break;
   const candidate=utcDate(year,month-1+offset,day);
   if(candidate.getUTCMonth()!==monthStart.getUTCMonth())continue;
   n=Math.floor(+candidate/86400000);
  }
  if(n>end)break;
  const index=scheduled++,date=fromNumber(n);
  if(exceptions.has(date)||n+occupiedDuration>dayNumber(lastDay))continue;
  const {recurrence,...base}=event;out.push({...base,id:index===0?event.id:`${event.id}-occ-${date}`,seriesId:event.id,date,...(event.endDate?{endDate:fromNumber(n+duration)}:{})});
 }
 return out;
}
export function eventState(event,today){return event.status==='cancelled'?'cancelled':event.date>today?'upcoming':eventLastDay(event)<today?'past':'ongoing';}
function lastSchoolDay(calendar){const [y,m]=calendar.firstMonth.split('-').map(Number);return utcDate(y,m-1+calendar.monthCount,0).toISOString().slice(0,10);}


export function schoolMonths(calendar) {
  const [year, month] = calendar.firstMonth.split("-").map(Number);
  return Array.from({ length: calendar.monthCount }, (_, i) => {
    const date = utcDate(year, month - 1 + i, 1);
    return date.toISOString().slice(0, 7);
  });
}

export function monthLabel(calendar, month) {
  const [year, number] = month.split("-").map(Number);
  return `${year}. ${calendar.monthNames[number - 1]}`;
}

export function fullDayLabel(calendar, day) {
  const [year, month, date] = day.split("-").map(Number);
  return `${year}. ${calendar.monthNames[month - 1]} ${date}.`;
}

// Shared clock grammar: only an absent time denotes an all-day event.
const clockPattern=/^((?:[01]\d|2[0-3]):[0-5]\d)(?:\s*[–—-]\s*((?:[01]\d|2[0-3]):[0-5]\d))?$/;
export function parseEventTime(value){
  if(value==null||value==='')return null;
  if(typeof value!=='string')throw Error('Érvénytelen eseményidő.');
  const match=clockPattern.exec(value.trim());
  if(!match)throw Error('Érvénytelen eseményidő.');
  return {start:match[1],end:match[2]??null};
}
/** Date first, then all-day before timed events and local start time. Callers retain their own tie-breaker. */
export function compareEventStart(a,b){
  return a.date.localeCompare(b.date)||(parseEventTime(a.time)?.start??'').localeCompare(parseEventTime(b.time)?.start??'');
}
/** Last occupied local calendar day. All-day end dates are inclusive;
 * timed intervals ending exactly at midnight do not occupy the following day.
 * An implicit overnight clock range shares the same rule as ICS export. */
function finishDay(event,match){return event.endDate??(match?.end&&match.end<match.start?addDayForExport(event.date):event.date);}
export function eventLastDay(event){
 const match=parseEventTime(event.time),end=finishDay(event,match);
 if(match?.end==='00:00'&&end>event.date)return fromNumber(dayNumber(end)-1);
 return end;
}
const budapestClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Budapest',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function clockParts(epoch){const parts=Object.fromEntries(budapestClock.formatToParts(new Date(epoch)).map(p=>[p.type,p.value]));return `${parts.year.padStart(4,'0')}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;}
export function budapestUTC(date,time){
 if(!validDay(date)||typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Érvénytelen helyi időpont.');
 const target=date+'T'+time+':00',naive=Date.parse(target+'Z');
 // Probe offsets around the date; match the full wall clock to reject spring-forward gaps.
 const offsets=new Set([-86400000,0,86400000].map(delta=>{const t=naive+delta;return Date.parse(clockParts(t)+'Z')-t;}));
 const matches=[...offsets].map(o=>naive-o).filter(t=>clockParts(t)===target).sort((a,b)=>a-b);
 if(!matches.length)throw Error('Nem létező helyi időpont (óraátállítás).');
 return new Date(matches[0]).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
}
/** A validált naptár és az ICS ugyanazt az időintervallumot számolja. */
export function eventUTCInterval(event){
 if(!event||!validDay(event.date)||event.endDate!=null&&(!validDay(event.endDate)||event.endDate<event.date))throw Error('Érvénytelen eseménydátum.');
 const match=parseEventTime(event.time);if(!match)return null;
 // A többnapos, időponthoz kötött eseményhez záró időpont is kell.
 // Enélkül a naptár több napot, az ICS viszont csak egy kezdőpontot jelölne.
 if(!match.end&&event.endDate!=null&&event.endDate!==event.date)throw Error('Többnapos időpontos eseményhez záró időpont szükséges.');
 const start=budapestUTC(event.date,match.start);let end=null;
 if(match.end){const finishDate=finishDay(event,match);end=budapestUTC(finishDate,match.end);if(end<=start)throw Error('Az esemény vége nem későbbi a kezdésénél.');}
 return {start,end};
}
const nonemptyText=value=>typeof value==='string'&&value.trim().length>0;
const labelArray=(value,size)=>Array.isArray(value)&&value.length===size&&value.every(nonemptyText);
export function checkedCalendar(config) {
  const calendar = config.home?.calendar;
  if (!calendar || calendar.monthCount !== 12 || typeof calendar.firstMonth!=='string' || !validDay(`${calendar.firstMonth}-01`)) {
    throw new Error("Érvénytelen tanévnaptár-fejléc.");
  }
  if (!labelArray(calendar.weekdayNames,7) || !labelArray(calendar.monthNames,12) ||
      !Array.isArray(calendar.events) || !calendar.categories || typeof calendar.categories!=="object" || Array.isArray(calendar.categories) ||
      !Object.keys(calendar.categories).length || Object.entries(calendar.categories).some(([key,label])=>!/^[a-z0-9-]+$/.test(key)||!nonemptyText(label)) ||
      (calendar.undated!=null&&!Array.isArray(calendar.undated))) {
    throw new Error("Hiányos tanévnaptár-megjelenítési adat.");
  }
  const months = schoolMonths(calendar);
  if(months.some(month=>!validDay(month+"-01"))||!validDay(lastSchoolDay(calendar)))throw Error("A tanévnaptár kívül esik az ábrázolható dátumtartományon.");
  const ids = new Set();
  for (const event of calendar.events) {
    if (!event || typeof event.id!=="string" || !/^[a-z0-9-]+$/.test(event.id) || ids.has(event.id)) throw new Error("Ismétlődő vagy hibás eseményazonosító.");
    ids.add(event.id);
    if (!validDay(event.date) || (event.endDate != null && (!validDay(event.endDate) || event.endDate < event.date)) ||
        !calendar.categories || typeof event.category!=="string" || !Object.hasOwn(calendar.categories,event.category) || !months.includes(event.date.slice(0, 7)) ||
        (event.endDate && !months.includes(event.endDate.slice(0, 7)))) {
      throw new Error(`Hibás naptári esemény: ${event.id}`);
    }
    if(!months.includes(eventLastDay(event).slice(0,7)))throw Error(`Az esemény túlnyúlik a tanéven: ${event.id}`);
    if(event.summary!=null&&typeof event.summary!=='string'||event.details!=null&&(!Array.isArray(event.details)||event.details.some(t=>!nonemptyText(t))))throw Error('Hibás eseményszöveg: '+event.id);
    if (event.newsRef != null && (typeof event.newsRef!=='string'||!event.newsRef||!Array.isArray(config.publicNews)||!config.publicNews.some((news) => news.id === event.newsRef))) {
      throw new Error(`Hiányzó közös hír: ${event.newsRef}`);
    }
    if (!event.newsRef && (typeof event.title!=="string" || !event.title.trim())) throw new Error(`Hiányzó eseménycím: ${event.id}`);
  }
  for (const note of (calendar.undated || [])) {
    if (!note || typeof note.id!=="string" || !/^[a-z0-9-]+$/.test(note.id) || ids.has(note.id) ||
        !months.includes(note.month) || typeof note.title!=="string" || !note.title.trim()) throw new Error("Hibás, pontosítandó esemény.");
    ids.add(note.id);
  }
  const occurrenceIds=new Set(ids);
  for(const event of calendar.events){
    if(event.status!==undefined&&!['cancelled','scheduled','confirmed','tentative'].includes(event.status))throw Error('Hibás eseményállapot: '+event.id);
    // A sorozat alaprekordja akkor is érvényes legyen, ha minden előfordulása kivétel.
    eventUTCInterval(event);
    for(const occurrence of recurringEvents(event,lastSchoolDay(calendar))){if(occurrence!==event)eventUTCInterval(occurrence);if(occurrence.id!==event.id){if(occurrenceIds.has(occurrence.id))throw Error('Ismétlődő eseményütközés: '+occurrence.id);occurrenceIds.add(occurrence.id);}}
  }
  return calendar;
}

const cachedEntries = new WeakMap();
const calendarContext=config=>{const c=config.home?.calendar;return [c,c?.events,c?.categories,c?.undated,c?.firstMonth,c?.monthCount,c?.monthNames,c?.weekdayNames,config.publicNews];};
const sameCalendarContext=(a,b)=>a.length===b.length&&a.every((value,i)=>value===b[i]);
export function calendarEntries(config, day=budapestDay()) {
  if(!validDay(day))throw Error("Érvénytelen vizsgált nap.");
  const cached=cachedEntries.get(config),context=calendarContext(config);
  if (config.__staticContent === true && cached?.day===day && sameCalendarContext(cached.context,context)) return structuredClone(cached.entries);
  const calendar = checkedCalendar(config);
  const news = new Map((Array.isArray(config.publicNews)?config.publicNews:[]).map((record) => [record.id, record]));
  const entries = calendar.events.flatMap(event=>recurringEvents(event,lastSchoolDay(calendar))).filter(event=>!event.newsRef||newsVisible(news.get(event.newsRef),day)).map((event) => {
    const record = event.newsRef ? news.get(event.newsRef) : null;
    return {
      ...event,
      title: record?.title ?? event.title,
      summary: record?.summary ?? event.summary ?? "",
      details: record?.details ?? event.details ?? [],
      categoryLabel: calendar.categories[event.category]
    };
  });
  if (config.__staticContent === true) cachedEntries.set(config, {day,entries:structuredClone(entries),context});
  return structuredClone(entries);
}

export function eventDuration(event) {
  return dayNumber(eventLastDay(event)) - dayNumber(event.date) + 1;
}

/** A több hónapos mérési időszak nem jelent minden egyes napra kiírt időpontot. */
export function isCalendarPeriod(event){return eventDuration(event)>16&&event.category!=="holiday";}
const indexedDays = new WeakMap();
function buildDayIndex(entries) {
  const byDay = new Map();
  const append = (day, event) => {
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(event);
  };
  for (const event of entries) {
    const duration = eventDuration(event);
    if (isCalendarPeriod(event)) {
      append(event.date, event);
      const last=eventLastDay(event);
      if (last !== event.date) append(last, event);
      continue;
    }
    const from = dayNumber(event.date);
    for (let i = 0; i < duration; i++) {
      append(new Date((from + i) * 86400000).toISOString().slice(0,10), event);
    }
  }
  return byDay;
}
/** Egyszer indexelt napi lekérés: a 12×42 napcellához nincs újra 88-as teljes szűrés. */
export function eventsOnDay(entries, day) {
  if (!Array.isArray(entries)) return [];
  // Mutable input arrays can be edited in place by an offline editor or consumer.
  // Only rebuild the expensive day expansion when a scheduling field changes.
  let indexed=indexedDays.get(entries);
  if(!indexed||indexed.snapshot.length!==entries.length||entries.some((e,i)=>{const s=indexed.snapshot[i];return e!==s[0]||e.date!==s[1]||e.endDate!==s[2]||e.time!==s[3]||e.category!==s[4];})){
    indexed={snapshot:entries.map(e=>[e,e.date,e.endDate,e.time,e.category]),days:buildDayIndex(entries)};indexedDays.set(entries,indexed);
  }
  return [...(indexed.days.get(day) ?? [])];
}

export function periodsInMonth(entries, month) {
  const first = `${month}-01`;
  const last = `${month}-31`;
  return entries.filter((event) => isCalendarPeriod(event) && event.date <= last && eventLastDay(event) >= first);
}

export function eventById(config, id) {
  return calendarEntries(config).find((event) => event.id === id) ?? null;
}


export function addDayForExport(date){
 if(!validDay(date))throw Error('Érvénytelen eseménydátum.');
 const next=new Date(Date.parse(date+"T00:00:00Z")+86400000).toISOString().split('T')[0];
 if(!validDay(next))throw Error('A következő nap kívül esik az ábrázolható dátumtartományon.');
 return next;
}
