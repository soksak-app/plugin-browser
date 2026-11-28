// The window check of the browser sections (checklist P124): in each application, the card sidebar of the browser shows the four
// sections DOM, network, tabs and history. Each section follows the browser surface, which is judged by the state of the section
// status browser.section, and each section's list reports the state of the document through the declared statuses. No pixels are
// judged, and every wait ends on a status.
import assert from "node:assert/strict";
import test from "node:test";

import { APPS, open } from "@soksak/window-check/app.mjs";
import { cardSidebar, fresh } from "@soksak/window-check/start.mjs";
import { CONTENT_TITLE, servePages } from "./fixtures/pages.mjs";

const SECTIONS = Object.freeze(["browser.dom", "browser.network", "browser.tabs", "browser.history"]);
const LIMIT = 120000;

/** The surface id of a section: `<space id>/<sidebar id>/<section id>`, found among the surfaces that core.surfaces lists. */
async function sectionSurface(s, sidebar, section) {
  const surfaces = await s.get("core.surfaces");
  const found = surfaces.map((item) => item.surface).filter((surface) => surface.endsWith(`/${sidebar}/${section}`));
  assert.equal(found.length, 1, `section ${section} of sidebar ${sidebar} has ${found.length} surfaces: ${JSON.stringify(found)}`);
  return found[0];
}

for (const app of Object.values(APPS)) {
  test(`${app.name}: the browser sections follow the browser surface and report its document`, { timeout: LIMIT }, async (t) => {
    const s = await open(t, app);
    await fresh(s, {});
    const pages = await servePages(s);

    const focused = (await s.get("core.grid")).cards.find((card) => card.focused);
    assert.ok(focused, "the start layout has no focused card");
    const { tab: surface } = await s.run("core.layout.open", { card: focused.id, plugin: "browser", side: "right" });
    await s.run("browser.navigate", { url: pages["/content"] }, surface);
    await s.until("browser.location", (value) => value.url === pages["/content"] && !value.loading && value.title === CONTENT_TITLE,
      "the content document did not load", { surface });

    const [sidebar] = await cardSidebar(s, { plugin: "browser", sections: [...SECTIONS] });
    for (const section of SECTIONS) {
      const sectionId = await sectionSurface(s, sidebar, section);
      await s.until("browser.section", (value) => value?.section === section && value.state === "followed",
        `section ${section} did not follow the browser surface`, { surface: sectionId });
    }

    // The DOM section reads the elements of the document region, the network section its requests, the tabs section the tab of
    // the card and the history section the entries of the session history.
    await s.until("browser.elements", (value) => JSON.stringify(value).includes(CONTENT_TITLE),
      "the DOM status does not report the content of the document", { surface });
    await s.until("browser.requests", (value) => JSON.stringify(value).includes("/content"),
      "the network status does not report the request of the document", { surface });
    const tabs = await s.get("browser.tabs", surface);
    assert.equal(tabs.elements[0].items.length, 1, "the tabs status lists a tab count other than the one browser tab of the card");
    assert.equal(tabs.elements[0].items[0].selected, true, "the tabs status does not select the browser tab");
    await s.until("browser.history", (value) => JSON.stringify(value).includes(pages["/content"]),
      "the history status does not list the content document", { surface });
  });
}
