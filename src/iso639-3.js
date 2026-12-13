import { ISO } from "./data/iso639-3.js";

let rows;
let index;
function load() {
  if (rows) return;
  rows = [];
  index = new Map();
  for (const line of ISO.split("\n")) {
    const [iso639_3, iso639_1, iso639_2b, iso639_2t, name, scope, type] = line.split("|");
    const r = Object.freeze({
      iso639_3,
      iso639_1: iso639_1 || undefined,
      iso639_2b: iso639_2b || undefined,
      iso639_2t: iso639_2t || undefined,
      name,
      scope: { I: "individual", M: "macrolanguage" }[scope],
      type: { L: "living", E: "extinct", A: "ancient", H: "historical", C: "constructed" }[type],
    });
    rows.push(r);
    for (const k of [iso639_3, iso639_1, iso639_2b, iso639_2t]) if (k && !index.has(k)) index.set(k, r);
  }
  Object.freeze(rows);
}

/** Every ISO 639-3 language (about 7,900). */
export function getAllIso6393() {
  load();
  return rows;
}

/** Looks up a code in any ISO 639 part (1, 2B, 2T or 3). */
export function getIso639(code) {
  load();
  return index.get(String(code ?? "").toLowerCase()) ?? null;
}
