import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("production build emits the local Chemistry Hub shell", async () => {
  const html = await readFile(new URL("dist/index.html", root), "utf8");

  assert.match(html, /<title>Kemitek Chemistry Hub<\/title>/i);
  assert.match(html, /<div id="root"><\/div>/i);
  assert.match(html, /type="module"/i);
  assert.match(html, /\/assets\/index-[^"']+\.js/i);
  assert.match(html, /\/assets\/index-[^"']+\.css/i);
  assert.doesNotMatch(html, /https?:\/\/(?!127\.0\.0\.1|localhost)/i);
});

test("chromatography source keeps the local model boundary and safety language", async () => {
  const source = await readFile(
    new URL("app/ChromatographySection.tsx", root),
    "utf8",
  );

  assert.match(
    source,
    /http:\/\/127\.0\.0\.1:8080\/predict\/chromatography\/v1/,
  );
  assert.match(source, /Chromatography copilot/);
  assert.match(source, /normal-phase silica/i);
  assert.match(source, /confirm by TLC first/i);
  assert.match(source, /KetcherCanvas/);
  assert.doesNotMatch(source, /dangerouslySetInnerHTML/);
});

test("production assets include the Nox theme and bundled structure editor", async () => {
  const assetUrl = new URL("dist/assets/", root);
  const names = await readdir(assetUrl);
  const cssNames = names.filter((name) => name.endsWith(".css"));
  const jsNames = names.filter((name) => name.endsWith(".js"));

  assert.ok(cssNames.length >= 1, "expected at least one CSS bundle");
  assert.ok(
    jsNames.length >= 2,
    "expected the application and lazy editor bundles",
  );
  await Promise.all(names.map((name) => access(new URL(name, assetUrl))));

  const css = (
    await Promise.all(
      cssNames.map((name) => readFile(new URL(name, assetUrl), "utf8")),
    )
  ).join("\n");
  assert.match(css, /chromPage/);
  assert.match(css, /modelBadge/);
  assert.match(css, /tlcPlate/);
});
