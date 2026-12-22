#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { getLanguage, getDisplayName, getDirection, normalize, searchLanguages } from "../dist/index.js";
import { getServices, getService } from "../dist/support.js";

const CATEGORIES = { translation: "Translation", stt: "Speech-to-text", tts: "Text-to-speech", ocr: "OCR", llm: "LLM" };
const HELP = `Which translation, speech, OCR and LLM services support a language?

Usage
  npx languages-details <language...>            details and support ("ur", "pt-BR", "urdu")
  npx languages-details voices <language> [service]
  npx languages-details search <text>
  npx languages-details services

Options
  -c, --category <name>   translation, stt, tts, ocr or llm
  -a, --all               with several languages: only services that support all of them
      --json              machine-readable output
  -v, --version
  -h, --help

Examples
  npx languages-details urdu
  npx languages-details ur ar en --category tts --all
  npx languages-details voices ur-PK azure-tts`;

const color = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (n) => (s) => (color ? `\x1b[${n}m${s}\x1b[0m` : String(s));
const bold = paint(1), dim = paint(2), green = paint(32);

class UsageError extends Error {}

function parse(argv) {
  const o = { args: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") o.json = true;
    else if (a === "-a" || a === "--all") o.all = true;
    else if (a === "-h" || a === "--help") o.help = true;
    else if (a === "-v" || a === "--version") o.version = true;
    else if (a === "-c" || a === "--category" || a.startsWith("--category=")) {
      o.category = a.includes("=") ? a.split("=")[1] : argv[++i];
      if (!Object.hasOwn(CATEGORIES, o.category ?? "")) throw new UsageError(`Unknown category "${o.category ?? ""}". Use: ${Object.keys(CATEGORIES).join(", ")}`);
    } else if (a.startsWith("-")) throw new UsageError(`Unknown option ${a}`);
    else o.args.push(a);
  }
  return o;
}

/** "ur-PK" stays a tag; "urdu" is looked up by name. */
function resolve(input) {
  if (getLanguage(input)) return normalize(input);
  const hits = searchLanguages(input);
  if (hits.length) return hits[0].code;
  throw new UsageError(`Unknown language "${input}". Try: npx languages-details search <text>`);
}

function table(rows) {
  const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i]).length)));
  return rows.map((r) => "  " + r.map((c, i) => (i === r.length - 1 ? c : String(c).padEnd(widths[i]))).join("  ")).join("\n");
}

function show(o) {
  const tags = [...new Set(o.args.map(resolve))];
  const rows = getServices(o.category).map((s) => ({ s, codes: tags.map((t) => s.getCode(t)) }));
  const kept = rows.filter((r) => (o.all ? r.codes.every(Boolean) : r.codes.some(Boolean)));

  if (o.json) {
    return JSON.stringify({
      languages: tags.map((tag) => ({ tag, ...getLanguage(tag), script: new Intl.Locale(tag).maximize().script ?? getLanguage(tag).script, direction: getDirection(tag) })),
      services: kept.map(({ s, codes }) => ({ id: s.id, name: s.name, category: s.category, codes: Object.fromEntries(tags.map((t, i) => [t, codes[i]])) })),
    }, null, 2);
  }

  const out = [];
  for (const tag of tags) {
    const l = getLanguage(tag);
    out.push(`${bold(getDisplayName(tag))}${l.nativeName ? ` · ${l.nativeName}` : ""}  ${dim([tag, l.iso639_3, new Intl.Locale(tag).maximize().script ?? l.script, getDirection(tag).toUpperCase()].filter(Boolean).join("  "))}`);
  }
  for (const [cat, label] of Object.entries(CATEGORIES)) {
    const total = rows.filter((r) => r.s.category === cat).length;
    if (!total) continue;
    const list = kept.filter((r) => r.s.category === cat);
    out.push("", `${bold(label)} ${dim(`${list.length} of ${total}`)}`);
    if (list.length) {
      const body = list.map(({ s, codes }) => [s.name, ...codes.map((c) => c ?? "-")]);
      out.push(table(tags.length > 1 ? [["", ...tags], ...body] : body));
    }
  }
  return out.join("\n");
}

function voices(o) {
  const [lang, id] = o.args.slice(1);
  if (!lang) throw new UsageError("Usage: npx languages-details voices <language> [service]");
  const tag = resolve(lang);
  if (id && !getService(id)) throw new UsageError(`Unknown service "${id}". Run: npx languages-details services`);
  const list = (id ? [getService(id)] : getServices("tts")).map((s) => ({ s, code: s.getCode(tag), voices: s.getVoices(tag) })).filter((x) => x.voices.length);
  if (o.json) return JSON.stringify(list.map(({ s, code, voices }) => ({ service: s.id, code, voices })), null, 2);
  if (!list.length) return `No voice list for ${tag}${id ? ` in ${id}` : ""}.`;
  return list
    .map(({ s, code, voices }) => `${bold(s.name)} ${dim(`${code}, ${voices.length} voices`)}\n` + table(voices.map((v) => [v.name, v.gender ?? "", v.type ?? v.quality ?? v.engines?.join(", ") ?? ""])))
    .join("\n\n");
}

function main(o) {
  if (o.version) return JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
  if (o.help || !o.args.length) return HELP;
  const [cmd, ...rest] = o.args;
  if (cmd === "voices") return voices(o);
  if (cmd === "search") {
    const hits = searchLanguages(rest.join(" "));
    if (o.json) return JSON.stringify(hits, null, 2);
    return hits.length ? table(hits.map((l) => [green(l.code.padEnd(3)), l.name, l.nativeName ?? ""])) : "No match.";
  }
  if (cmd === "services") {
    const list = getServices(o.category);
    if (o.json) return JSON.stringify(list.map(({ id, name, provider, category, docs, updatedAt, languages }) => ({ id, name, provider, category, docs, updatedAt, languages: languages.length })), null, 2);
    return table(list.map((s) => [s.id, s.category, `${s.languages.length} languages`, s.updatedAt]));
  }
  return show(o);
}

// "| head" closes the pipe early: that is not an error.
process.stdout.on("error", (e) => {
  if (e.code === "EPIPE") process.exit(0);
  throw e;
});

try {
  console.log(main(parse(process.argv.slice(2))));
} catch (e) {
  if (!(e instanceof UsageError)) throw e;
  console.error(e.message);
  process.exitCode = 1;
}
