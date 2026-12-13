#!/usr/bin/env node
// Rewrites the services table in README.md between the SERVICES markers.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const services = readdirSync(new URL("data/services/", root))
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(new URL(`data/services/${f}`, root), "utf8")));

const CAT = { translation: "Translation", stt: "Speech-to-text", tts: "Text-to-speech", ocr: "OCR", llm: "LLM" };
const order = Object.keys(CAT);
services.sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category) || a.name.localeCompare(b.name));

const rows = services.map((s) => {
  const voices = s.languages.reduce((n, l) => n + (l.voices?.length || 0), 0);
  return `| ${CAT[s.category]} | [${s.name}](${s.docs}) | \`languages-details/services/${s.id}\` | ${s.languages.length}${voices ? ` (${voices} voices)` : ""} | ${s.updatedAt} |`;
});
const table = [
  "| Category | Service | Import | Languages | Checked |",
  "|---|---|---|---|---|",
  ...rows,
].join("\n");

const path = new URL("README.md", root);
const md = readFileSync(path, "utf8");
const next = md.replace(/<!-- SERVICES:START -->[\s\S]*<!-- SERVICES:END -->/, `<!-- SERVICES:START -->\n${table}\n<!-- SERVICES:END -->`);
writeFileSync(path, next);
console.log(`README: ${services.length} services`);
