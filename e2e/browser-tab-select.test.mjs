// The window check of browser.tab.select (checklist P124): in each application, the tabs status of a card with two browser tabs lists
// both, selecting one makes it the active tab of its card and the selected row of the status, and a request without a tab is refused.
// The check judges by the command results, the core.grid card and the browser.tabs status, and every wait ends on a status.
import assert from "node:assert/strict";
import test from "node:test";

import { APPS, open } from "@soksak/window-check/app.mjs";
import { fresh } from "@soksak/window-check/start.mjs";

const LIMIT = 120000;

/** The card of the surface in the grid, with its tabs. */
async function cardOf(s, tab) {
  const card = (await s.get("core.grid")).cards.find((item) => item.tabs.some((entry) => entry.tab === tab));
  assert.ok(card, `no card holds the tab ${tab}`);
  return card;
}

for (const app of Object.values(APPS)) {
  test(`${app.name}: browser.tab.select makes the tab the active tab of its card and refuses a request without a tab`, { timeout: LIMIT }, async (t) => {
    const s = await open(t, app);
    await fresh(s, {});

    // A card with two browser tabs: the surface opens beside the focused card, and a second browser tab joins its card.
    const focused = (await s.get("core.grid")).cards.find((card) => card.focused);
    assert.ok(focused, "the start layout has no focused card");
    const { tab: first } = await s.run("core.layout.open", { card: focused.id, plugin: "browser", side: "right" });
    const card = await cardOf(s, first);
    await s.run("core.card.add-tab", { card: card.id, plugin: "browser" });
    const browserTabs = (await cardOf(s, first)).tabs.filter((entry) => entry.plugin === "browser").map((entry) => entry.tab);
    assert.equal(browserTabs.length, 2, `the card holds ${browserTabs.length} browser tabs, not two`);
    const [, second] = browserTabs;
    assert.ok(second !== first, "the second browser tab has the identifier of the first");

    // The tabs status of the card lists both tabs, and the first is the one that the card selects now.
    await s.until("browser.tabs", (value) => value.elements[0].items.length === 2, "the tabs status does not list both browser tabs", { surface: first });

    // Selecting the first tab makes it the active tab of the card and the selected row of the status.
    assert.equal(await s.run("browser.tab.select", { tab: first }, first), null, "browser.tab.select did not return null");
    await s.until("core.grid", (value) => (value.cards.find((item) => item.id === card.id)?.active) === first,
      "the card did not make the first browser tab active", {});
    await s.until("browser.tabs", (value) => value.elements[0].items.find((item) => item.key === first)?.selected === true,
      "the tabs status does not select the first browser tab", { surface: first });

    // Selecting the second tab reverses the selection.
    await s.run("browser.tab.select", { tab: second }, first);
    await s.until("core.grid", (value) => (value.cards.find((item) => item.id === card.id)?.active) === second,
      "the card did not make the second browser tab active", {});
    await s.until("browser.tabs", (value) => value.elements[0].items.find((item) => item.key === second)?.selected === true,
      "the tabs status does not select the second browser tab", { surface: first });

    // A request without a tab is refused before the card is asked.
    await assert.rejects(() => s.run("browser.tab.select", { tab: "" }, first), /browser\.tab\.select requires a tab/,
      "a request with an empty tab was not refused by the command");
  });
}
