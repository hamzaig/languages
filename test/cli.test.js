import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../bin/cli.js", import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });

test("shows a language by name", () => {
  const r = run("urdu");
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^Urdu/);
  assert.match(r.stdout, /Google Cloud Translation +ur/);
});

test("finds a language by its common name", () => {
  const r = run("farsi");
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^Persian/);
});

test("--json, --category and --all", () => {
  const r = JSON.parse(run("ko", "ur", "-c", "translation", "--all", "--json").stdout);
  assert.deepEqual(r.languages.map((l) => l.tag), ["ko", "ur"]);
  assert.ok(r.services.every((s) => s.category === "translation" && s.codes.ko && s.codes.ur));
  assert.ok(!r.services.some((s) => s.id === "papago"));
});

test("voices, search, services, help", () => {
  assert.match(run("voices", "ur-PK", "azure-tts").stdout, /ur-PK-UzmaNeural/);
  assert.match(run("search", "span").stdout, /es +Spanish/);
  assert.match(run("services").stdout, /google-translate/);
  assert.match(run().stdout, /Usage/);
});

test("the script follows the tag, not the base language", () => {
  assert.match(run("zh-TW").stdout, /zh-TW +zho +Hant +LTR/);
});

test("bad input exits with 1 and a short message", () => {
  for (const args of [["qqqqq"], ["ur", "--category", "nope"], ["ur", "--bogus"], ["voices", "ur", "nope"]]) {
    const r = run(...args);
    assert.equal(r.status, 1, args.join(" "));
    assert.ok(r.stderr && !r.stderr.includes("    at "), r.stderr);
  }
});
