// The window check of browser.capture (checklist P124): in each application, a still, a scroll and a sequence capture of a loaded
// document write PNG files under the logs/captures folder of the configuration directory, and the replies name them with the declared
// fields. The check judges the reply fields, the file format from the PNG signature and header, and the size from the header, never
// the pixels. A capture of an empty document and a request without a declared mode or bound are refused.
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import test from "node:test";

import { APPS, open } from "@soksak/window-check/app.mjs";
import { fresh } from "@soksak/window-check/start.mjs";
import { CONTENT_TITLE, servePages } from "./fixtures/pages.mjs";

const LIMIT = 120000;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The width and height of a PNG file from its IHDR chunk, after the format check of its signature. */
function pngSize(path) {
  const bytes = readFileSync(path);
  assert.ok(bytes.subarray(0, 8).equals(PNG_SIGNATURE), `${path} is not a PNG file`);
  assert.equal(bytes.subarray(12, 16).toString("latin1"), "IHDR", `${path} has no IHDR chunk`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

for (const app of Object.values(APPS)) {
  test(`${app.name}: browser.capture writes still, scroll and sequence PNG files named by the reply and refuses invalid requests`, { timeout: LIMIT }, async (t) => {
    const s = await open(t, app);
    await fresh(s, {});
    const pages = await servePages(s);
    const folder = join(app.configDir, "logs", "captures");
    const written = [];
    s.cleanup(() => { for (const path of written) rmSync(path, { force: true }); });

    const focused = (await s.get("core.grid")).cards.find((card) => card.focused);
    assert.ok(focused, "the start layout has no focused card");
    const { tab: surface } = await s.run("core.layout.open", { card: focused.id, plugin: "browser", side: "right" });

    // An empty document has no capture: the command refuses it while the location holds no address.
    await s.until("browser.location", (value) => value.url === "" && !value.loading, "the browser did not reach its empty state", { surface });
    await assert.rejects(() => s.run("browser.capture", { mode: "still" }, surface), /empty document/,
      "a capture of an empty document was not refused");

    await s.run("browser.navigate", { url: pages["/content"] }, surface);
    await s.until("browser.location", (value) => value.url === pages["/content"] && !value.loading && value.title === CONTENT_TITLE,
      "the content document did not load", { surface });

    // A still capture names one PNG of the region viewport, written under the captures folder of the configuration directory.
    const still = await s.run("browser.capture", { mode: "still" }, surface);
    assert.equal(typeof still.path, "string", "the still reply has no path");
    written.push(still.path);
    assert.equal(dirname(still.path), folder, `the still capture is not under ${folder}: ${still.path}`);
    assert.ok(existsSync(still.path), `the still capture file ${still.path} does not exist`);
    const stillSize = pngSize(still.path);
    assert.ok(Number.isInteger(stillSize.width) && stillSize.width > 0 && stillSize.height > 0,
      `the still capture has no positive size: ${JSON.stringify(stillSize)}`);

    // A scroll capture names one PNG of the whole document, stitched at the width of the region, so its width equals the still width.
    const scroll = await s.run("browser.capture", { mode: "scroll" }, surface);
    assert.equal(typeof scroll.path, "string", "the scroll reply has no path");
    written.push(scroll.path);
    assert.equal(dirname(scroll.path), folder, `the scroll capture is not under ${folder}: ${scroll.path}`);
    const scrollSize = pngSize(scroll.path);
    assert.equal(scrollSize.width, stillSize.width, "the scroll capture has a width other than the region width");
    assert.ok(scrollSize.height > 0, "the scroll capture has no height");

    // A sequence names its frames in capture order, and count is the number of frames.
    const sequence = await s.run("browser.capture", { mode: "sequence", every: 200, count: 2 }, surface);
    assert.equal(sequence.count, 2, `the sequence counted ${sequence.count} frames, not two`);
    assert.equal(sequence.frames.length, 2, `the sequence named ${sequence.frames.length} frames, not two`);
    sequence.frames.forEach((path, index) => {
      written.push(path);
      assert.equal(dirname(path), folder, `frame ${index + 1} is not under ${folder}: ${path}`);
      assert.ok(basename(path).endsWith(`-${index + 1}.png`), `frame ${index + 1} is not named with its number: ${path}`);
      assert.deepEqual(pngSize(path), stillSize, `frame ${index + 1} has a size other than the region`);
    });

    // The command refuses a mode that it does not declare and a sequence without a bound, before the region is asked.
    await assert.rejects(() => s.run("browser.capture", { mode: "zoom" }, surface), /browser\.capture mode zoom is not declared/,
      "an undeclared mode was not refused");
    await assert.rejects(() => s.run("browser.capture", { mode: "sequence", every: 200 }, surface), /sequence requires count or for/,
      "a sequence without a bound was not refused");
  });
}
