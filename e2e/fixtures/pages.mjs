// Serves the documents that the window checks of the browser plugin load (checklist P124). Each document has its own title, so a
// check judges the loaded document by the title in browser.location, and the content of the page is never judged by pixels.
import { createServer } from "node:http";

export const CONTENT_TITLE = "SOKSAK BROWSER CONTENT";
export const OTHER_TITLE = "SOKSAK BROWSER OTHER";

const PAGES = Object.freeze({
  "/content": CONTENT_TITLE,
  "/other": OTHER_TITLE,
});

/** Starts a local server for the documents and returns the address of each page by its path. The server closes at cleanup. */
export async function servePages(s) {
  const server = createServer((request, response) => {
    const pathname = new URL(request.url, "http://127.0.0.1").pathname;
    const title = PAGES[pathname];
    if (title === undefined) { response.writeHead(404); response.end(); return; }
    response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    response.end(`<!doctype html><meta charset="utf-8"><title>${title}</title><p id="body">${title}</p>`);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  s.cleanup(() => new Promise((resolve, reject) => {
    server.closeAllConnections();
    server.close((error) => error ? reject(error) : resolve());
  }));
  const origin = `http://127.0.0.1:${server.address().port}`;
  return Object.fromEntries(Object.keys(PAGES).map((path) => [path, `${origin}${path}`]));
}
