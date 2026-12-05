# Addresses and the modal

[한국어](modal.ko.md)

The browser serves the plugin category `web` of core (core `docs/spec/plugins.md#plugin-categories`): `plugin.json` lists `web` in
`categories`, declares `surface.params` with the string `url`, and declares `surface.presentations` `["tab", "modal"]`, so core opens
an address in a browser tab or in a modal over the window (core `docs/spec/plugins.md#presentations`), and `sok open` opens there the
addresses that the programs of a terminal open (core `docs/spec/cli.md#opening-an-address`).

## The parameter url

A tab or a modal starts with the parameter `url`, an absolute `http` or `https` address, when an address opened it. The view opens, in
this order, the stored address of its tab state, the parameter `url` and the setting `home`, and records `plugin.browser.start` with the
source `restored`, `params` or `home`. A parameter `url` that is not an `http` or `https` address is refused at the start of the view
with `the parameter url of browser tab <surface> is no http or https address: <value>`. The parameter is the address that the tab opened
with and stays so while the page moves on: the tab state keeps the address that the page reached.

## The modal

A view whose start value `dialog` has the name `@modal` is a modal. Core draws its frame with the head, 탭으로 열기, the other places and
닫기; the page of the browser draws its address bar and its document below the head, as in a tab.

A program that opens an address for a sign-in waits for the page to come back to it on a local callback address. The page of the modal is
done when its document state, loaded and without an error, shows an `http` address of a loopback host, `127.0.0.1`, `localhost` or
`[::1]`, whose origin is not the origin of the parameter `url`: the origin of the opened address is excluded, so a sign-in page served on
the loopback host, such as one of a local server, is not done at its own address. A done modal shows the line
`완료되었습니다. 3초 뒤에 닫습니다.` with the button 열어 두기 below the address bar (element `browser.modal.done`), records
`plugin.browser.modal.done` with the address, and closes itself with `runtime.dialog.close` three seconds later, recording
`plugin.browser.modal.close`. 열어 두기 runs `browser.modal.keep`, which cancels the close, leaves the line `완료되었습니다.` and answers
`true`; with no close waiting it answers `false`. A modal is done once; a tab is never done.

Reason: the person sees that the flow ended before the modal closes, and the page that the callback shows stays readable for that time;
the modal never closes while the page has not reached the callback, because the person may still need it, and 닫기 of the head closes it
at any time.
