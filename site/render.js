// Shared by scripts/site.mjs (static HTML) and the browser (site/app.js).
export const CATEGORIES = { translation: "Translation", stt: "Speech-to-text", tts: "Text-to-speech", ocr: "OCR", llm: "LLM" };
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Result tables for the chosen tags. `lib` is the package itself. */
export function renderResults(tags, lib, onlyAll = false) {
  const head = tags
    .map((t) => {
      const l = lib.getLanguage(t);
      const dir = lib.getDirection(t);
      const facts = [["Code", t], ["ISO 639-3", l.iso639_3], ["Script", new Intl.Locale(t).maximize().script ?? l.script], ["Direction", dir.toUpperCase()]].filter((f) => f[1]);
      return `<article class="lang"><p class="native" lang="${esc(t)}" dir="${dir}">${esc(l.nativeName ?? l.name)}</p><h3>${esc(lib.getDisplayName(t))}</h3><dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></article>`;
    })
    .join("");

  const sections = Object.entries(CATEGORIES)
    .map(([cat, label]) => {
      const rows = lib.getServices(cat).map((s) => ({ s, codes: tags.map((t) => s.getCode(t)) }));
      const full = rows.filter((r) => r.codes.every((c) => c !== null));
      const body = (onlyAll ? full : rows)
        .map(({ s, codes }) => {
          const cells = codes.map((c, i) => {
            if (c === null) return '<td class="no"><span role="img" aria-label="not supported">–</span></td>';
            const n = s.getVoices(tags[i]).length;
            return `<td><code>${esc(c)}</code>${n ? ` <small>${n} voices</small>` : ""}</td>`;
          });
          return `<tr><th scope="row"><a href="${esc(s.docs)}" rel="noopener">${esc(s.name)}</a></th>${cells.join("")}</tr>`;
        })
        .join("");
      const count = `${full.length} of ${rows.length} support ${tags.length > 1 ? "all of them" : "it"}`;
      return `<section class="cat"><h3>${label} <small>${count}</small></h3>${
        body
          ? `<div class="scroll"><table><thead><tr><th scope="col">Service</th>${tags.map((t) => `<th scope="col">${esc(lib.getDisplayName(t))}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>`
          : "<p>No service here supports every language you picked.</p>"
      }</section>`;
    })
    .join("");
  return `<div class="langs">${head}</div>${sections}`;
}
