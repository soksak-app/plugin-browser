// The window check of browser.boxes (checklist P124): in each application, a box query of a loaded document answers the reply of the
// document region, {total, truncated, boxes}, with the border box and the computed style of each match. A selector without matches
// answers zero, and a request that the command or the region refuses rejects with the declared error text. The check judges by the
// returned values and the browser.location status, never by pixels.
import assert from "node:assert/strict";
import test from "node:test";

import { APPS, open } from "@soksak/window-check/app.mjs";
import { fresh } from "@soksak/window-check/start.mjs";
import { CONTENT_TITLE, servePages } from "./fixtures/pages.mjs";

const LIMIT = 120000;
const PX = /^\d+(\.\d+)?px$/;

for (const app of Object.values(APPS)) {
  test(`${app.name}: browser.boxes answers the boxes and computed styles of a loaded document and refuses invalid requests`, { timeout: LIMIT }, async (t) => {
    const s = await open(t, app);
    await fresh(s, {});
    const pages = await servePages(s);

    const focused = (await s.get("core.grid")).cards.find((card) => card.focused);
    assert.ok(focused, "the start layout has no focused card");
    const { tab: surface } = await s.run("core.layout.open", { card: focused.id, plugin: "browser", side: "right" });
    await s.run("browser.navigate", { url: pages["/content"] }, surface);
    await s.until("browser.location", (value) => value.url === pages["/content"] && !value.loading && value.title === CONTENT_TITLE,
      "the content document did not load", { surface });

    // The paragraph of the document is one box, with a positive border box and a computed font size in pixels.
    const reply = await s.run("browser.boxes", { selector: "#body", properties: ["font-size"] }, surface);
    assert.equal(reply.total, 1, `the selector #body matched ${reply.total} elements, not one`);
    assert.equal(reply.truncated, false, "the reply of one match is truncated");
    assert.equal(reply.boxes.length, 1, `the reply holds ${reply.boxes.length} boxes for one match`);
    const [box] = reply.boxes;
    for (const name of ["x", "y", "width", "height"]) assert.ok(Number.isFinite(box[name]), `the box has no finite ${name}`);
    assert.ok(box.width > 0 && box.height > 0, `the box of #body has no area: ${JSON.stringify(box)}`);
    assert.match(box.style["font-size"], PX, `the computed font size of #body is not in pixels: ${box.style["font-size"]}`);

    // A selector without matches answers no box, and an empty property list answers an empty style.
    const none = await s.run("browser.boxes", { selector: "#absent", properties: [] }, surface);
    assert.deepEqual(none, { total: 0, truncated: false, boxes: [] }, "a selector without matches did not answer zero boxes");
    const bare = await s.run("browser.boxes", { selector: "#body", properties: [] }, surface);
    assert.deepEqual(bare.boxes[0].style, {}, "an empty property list returned a style");

    // The command refuses an empty selector before the region is asked, and the region refuses an invalid selector and an unknown property.
    await assert.rejects(() => s.run("browser.boxes", { selector: "", properties: [] }, surface), /browser\.boxes requires a selector/,
      "an empty selector was not refused by the command");
    await assert.rejects(() => s.run("browser.boxes", { selector: "((", properties: [] }, surface), /invalid selector/,
      "an invalid selector was not refused by the region");
    await assert.rejects(() => s.run("browser.boxes", { selector: "#body", properties: ["--not-a-property"] }, surface), /unknown style property/,
      "an unknown style property was not refused by the region");
  });
}
