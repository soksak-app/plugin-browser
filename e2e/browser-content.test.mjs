// The window check of the browser content and navigation (checklist P124): in each application, an empty browser shows the declared
// instruction, and navigations load documents whose state the declared statuses report. The check judges by browser.content.read,
// browser.location and browser.history, never by pixels, and every wait ends on a status.
import assert from "node:assert/strict";
import test from "node:test";

import { APPS, open } from "@soksak/window-check/app.mjs";
import { fresh } from "@soksak/window-check/start.mjs";
import { CONTENT_TITLE, OTHER_TITLE, servePages } from "./fixtures/pages.mjs";

const EMPTY = Object.freeze({ kind: "empty", instruction: "주소를 입력하세요" });
const DOCUMENT = Object.freeze({ kind: "document", instruction: null });
const LIMIT = 120000;

/** Opens the browser beside the focused card of the start layout and returns its surface id. */
async function openBrowser(s) {
  const focused = (await s.get("core.grid")).cards.find((card) => card.focused);
  assert.ok(focused, "the start layout has no focused card");
  const { tab } = await s.run("core.layout.open", { card: focused.id, plugin: "browser", side: "right" });
  return tab;
}

/** The predicate of a location whose document has loaded: the address, no load in progress, no error and the document title. */
const loaded = (url, title) => (value) => value.url === url && !value.loading && value.error === null && value.title === title;

for (const app of Object.values(APPS)) {
  test(`${app.name}: an empty browser shows its instruction, and navigation loads, goes back, forward and to a history entry`, { timeout: LIMIT }, async (t) => {
    const s = await open(t, app);
    await fresh(s, {});
    const pages = await servePages(s);
    const surface = await openBrowser(s);

    await s.until("browser.location", (value) => value.url === "" && !value.loading && value.error === null,
      "the browser did not reach its empty state", { surface });
    assert.deepEqual(await s.run("browser.content.read", {}, surface), EMPTY);

    await s.run("browser.navigate", { url: pages["/content"] }, surface);
    await s.until("browser.location", loaded(pages["/content"], CONTENT_TITLE), "the content document did not load", { surface });
    assert.deepEqual(await s.run("browser.content.read", {}, surface), DOCUMENT);

    await s.run("browser.navigate", { url: pages["/other"] }, surface);
    await s.until("browser.location", loaded(pages["/other"], OTHER_TITLE), "the other document did not load", { surface });
    const history = await s.until("browser.history", (value) => value.elements[0].items.length === 3,
      "the history did not list the three entries of the navigations", { surface });
    assert.equal(history.elements[0].items.length, 3);

    // Back returns to the content document, and the forward status reports the entry that it left.
    assert.equal(await s.run("browser.back", {}, surface), true, "browser.back found no entry to go to");
    await s.until("browser.location", (value) => loaded(pages["/content"], CONTENT_TITLE)(value) && value.canGoForward === true,
      "back did not load the content document with a forward entry", { surface });

    assert.equal(await s.run("browser.forward", {}, surface), true, "browser.forward found no entry to go to");
    await s.until("browser.location", loaded(pages["/other"], OTHER_TITLE), "forward did not load the other document", { surface });

    // A reload keeps the document and the session history.
    const before = await s.get("browser.history", surface);
    await s.run("browser.reload", {}, surface);
    await s.until("browser.location", loaded(pages["/other"], OTHER_TITLE), "reload did not reach the other document again", { surface });
    const after = await s.get("browser.history", surface);
    assert.deepEqual(after.elements[0].items.map((item) => item.key), before.elements[0].items.map((item) => item.key),
      "reload changed the session history");

    // The history command loads the entry at its position, and the current entry loads nothing.
    assert.equal(await s.run("browser.history.go", { index: 0 }, surface), true, "history.go to the first entry started no load");
    await s.until("browser.location", loaded(pages["/content"], CONTENT_TITLE), "history.go did not load the first entry", { surface });
    assert.equal(await s.run("browser.history.go", { index: 0 }, surface), false, "history.go to the current entry started a load");
  });
}
