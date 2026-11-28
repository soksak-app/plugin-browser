# Capture

[한국어](capture.ko.md)

The command `browser.capture` writes a PNG image of the document region of the browser surface. This page states the still mode. The sequence and scroll modes are specified when their items run.

## Still

`browser.capture` takes `{mode: "still"}` and returns `{path}`, the path of one PNG file of the region viewport.

- The image is the region viewport at device pixels, cropped to the region rectangle that the composition reports.
- The host writes the file under `<config-dir>/logs/captures/`. The requester moves or removes the file, as it does with the still capture of a diagnostic build.
- The plugin holds no capture logic. The image comes from the capture operation of a document region of core.
- The command fails with the error `empty document` while `browser.location` reports no address.
