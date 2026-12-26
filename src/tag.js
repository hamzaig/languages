// Tag helpers shared by the core and the service modules. Uses only the built-in Intl API.

/**
 * Canonical BCP 47 form of a language code, or null if it is not a valid tag.
 * Accepts "_" separators and any case: "en_us" -> "en-US", "iw" -> "he", "zh_hant_tw" -> "zh-Hant-TW".
 */
export function normalize(code) {
  if (typeof code !== "string") return null;
  const c = code.trim().replace(/_/g, "-");
  if (!c) return null;
  try {
    // Older runtimes (Node 18) do not know that "gom" was merged into "kok".
    return Intl.getCanonicalLocales(c)[0].replace(/^gom(?=-|$)/, "kok");
  } catch {
    return null;
  }
}

const maxCache = new Map();
/** Intl.Locale(tag).maximize() as {language, script, region}, cached. */
export function expand(tag) {
  let v = maxCache.get(tag);
  if (!v) {
    const loc = new Intl.Locale(tag);
    let max = loc;
    try {
      max = loc.maximize();
    } catch {}
    v = { language: loc.language, script: max.script, region: loc.region, likelyRegion: max.region };
    maxCache.set(tag, v);
  }
  return v;
}

/**
 * The item whose tag fits best: same language and script required, then the same region,
 * then a region-less item, then the language's most likely region. null when nothing fits.
 * "no" and "nb" (Norwegian Bokmål) stand in for each other when only one of them is listed.
 * `anyScript` drops the script requirement.
 */
export function closest(tag, items, tagOf, anyScript = false) {
  const hit = pick(tag, items, tagOf, anyScript);
  if (hit || !/^(no|nb)(-|$)/.test(tag)) return hit;
  return pick((tag.startsWith("no") ? "nb" : "no") + tag.slice(2), items, tagOf, anyScript);
}

function pick(tag, items, tagOf, anyScript) {
  const want = expand(tag);
  let best = null;
  let bestScore = -1;
  for (const item of items) {
    const have = expand(tagOf(item));
    if (have.language !== want.language || (!anyScript && have.script !== want.script)) continue;
    const score = have.region && have.region === want.region ? 3 : !have.region ? 2 : have.region === want.likelyRegion ? 1 : 0;
    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return best;
}
