import {newsVisible} from "./news-lifecycle.js?v=5.9.113";
import {resolveHub} from './hub-router.js?v=5.9.113';
import {getMenuPage} from '../menu-data.js?v=5.9.113';
import {orderedSportSuccesses} from '../successes-data.js?v=5.9.113';
import {eventById} from '../calendar-data.js?v=5.9.113';
// A kiemelés változhat, de a már megosztott eredményazonosító tartós.
export function sportDetailRoute(config,hash){
  if(typeof hash!=="string")return null;
  const match=/^#\/(kezdolap|oldal\/sports-results)\/sportsiker\/([a-z0-9-]+)$/.exec(hash);
  if(!match)return null;
  const index=orderedSportSuccesses(config).findIndex(item=>item.id===match[2]);
  if(index<0)return null;
  const home=match[1]==="kezdolap"&&index<6;
  const base=home?config.routes.home:"#/oldal/sports-results";
  return {id:match[2],route:home?"home":"page:sports-results",hash:`${base}/sportsiker/${match[2]}`};
}
export function resolveRoute(config, hash) {
  if (hash!=null && typeof hash!=="string") return "not-found";
  if (!hash || hash === config.routes.gate || hash === "#/kapu") return "gate";
  if (hash === config.routes.home) return "home";
  const sport=sportDetailRoute(config,hash);
  if(sport)return sport.route;
  const noticeMatch = /^#\/kezdolap\/tajekoztatas\/([a-z0-9-]+)$/.exec(hash);
  if (noticeMatch && config.home.footer.notices.some((item) => item.id === noticeMatch[1])) return "home";
  const eventMatch = /^#\/kezdolap\/esemeny\/([a-z0-9-]+)$/.exec(hash);
  if (eventMatch && eventById(config,eventMatch[1])) return "home";
  const calendarPageMatch = /^#\/oldal\/news-calendar\/esemeny\/([a-z0-9-]+)$/.exec(hash);
  if (calendarPageMatch && eventById(config,calendarPageMatch[1])) return "page:news-calendar";
  const newsMatch = /^#\/oldal\/(news-latest|news-announcements|news-archive)\/hir\/([a-z0-9-]+)$/.exec(hash);
  if (newsMatch && config.publicNews.some((item)=>item.id===newsMatch[2] && newsVisible(item) &&
      (newsMatch[1]!=="news-announcements" || item.tags.includes("announcement")) &&
      (newsMatch[1]==="news-announcements" || !item.tags.includes("announcement")))) {
    return `page:${newsMatch[1]}`;
  }
  if (/^#\/oldal\/information-documents\/dokumentum\/[a-z0-9-]{1,120}$/.test(hash)) return "page:information-documents";
  const mediaMatch=/^#\/oldal\/sports-gallery\/kep\/([a-z0-9-]+)$/.exec(hash);
  if(mediaMatch&&config.mediaCenter?.items.some(i=>i.id===mediaMatch[1]&&i.publication!=="draft"))return "page:sports-gallery";
  const match = /^#\/oldal\/([a-z0-9-]+)(?:\/szakasz\/[a-z0-9-]+)?$/.exec(hash);
  if(match){const resolved=resolveHub(config.structure3,match[1]);if(resolved)return `page:${resolved.topic}`;}
  return match && getMenuPage(config, match[1]) ? `page:${match[1]}` : "not-found";
}

