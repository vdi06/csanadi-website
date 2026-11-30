// A tartalomkiadás nem azonos a statikus eszközök gyorsítótár-kulcsával.
export const CONTENT_RELEASE = "4.0";
export const ASSET_REVISION = "4.0-r11";
export function validateContentRelease(config) {
  if (config?.release !== CONTENT_RELEASE) {
    throw new Error(`Eltérő tartalomkiadás: várt ${CONTENT_RELEASE}, kapott ${config?.release ?? "hiányzó"}. Ellenőrizd a feltöltött JSON-állományokat.`);
  }
  return config;
}
