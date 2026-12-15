import {validDay} from "./calendar-data.js?v=5.9.113";
import { getMenuPage } from "./menu-data.js?v=5.9.113";

/** Közös tartalmi szabályok, eltérő mobilos és asztali megjelenítéshez. */
export const successImageRoot = "./shared/assets/media/web/sport-successes/";

export function checkedSportSuccesses(config) {
  const data = config?.home?.sportSuccesses;
  const fields = ["ariaLabel", "eyebrow", "title", "intro", "archiveTitle", "archiveIntro", "openLabel",
    "closeLabel", "detailLabel", "linkLabel", "verificationLabel", "verificationNotice"];
  if (!data || fields.some((field) => typeof data[field] !== "string" || !data[field].trim()) ||
    !Array.isArray(data.items) || data.items.length < 6) {
    throw new Error("Érvénytelen sportsiker-tartalom.");
  }
  const archiveFields = ["eyebrow", "searchLabel", "searchPlaceholder", "sportLabel", "allSports",
    "yearLabel", "allYears", "sortLabel", "newest", "oldest", "filtersToggle", "clearLabel", "emptyClearLabel",
    "featuredLabel", "resultsLabel", "fromLabel", "noResults", "previousPage", "nextPage",
    "previousDetail", "nextDetail", "pageLabel"];
  if (!data.archiveUi || archiveFields.some((field) =>
    typeof data.archiveUi[field] !== "string" || !data.archiveUi[field].trim() ||
    data.archiveUi[field].length > 150)) {
    throw new Error("Érvénytelen archívumfeliratok.");
  }
  const ids = new Set();
  for (const item of data.items) {
    if (!item || typeof item.id !== "string" || !/^[a-z0-9-]{3,64}$/.test(item.id) || ids.has(item.id) ||
      (item.image != null && item.image !== "" && (typeof item.image !== "string" || !/^[a-z0-9-]+\.webp$/.test(item.image))) ||
      !validDay(item.date) ||
      !["name", "sport", "result", "competition", "summary"].every((field) =>
        typeof item[field] === "string" && item[field].trim().length >= 2 && item[field].length < 350) ||
      typeof item.verified !== "boolean" ||
      !Array.isArray(item.details) || item.details.length < 1 || item.details.length > 4 ||
      item.details.some((detail) => typeof detail !== "string" || !detail.trim() || detail.length > 600) ||
      typeof item.href !== "string" || !/^#\/oldal\/[a-z0-9-]+$/.test(item.href) ||
      !getMenuPage(config, item.href.slice("#/oldal/".length))) {
      throw new Error(`Érvénytelen sportsiker-bejegyzés: ${item?.id || "ismeretlen"}.`);
    }
    ids.add(item.id);
  }
  return data;
}

/** A kiemelés nem a JSON tömbjének sorrendjétől, hanem a dátumtól függ. */
export function orderedSportSuccesses(config) {
  return [...checkedSportSuccesses(config).items].sort((left, right) =>
    right.date.localeCompare(left.date) || left.id.localeCompare(right.id, "hu"));
}

export function featuredSportSuccesses(config) {
  return orderedSportSuccesses(config).slice(0, 6);
}

export function archivedSportSuccesses(config) {
  return orderedSportSuccesses(config).slice(6);
}

export function successDateText(date) {
  return new Intl.DateTimeFormat("hu-HU", {
    timeZone: "Europe/Budapest", year: "numeric", month: "long", day: "numeric"
  }).format(new Date(`${date}T12:00:00Z`));
}

/** A megosztott részletből kilépve a befogadó oldalra térünk vissza,
 * akkor is, ha a részletnézetben közben másik eredményre léptünk. */
export function sportDetailReturnHash(hash,baseRoute){
  if(typeof hash!=="string")return null;
  if(baseRoute==="#/oldal/sports-results"&&/^#\/(?:oldal\/sports-results|kezdolap)\/sportsiker\/[a-z0-9-]+$/.test(hash))return baseRoute;
  if(baseRoute==="#/kezdolap"&&/^#\/kezdolap\/sportsiker\/[a-z0-9-]+$/.test(hash))return baseRoute;
  return null;
}
