// Shared helpers for the sync scripts. No dependencies: Node >= 20.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

export async function getText(url, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: { "user-agent": UA, ...(init.headers || {}) },
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.text();
}

export async function getJSON(url, init) {
  return JSON.parse(await getText(url, init));
}

export function readJSON(path) {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
}

/** Runs the AWS CLI (read-only list calls). Profile comes from AWS_PROFILE. */
export function aws(args) {
  const out = execFileSync("aws", [...args, "--output", "json"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(out);
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function decode(s) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

function stripScripts(html) {
  return html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "");
}

/** Plain text of an HTML fragment, whitespace collapsed. Footnote markers (<sup>3</sup>) are dropped so they never end up glued to a code or voice name. */
export function textOf(html) {
  return decode(stripScripts(html).replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Every <table> of a page as an array of rows (arrays of cell text).
 * Each table also carries `heading`: the closest <h1-4> text before it.
 */
export function tables(html) {
  html = stripScripts(html);
  const out = [];
  const re = /<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>|<table[\s\S]*?<\/table>/gi;
  let heading = "";
  for (const m of html.matchAll(re)) {
    if (m[1] !== undefined) {
      heading = textOf(m[1]);
      continue;
    }
    const rows = [];
    for (const tr of m[0].matchAll(/<tr[\s\S]*?<\/tr>/gi)) {
      const cells = [...tr[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => textOf(c[1]));
      if (cells.length) rows.push(cells);
    }
    rows.heading = heading;
    out.push(rows);
  }
  return out;
}

/** "English (en), Hindi (hi)" -> [["English","en"],["Hindi","hi"]] */
export function namedCodes(text) {
  const out = [];
  const re = /([A-Za-zÀ-ž'’.\- ]+?(?:\([^()]*\))?)\s*\(`?([a-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})*)`?\)/g;
  for (const m of text.matchAll(re)) out.push([m[1].replace(/^[\s,*and]+/, "").trim(), m[2]]);
  return out;
}

export function uniqBy(list, key) {
  const seen = new Map();
  for (const item of list) if (!seen.has(key(item))) seen.set(key(item), item);
  return [...seen.values()];
}
