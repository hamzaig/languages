import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as L from "../dist/index.js";

const require = createRequire(import.meta.url);

test("isValid returns booleans", () => {
  assert.equal(L.isValid("ur"), true);
  assert.equal(L.isValid("UR-pk"), true);
  assert.equal(L.isValid("zh-CN"), true);
  assert.equal(L.isValid("en_us"), true);
  assert.equal(L.isValid("xyz"), false);
  assert.equal(L.isValid(""), false);
  assert.equal(L.isValid(null), false);
  assert.equal(L.isValid(42), false);
});

test("names", () => {
  assert.equal(L.getLanguageName("es-419"), "Spanish");
  assert.equal(L.getLanguageName("iw"), "Hebrew");
  assert.equal(L.getLanguageName("ger"), "German");
  assert.equal(L.getLanguageName("deu"), "German");
  assert.equal(L.getLanguageName("nope"), null);
  assert.equal(L.getNativeName("ur"), "اردو");
  assert.equal(L.getDisplayName("es-419"), "Latin American Spanish");
});

test("direction: every regional Arabic/Hebrew/Urdu/Persian tag is RTL", () => {
  for (const t of ["ar", "ar-SA", "ar-US", "he-US", "ur-IN", "fa-AF", "ps", "ckb", "sd", "dv", "yi", "ug"]) {
    assert.equal(L.getDirection(t), "rtl", t);
    assert.equal(L.getLanguageWritingStyle(t), "RTL", t);
  }
  for (const t of ["en", "ko", "pt-BR", "zh-Hant-TW", "az-Latn"]) assert.equal(L.getDirection(t), "ltr", t);
  assert.equal(L.getDirection("pa-Arab"), "rtl");
  assert.equal(L.getDirection("pa"), "ltr");
  assert.equal(L.getDirection(""), null);
});

test("v1 languages are still present", async () => {
  const { codes } = JSON.parse(await (await import("node:fs/promises")).readFile(new URL("../data/static/v1-codes.json", import.meta.url), "utf8"));
  // v1 also had junk entries ("Month", "hindi", "jp", "us", "z"...): only real language codes must survive.
  const real = new Intl.DisplayNames(["en"], { type: "language", fallback: "none" });
  const isReal = (c) => {
    try {
      return real.of(c) !== undefined;
    } catch {
      return false; // not even a well-formed tag ("d", "Month")
    }
  };
  const missing = codes.filter((c) => isReal(c) && !L.isValid(c));
  assert.deepEqual(missing, []);
});

test("language objects are complete and frozen", () => {
  const all = L.getAllLanguages();
  assert.ok(all.length > 350);
  assert.ok(Object.isFrozen(all) && Object.isFrozen(all[0]));
  for (const l of all) {
    assert.match(l.code, /^[a-z]{2,3}$/);
    assert.ok(l.name);
    assert.ok(["ltr", "rtl"].includes(l.direction));
  }
  const ur = L.getLanguage("ur-PK");
  assert.equal(ur.iso639_3, "urd");
  assert.equal(ur.defaultLocale, "ur-PK");
  assert.ok(ur.countries.includes("PK"));
});

test("gom resolves to Konkani on every runtime", () => {
  assert.equal(L.normalize("gom"), "kok");
  assert.equal(L.normalize("gom-Latn"), "kok-Latn");
  assert.equal(L.getLanguageName("gom"), "Konkani");
});

test("every ISO 639-1 code is in the core", async () => {
  const rows = JSON.parse(await (await import("node:fs/promises")).readFile(new URL("../data/iso639-3.json", import.meta.url), "utf8"));
  const codes = rows.map((r) => r.iso639_1).filter(Boolean);
  assert.ok(codes.length >= 183);
  assert.deepEqual(codes.filter((c) => !L.isValid(c)), []);
  assert.equal(L.getLanguageName("ii"), "Sichuan Yi");
  assert.equal(L.getDirection("ae"), "rtl");
});

test("native names beyond CLDR", async () => {
  const { names } = JSON.parse(await (await import("node:fs/promises")).readFile(new URL("../data/static/native-names.json", import.meta.url), "utf8"));
  assert.deepEqual(Object.keys(names).filter((c) => !L.getNativeName(c)), []);
  assert.equal(L.getNativeName("ht"), "Kreyòl ayisyen");
  assert.equal(L.getNativeName("co"), "corsu");
  assert.equal(L.searchLanguages("corsu")[0].code, "co");
});

test("search", () => {
  assert.equal(L.searchLanguages("Urdu")[0].code, "ur");
  assert.equal(L.searchLanguages("español")[0].code, "es");
  assert.deepEqual(L.searchLanguages(""), []);
  for (const [q, code] of [["farsi", "fa"], ["Mandarin", "zh"], ["tagalog", "fil"], ["flemish", "nl"], ["bengali", "bn"], ["espanol", "es"], ["turkce", "tr"], ["हिन्दी", "hi"], ["Malay", "ms"], ["Norwegian", "no"], ["Chichewa", "ny"]]) {
    assert.equal(L.searchLanguages(q)[0]?.code, code, q);
  }
});

test("CommonJS build matches ESM", () => {
  const C = require("../dist/index.cjs");
  assert.equal(C.getLanguageName("ur"), "Urdu");
  assert.equal(C.isValid("xyz"), false);
});

test("parseAcceptLanguage", () => {
  assert.deepEqual(L.parseAcceptLanguage("en;q=0.5, ur-PK, *;q=0.1, fr;q=0"), ["ur-PK", "en"]);
  assert.deepEqual(L.parseAcceptLanguage(undefined), []);
});

test("matchLanguage", () => {
  assert.equal(L.matchLanguage("ur-PK,en;q=0.8", ["en", "ur"]), "ur");
  assert.equal(L.matchLanguage("en;q=0.2,de;q=0.9", ["en", "de"]), "de");
  assert.equal(L.matchLanguage(["fr-CA", "en"], ["en_US", "fr_FR"]), "fr_FR");
  assert.equal(L.matchLanguage("pt-BR", ["pt-PT", "pt-BR"]), "pt-BR");
  assert.equal(L.matchLanguage("zh-TW", ["zh-CN"]), null);
  assert.equal(L.matchLanguage("zh-HK", ["zh-Hans", "zh-Hant"]), "zh-Hant");
  assert.equal(L.matchLanguage("no", ["en", "nb"]), "nb");
  assert.equal(L.matchLanguage("nb-NO", ["en", "no"]), "no");
  assert.equal(L.matchLanguage("nn", ["en", "nb"]), null);
  assert.equal(L.matchLanguage("ja", ["en"], "en"), "en");
  assert.equal(L.matchLanguage(null, ["en"], "en"), "en");
});
