// The browser as a modal and the parameter url (docs/spec/modal.md): a tab or a modal that an address opened opens it, and a modal that a
// program opened for a sign-in shows that it is done when its page reaches the callback of the program, an http address of a loopback host
// whose origin is not the origin that the modal opened with, and closes three seconds later unless the person keeps it.
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import test from "node:test";
import { START, TAB_PAGE, callsOf, createRegion, documentState, openTab, pushState } from "./fixtures/view.mjs";

const MODAL = { name: "@modal", opener: "tab-terminal" };
const doneLine = (view) => view.window.document.body.querySelector("div").shadowRoot.querySelector("#done");

async function opened(t, params, dialog = null) {
  const region = createRegion();
  const view = await openTab(t, { region, start: { ...START, params, ...(dialog === null ? {} : { dialog }) } });
  await view.load(TAB_PAGE);
  await view.logged("plugin.browser.start");
  return { view, region };
}

test("a tab opened with the parameter url opens that address and not the home setting", async (t) => {
  const { region } = await opened(t, { url: "https://sign.test/authorize" });
  assert.deepEqual(region.loads, ["https://sign.test/authorize"]);
});

test("a modal whose page reaches the loopback callback shows that it is done and closes three seconds later", { timeout: 10000 }, async (t) => {
  const { view } = await opened(t, { url: "https://sign.test/authorize" }, MODAL);
  assert.equal(doneLine(view).hidden, true);
  await pushState(view, documentState("http://localhost:53682/callback?code=abc"));
  assert.equal(doneLine(view).hidden, false, "the done line is hidden after the callback");
  assert.match(doneLine(view).textContent, /완료되었습니다\. 3초 뒤에 닫습니다\./);
  assert.deepEqual(callsOf(view, "runtime.dialog.close"), [], "the modal closed before it showed that it is done");
  await wait(3200);
  assert.deepEqual(callsOf(view, "runtime.dialog.close"), [{ result: null }]);
});

test("열어 두기 keeps a done modal open", { timeout: 10000 }, async (t) => {
  const { view } = await opened(t, { url: "https://sign.test/authorize" }, MODAL);
  await pushState(view, documentState("http://127.0.0.1:53682/callback?code=abc"));
  assert.equal(await view.request("browser.modal.keep", {}), true);
  assert.equal(doneLine(view).textContent.startsWith("완료되었습니다."), true);
  await wait(3200);
  assert.deepEqual(callsOf(view, "runtime.dialog.close"), []);
  assert.equal(await view.request("browser.modal.keep", {}), false, "a second keep found a waiting close");
});

test("a loopback page of the origin that the modal opened with, a page that loads and a tab are not done", { timeout: 10000 }, async (t) => {
  const { view } = await opened(t, { url: "http://127.0.0.1:47391/authorize?client_id=x" }, MODAL);
  await pushState(view, documentState("http://127.0.0.1:47391/authorize?client_id=x&deny=0"));
  await pushState(view, documentState("http://127.0.0.1:53682/callback?code=abc", { loading: true }));
  assert.equal(doneLine(view).hidden, true, "a page of the opened origin or a page that loads is done");
  await pushState(view, documentState("http://127.0.0.1:53682/callback?code=abc"));
  assert.equal(doneLine(view).hidden, false);
});

test("a tab whose page reaches a loopback address shows nothing and never closes", { timeout: 10000 }, async (t) => {
  const { view } = await opened(t, { url: "https://sign.test/authorize" });
  await pushState(view, documentState("http://localhost:53682/callback?code=abc"));
  assert.equal(doneLine(view).hidden, true);
  assert.equal(await view.request("browser.modal.keep", {}), false);
});
