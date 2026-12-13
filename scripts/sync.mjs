#!/usr/bin/env node
// Refreshes data/services/*.json from each provider's official API or docs.
//   node scripts/sync.mjs                # all services
//   node scripts/sync.mjs deepl google-tts
// A service that fails keeps its previous data file; the run then exits with code 1.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { loadIso6393, createNormalizer } from "./lib/tags.mjs";

const files = readdirSync(new URL("./services/", import.meta.url)).filter((f) => f.endsWith(".mjs"));
const services = [];
for (const f of files) services.push(...(await import(`./services/${f}`)).default);

const only = process.argv.slice(2);
const todo = only.length ? services.filter((s) => only.includes(s.id)) : services;
const today = new Date().toISOString().slice(0, 10);

const iso = await loadIso6393();
writeFileSync(new URL("../data/iso639-3.raw.json", import.meta.url), JSON.stringify(iso));
const { toTag, fromName } = createNormalizer(iso);

const META = ["id", "name", "provider", "category", "docs", "api", "source", "needs"];
const report = [];
let failed = false;

for (const s of todo) {
  const out = new URL(`../data/services/${s.id}.json`, import.meta.url);
  const old = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : null;
  try {
    const raw = await s.load();
    if (raw === null) {
      report.push(`skip  ${s.id} (needs ${s.needs})`);
      continue;
    }
    const languages = [];
    const unmapped = [];
    for (const e of raw) {
      if (e.code === "auto") continue; // "detect the language" pseudo-code
      const { name, tag: given, ...rest } = e;
      const tag = given === null ? null : given ? toTag(given) : (toTag(e.code) ?? (e.code ? undefined : fromName(name)));
      if (!tag) {
        if (given !== null) unmapped.push({ code: e.code, name });
        continue;
      }
      languages.push({ ...rest, code: e.code ?? tag, tag });
    }
    if (!languages.length) throw new Error("no languages parsed");
    if (old && languages.length < old.languages.length * 0.7) {
      throw new Error(`only ${languages.length} languages, was ${old.languages.length}: parser probably broke`);
    }
    const data = {
      ...Object.fromEntries(META.filter((k) => s[k]).map((k) => [k, s[k]])),
      method: s.static ? "static" : s.api || s.needs ? "api" : "docs",
      updatedAt: s.static ? JSON.parse(readFileSync(new URL(`../data/static/${s.static}`, import.meta.url), "utf8")).verifiedAt : today,
      languages,
      ...(unmapped.length ? { unmapped } : {}),
    };
    writeFileSync(out, JSON.stringify(data, null, 1) + "\n");
    const diff = old ? languages.length - old.languages.length : languages.length;
    report.push(`ok    ${s.id.padEnd(22)} ${String(languages.length).padStart(5)} (${diff >= 0 ? "+" : ""}${diff})${unmapped.length ? `  unmapped: ${unmapped.map((u) => u.code ?? u.name).join(", ")}` : ""}`);
  } catch (err) {
    failed = true;
    report.push(`FAIL  ${s.id}: ${err.message}`);
  }
}

console.log(report.join("\n"));
if (failed) process.exitCode = 1;
