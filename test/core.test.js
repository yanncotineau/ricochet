/*
 * Ricochet - tests for the pure logic in core.js.
 * Run with: node test/core.test.js
 */
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
eval(fs.readFileSync(path.join(root, "engines.js"), "utf8"));
eval(fs.readFileSync(path.join(root, "core.js"), "utf8"));

const C = globalThis.RicochetCore;
const engines = globalThis.RICOCHET_DEFAULTS;
const config = Object.assign({}, globalThis.RICOCHET_DEFAULT_CONFIG);
const byId = (id) => engines.find((e) => e.id === id);

// Detection and query extraction.
const google = C.detectEngine("https://www.google.fr/search?q=hello%20world", engines);
assert.strictEqual(google.id, "google");
assert.strictEqual(C.extractQuery("https://www.google.fr/search?q=hello%20world", google), "hello world");
assert.strictEqual(C.detectEngine("https://example.com/", engines), null);

// Vertical detection covers both modern (udm) and legacy (tbm) Google URLs.
assert.strictEqual(C.detectVertical("https://www.google.com/search?q=x&udm=2", google), "images");
assert.strictEqual(C.detectVertical("https://www.google.com/search?q=x&tbm=isch", google), "images");
assert.strictEqual(C.detectVertical("https://www.google.com/search?q=x&udm=7", google), "videos");
assert.strictEqual(C.detectVertical("https://www.google.com/search?q=x", google), "web");

// Switching from Google Images lands on the target's Images tab.
const vertical = C.detectVertical("https://www.google.com/search?q=lake&udm=2", google);
const yandex = C.buildTargetUrl(byId("yandex"), vertical, "lake");
assert.strictEqual(yandex.url, "https://yandex.com/images/search?text=lake");
assert.strictEqual(yandex.usedFallback, false);

// An engine without the current tab falls back to web.
const yandexNews = C.buildTargetUrl(byId("yandex"), "news", "x");
assert.strictEqual(yandexNews.url, "https://yandex.com/search/?text=x");
assert.strictEqual(yandexNews.usedFallback, true);

// Ordering and targets.
assert.deepStrictEqual(
  C.orderEngines(Object.assign({}, config, { order: ["yandex", "bing"] }))
    .slice(0, 2)
    .map((e) => e.id),
  ["yandex", "bing"]
);
const targets = C.resolveTargets(google, Object.assign({}, config, { disabledEngines: [] }));
assert.ok(!targets.some((e) => e.id === "google"));
assert.strictEqual(targets.length, engines.length - 1);

const disabled = C.resolveTargets(google, Object.assign({}, config, { disabledEngines: ["bing"] }));
assert.ok(!disabled.some((e) => e.id === "bing"));

console.log("All core tests passed.");
