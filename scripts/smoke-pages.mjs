import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createPagesServer } from "./serve-dist.mjs";

const distDirectory = fileURLToPath(new URL("../dist", import.meta.url));

assert.ok(existsSync(`${distDirectory}/index.html`), "dist/index.html is missing");
assert.ok(existsSync(`${distDirectory}/404.html`), "dist/404.html is missing");

const server = createPagesServer();
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

const { port } = server.address();
const origin = `http://127.0.0.1:${port}`;

const fetchText = async (path) => {
  const response = await fetch(`${origin}${path}`);
  return { status: response.status, text: await response.text() };
};

try {
  const index = await fetchText("/markit/");
  assert.equal(index.status, 200, "base returned non-200");
  assert.match(index.text, /<div id="root"><\/div>/, "shell markup missing");
  assert.match(index.text, /\/markit\/assets\//, "base-prefixed assets missing");

  const assetPath = index.text.match(/src="([^"]+\.js)"/)?.[1];
  assert.ok(assetPath, "script asset missing from index");
  const asset = await fetch(`${origin}${assetPath}`);
  assert.equal(asset.status, 200, "script asset returned non-200");

  const manifest = await fetch(`${origin}/markit/manifest.webmanifest`);
  assert.equal(manifest.status, 200, "manifest returned non-200");
  const manifestJson = await manifest.json();
  assert.equal(manifestJson.start_url, "/markit/", "manifest start_url");
  assert.equal(manifestJson.scope, "/markit/", "manifest scope");

  const worker = await fetch(`${origin}/markit/sw.js`);
  assert.equal(worker.status, 200, "service worker returned non-200");
  assert.match(await worker.text(), /index\.html/, "service worker fallback missing");

  const icon = await fetch(`${origin}/markit/icons/icon-192.png`);
  assert.equal(icon.status, 200, "192 icon returned non-200");

  const deepLink = await fetchText("/markit/read?path=Notes%2Ftest.md");
  assert.equal(deepLink.status, 404, "deep link should use the 404 document");
  assert.match(
    deepLink.text,
    /<div id="root"><\/div>/,
    "deep link did not return the app shell",
  );
  assert.match(
    deepLink.text,
    /\/markit\/assets\//,
    "deep link shell is missing base-prefixed assets",
  );

  console.log("Pages smoke passed: base, assets, manifest, worker, icons, deep link.");
} finally {
  await new Promise((resolve) => server.close(resolve));
}
