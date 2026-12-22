import * as core from "./lib/index.js";
import * as support from "./lib/support.js";
import { renderResults, esc } from "./render.js";

const lib = { ...core, ...support };
const $ = (id) => document.getElementById(id);
const form = $("picker"), input = $("lang"), chips = $("chips"), results = $("results"), all = $("all"), message = $("message"), snippet = $("snippet");
const MAX = 6;

const fromUrl = new URLSearchParams(location.search);
let tags = (fromUrl.get("l") ?? "").split(",").filter((t) => core.getLanguage(t)).map(core.normalize);
tags = [...new Set(tags)].slice(0, MAX);
if (!tags.length) tags = ["ur"];
all.checked = tags.length > 1 && fromUrl.has("all");

function resolve(text) {
  const t = text.trim();
  const inList = t.match(/\(([\w-]+)\)$/); // "Urdu (ur)" from the suggestions
  if (inList && core.getLanguage(inList[1])) return core.normalize(inList[1]);
  if (core.getLanguage(t)) return core.normalize(t);
  return core.searchLanguages(t)[0]?.code ?? null;
}

function render() {
  chips.innerHTML = tags
    .map((t) => `<li>${esc(core.getDisplayName(t))}${tags.length > 1 ? ` <button type="button" data-remove="${esc(t)}" aria-label="Remove ${esc(core.getDisplayName(t))}">×</button>` : ""}</li>`)
    .join("");
  results.innerHTML = renderResults(tags, lib, all.checked);
  snippet.textContent = `npx languages-details ${tags.join(" ")}${all.checked ? " --all" : ""}`;
  $("all-row").hidden = tags.length < 2;
}

function update() {
  history.replaceState(null, "", `?l=${tags.join(",")}${all.checked ? "&all" : ""}`);
  render();
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!input.value.trim()) return;
  const tag = resolve(input.value);
  if (!tag) message.textContent = `No language matches "${input.value.trim()}". Try its English name or a code such as pt-BR.`;
  else if (tags.includes(tag)) message.textContent = `${core.getDisplayName(tag)} is already in the list.`;
  else if (tags.length >= MAX) message.textContent = `You can compare up to ${MAX} languages. Remove one first.`;
  else {
    message.textContent = "";
    tags.push(tag);
    input.value = "";
    update();
  }
});
chips.addEventListener("click", (e) => {
  const t = e.target.dataset?.remove;
  if (!t) return;
  tags = tags.filter((x) => x !== t);
  if (tags.length < 2) all.checked = false;
  message.textContent = "";
  update();
  input.focus();
});
all.addEventListener("change", update);
$("copy").addEventListener("click", async (e) => {
  try {
    await navigator.clipboard.writeText(snippet.textContent);
    e.target.textContent = "Copied";
  } catch {
    e.target.textContent = "Press Ctrl+C";
    getSelection().selectAllChildren(snippet);
  }
  setTimeout(() => (e.target.textContent = "Copy"), 1500);
});
render();
