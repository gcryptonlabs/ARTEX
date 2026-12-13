// Run from web/ after exporting the demo. Do not package a stale non-Russian site.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const pages = readdirSync("out", { recursive: true }).filter((name) => name.endsWith(".html"));
for (const name of ["index.html", "404.html", "login/index.html", "function/tasks/index.html"]) {
  assert.ok(pages.includes(name), name);
}
for (const page of pages) {
  const html = readFileSync(join("out", page), "utf8");
  assert.match(html, /<html\b[^>]*\slang="ru"/, page);
  assert.match(html, /<title>ARTEX [^<]*[а-я]/i, page);
}
assert.match(readFileSync("out/index.html", "utf8"), /http-equiv="refresh" content="0;url=\/function\/tasks\/"/i);
console.log(`Verified Russian language and title on ${pages.length} HTML pages.`);
