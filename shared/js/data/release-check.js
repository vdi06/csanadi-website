// A nyilvános kiadás és az URL-ek verziójelölése egységes.
export const CONTENT_RELEASE = "5.9.104";
export const ASSET_REVISION = CONTENT_RELEASE;
export function normalizeReleaseUrl(href) {
  const url = new URL(href);
  url.searchParams.set("v", CONTENT_RELEASE);
  return url;
}
export function validateContentRelease(config) {
  if (config?.release !== CONTENT_RELEASE) {
    throw new Error(`Eltérő tartalomkiadás: várt ${CONTENT_RELEASE}, kapott ${config?.release ?? "hiányzó"}. Ellenőrizd a feltöltött JSON-állományokat.`);
  }
  return config;
}
