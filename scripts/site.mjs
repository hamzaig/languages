#!/usr/bin/env node
// Builds the static demo site into _site/ from dist/ and site/. Run "npm run site".
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import * as core from "../dist/index.js";
import * as support from "../dist/support.js";
import { renderResults, esc, CATEGORIES } from "../site/render.js";

const URL_BASE = "https://hamzaig.github.io/languages/";
const REPO = "https://github.com/hamzaig/languages";
const root = new URL("../", import.meta.url);
const out = new URL("_site/", root);
const lib = { ...core, ...support };
const pkg = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
cpSync(new URL("dist/", root), new URL("lib/", out), { recursive: true, filter: (p) => !/\.(cjs|d\.ts|d\.cts)$/.test(p) });
for (const f of ["render.js", "app.js", "style.css", "og.png"]) cpSync(new URL(`site/${f}`, root), new URL(f, out));

const services = lib.getServices();
const languages = lib.getAllLanguages();
const voices = services.reduce((n, s) => n + s.languages.reduce((m, l) => m + (l.voices?.length ?? 0), 0), 0);
const updated = services.map((s) => s.updatedAt).sort().at(-1);
const cats = Object.keys(CATEGORIES);

const title = `Which AI services support your language? ${services.length} APIs`;
const description = `Pick a language and see which of ${services.length} translation, speech, OCR and LLM services support it, with the exact code each API expects.`;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Dataset",
      name: "Language support of translation, speech, OCR and LLM services",
      description: `Languages, provider-specific language codes and voices of ${services.length} services, plus ISO 639 codes, native names, scripts and text direction for ${languages.length} languages.`,
      url: URL_BASE,
      license: "https://opensource.org/licenses/MIT",
      isAccessibleForFree: true,
      dateModified: updated,
      version: pkg.version,
      creator: { "@type": "Person", name: "Hamza Ali Khalid", url: "https://github.com/hamzaig" },
      distribution: [{ "@type": "DataDownload", encodingFormat: "application/json", contentUrl: "https://cdn.jsdelivr.net/npm/languages-details@2/data/core.json" }],
    },
    { "@type": "SoftwareSourceCode", name: pkg.name, codeRepository: REPO, programmingLanguage: "JavaScript", license: "https://opensource.org/licenses/MIT" },
  ],
};

// The same language, spelled differently by each API. Read from the data, so it cannot go stale.
const spelling = [
  ["he", ["google-translate", "deepl", "nllb-200", "tesseract"]],
  ["zh-TW", ["google-translate", "deepl", "microsoft-translator", "tesseract"]],
  ["ur", ["google-translate", "deepl", "nllb-200", "elevenlabs-stt"]],
].flatMap(([tag, ids]) => ids.map((id) => [tag, lib.getService(id)])).filter(([t, s]) => s.getCode(t));

const allRows = languages
  .map((l) => {
    const counts = cats.map((c) => lib.findServices(l.code, { category: c }).length);
    return `<tr><th scope="row"><a href="?l=${l.code}">${esc(l.name)}</a></th><td lang="${l.code}" dir="${l.direction}">${esc(l.nativeName ?? "")}</td><td><code>${l.code}</code></td>${counts.map((n) => `<td>${n || "–"}</td>`).join("")}</tr>`;
  })
  .join("\n");

const google = lib.getService("google-translate");
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${URL_BASE}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${URL_BASE}">
<meta property="og:image" content="${URL_BASE}og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%230b6b4b'/%3E%3Ctext x='16' y='23' font-size='20' text-anchor='middle' fill='white'%3EA%3C/text%3E%3C/svg%3E">
<link rel="stylesheet" href="style.css">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
<header>
<nav><strong>languages-details</strong><a href="${REPO}">GitHub</a><a href="https://www.npmjs.com/package/languages-details">npm</a></nav>
<h1>Which AI services support your language?</h1>
<p class="lead">Pick one language or several. You get every translation, speech, OCR and LLM service that supports them, and the exact code each API expects.</p>
</header>
<main>
<div class="tool">
<form id="picker">
<label for="lang">Add a language</label>
<div class="row"><input id="lang" list="langs" autocomplete="off" placeholder="Arabic, 日本語, pt-BR"><button class="add">Add</button></div>
<datalist id="langs">${languages.map((l) => `<option value="${esc(l.name)} (${l.code})">${esc(l.nativeName ?? "")}</option>`).join("")}</datalist>
<p id="message" role="status"></p>
</form>
<ul id="chips" aria-label="Selected languages"><li>Urdu</li></ul>
<p id="all-row" hidden><label><input type="checkbox" id="all"> Only services that support all of them</label></p>
<div id="results">${renderResults(["ur"], lib)}</div>
<div class="cmd"><code id="snippet">npx languages-details ur</code><button type="button" id="copy">Copy</button></div>
</div>

<h2>Why the codes differ between services</h2>
<p>There is a standard for language tags, BCP 47, but few providers follow it fully. Google Translate still uses the old code for Hebrew, DeepL writes codes in capitals, Meta's NLLB adds the script, and Tesseract has its own names. With the wrong spelling a request can fail or come back in the wrong script. These are the codes for three languages:</p>
<div class="scroll"><table><thead><tr><th scope="col">Language</th><th scope="col">Service</th><th scope="col">Code to send</th></tr></thead><tbody>
${spelling.map(([t, s]) => `<tr><th scope="row">${esc(lib.getDisplayName(t))} (<code>${t}</code>)</th><td>${esc(s.name)}</td><td><code>${esc(s.getCode(t))}</code></td></tr>`).join("\n")}
</tbody></table></div>

<h2>Use it in your code</h2>
<p>Everything on this page comes from an open source npm package with no dependencies. It takes a normal language tag and returns what each provider wants. Import only the services you use, so the rest never reaches your bundle.</p>
<pre><code>npm install languages-details

import googleTranslate from "languages-details/services/google-translate";
import { findCommonServices } from "languages-details/support";

googleTranslate.getCode("he");      // "${google.getCode("he")}"
googleTranslate.supports("ur-PK");  // ${google.supports("ur-PK")}

// text-to-speech services that cover every language of your product
findCommonServices(["ur", "ar", "en"], { category: "tts" });</code></pre>
<p>The package also gives you native names, text direction, ISO 639 codes, plural rules and a matcher for the <code>Accept-Language</code> header. The <a href="${REPO}#readme">README</a> covers all of it. Not using JavaScript? Every list is plain JSON on the <a href="https://cdn.jsdelivr.net/npm/languages-details@2/data/">jsDelivr CDN</a>.</p>

<h2>Where the data comes from</h2>
<p>Each list is read from the provider's own API or documentation, linked from the service name above. The newest check was on <time datetime="${updated}">${updated}</time>. It covers ${services.length} services and ${voices.toLocaleString("en")} named voices. A listed language is not a promise of quality, so test with your own text or audio before you commit to a service.</p>
<p>If you ask for Urdu in Pakistan and a service only has Urdu for India, you get that one, because it is the same language in the same script. For translation and OCR, Traditional and Simplified Chinese are never swapped. Found a mistake or a missing service? <a href="${REPO}/issues">Open an issue</a>. If the package saves you time, <a href="${REPO}">star it on GitHub</a> so others can find it.</p>

<h2>All ${languages.length} languages</h2>
<details><summary>Show how many services support each language</summary>
<div class="scroll"><table><thead><tr><th scope="col">Language</th><th scope="col">Native name</th><th scope="col">Code</th>${cats.map((c) => `<th scope="col">${CATEGORIES[c]}</th>`).join("")}</tr></thead><tbody>
${allRows}
</tbody></table></div></details>
</main>
<footer>MIT licensed, by Hamza Ali Khalid (MoonSys LTD). Not affiliated with any provider listed here.</footer>
<script type="module" src="app.js"></script>
</body>
</html>
`;
writeFileSync(new URL("index.html", out), html);
writeFileSync(new URL("sitemap.xml", out), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${URL_BASE}</loc><lastmod>${updated}</lastmod></url></urlset>\n`);
writeFileSync(new URL(".nojekyll", out), "");
console.log(`site: ${languages.length} languages, ${services.length} services, title ${title.length} chars, description ${description.length} chars`);
