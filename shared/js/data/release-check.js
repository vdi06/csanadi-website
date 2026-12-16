// A nyilvános kiadás és az URL-ek verziójelölése egységes.
export const CONTENT_RELEASE = "5.9.123";
export const ASSET_REVISION = CONTENT_RELEASE;
export function normalizeReleaseUrl(href) {
  const url = new URL(href);
  url.searchParams.set("v", CONTENT_RELEASE);
  return url;
}
export function validateContentRelease(config) {
  if (config?.release !== CONTENT_RELEASE) {
    const error=new Error(`Eltérő tartalomkiadás: várt ${CONTENT_RELEASE}, kapott ${config?.release ?? "hiányzó"}. Ellenőrizd a feltöltött JSON-állományokat.`);
    error.code="CSANADI_RELEASE_MISMATCH";error.expected=CONTENT_RELEASE;error.actual=typeof config?.release==="string"?config.release.slice(0,64):"hiányzó";throw error;
  }
  return config;
}
