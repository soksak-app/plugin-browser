# Capture

[한국어](capture.ko.md)

The command `browser.capture` writes a PNG image of the document region of the browser surface. This page states the still, scroll and sequence modes.

## Still

`browser.capture` takes `{mode: "still"}` and returns `{path}`, the path of one PNG file of the region viewport.

- The image is the region viewport at device pixels, cropped to the region rectangle that the composition reports.
- The host writes the file under `<config-dir>/logs/captures/`. The requester moves or removes the file, as it does with the still capture of a diagnostic build.
- The plugin holds no capture logic. The image comes from the capture operation of a document region of core.
- The command fails with the error `empty document` while `browser.location` reports no address.

## Scroll

`browser.capture` takes `{mode: "scroll"}` and returns `{path}`, the path of one PNG file of the whole document of the region.

- The image is stitched from still captures of the region viewport, taken at each vertical step of the document, and has the width of the region.
- The host steps the document scroll of the main frame. It restores the scroll position after the last step.
- A document no taller than the region viewport returns the path of its single capture.
- The host writes the file under `<config-dir>/logs/captures/`, as for the still mode.
- The plugin holds no capture logic. The stitching comes from the document region capture of core, which the native capture module composes.
- The command fails with the error `empty document` while `browser.location` reports no address.

## Sequence

`browser.capture` takes `{mode: "sequence", every, count}`, `{mode: "sequence", every, for}`, or both, and returns `{frames, count}`, where `frames` lists the PNG paths in capture order and `count` is their number.

- `every` is the interval between two captures in milliseconds. The command requires `every`, `count` or `for`, and the sequence ends at the first bound that it reaches: `count` captures, or `for` milliseconds from its start. A request without `every`, or without `count` and `for`, fails before the document region is asked.
- The host refuses an `every` below the minimum of the window's display, and the error names that minimum. The host reads the minimum at the request; the plugin holds no frame time.
- The host writes each frame under `<config-dir>/logs/captures/`, as for the still mode, and names it `<stem>-<n>.png` with `n` counted from 1 in capture order.
- A frame that fails to write ends the request with that error. The error names the frames written before it.
- The command fails with the error `empty document` while `browser.location` reports no address.
- The plugin holds no capture logic. The frames come from the document region capture of core, which paces them by the display frames of the window.
