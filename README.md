# Ylang

Open [walkthrough/index.html](walkthrough/index.html) in a modern browser with WebGL enabled. The `walkthrough/` folder is self-contained and works offline; keep its files together. Some phone file managers restrict local JavaScript. In that case serve this folder on a trusted local network with `python -m http.server 8080 --directory walkthrough`, then open the computer's LAN address on the phone. Stop the server with Ctrl+C.

Drag or use arrow keys to look, WASD to walk, Shift to move faster, and 1–9 or the view buttons to jump to a view. Rooms contains the remaining destinations. On touch screens, drag to look and use the thumbstick to walk. Doors open as you approach. The bulb button or L opens lighting controls for day, dusk, night and individual circuits; H opens help.

## Make changes with Codex

Open this project folder in Codex and describe your changes. For example, ask it to add a sofa, adjust the garden, or add a kitchen while keeping walking paths clear. `walkthrough/custom.js` is the starting point for custom geometry. Dimensions are metres: X is left/right, Y is up, and Z points toward the terrace. The deck is at Y=0 and the indoor floor at Y=0.1. `box(x,y,z,width,height,depth,color)` creates geometry, `obstacle(x,z,width,depth)` adds an optional walking barrier, and `flush()` finishes the batch. Keep custom additions before `lighting.js` and `walk.js` in the page. Ask Codex to check views, collisions and lighting after changes.

`villa.js` defines the shell and floor, `bathrooms.js` the fixed fixtures, `island.js` and `garden.js` the landscape, `lighting.js` the lighting controls, and `walk.js` the views and movement. `vendor/` contains the local Three.js library and license.

## Rebuild daylight and reflections

The runtime does not require developer tools. The separate `bake/` and `tests/` directories reproduce the lighting with Node.js, Playwright, Chrome, Python with NumPy, ImageMagick (`magick`), a C++17 compiler with OpenMP, and libwebp. From the project root:

```sh
bake/run 16 24
tests/run bake/probe.cjs
```

Set `NODE_PATH` to a directory containing Playwright and `CHROME` to the Chrome executable when the defaults in `tests/run` and `tests/browser.cjs` do not match your system. Intermediate files are written to `tests/local/`. The first command generates `walkthrough/daylight.js` from the empty shell; the second captures `walkthrough/probe.js` from the resulting scene. Both generated files are embedded locally so the walkthrough runs offline. Rebuild after changing shell geometry or permanent objects that should cast baked shadows, and regenerate the probe after changes visible in reflections. The supplied baker selects the static shell; custom additions must be included in its exporter and mesh selection to participate in the bake. Captured reflections approximate a fixed position and do not update for moving objects. The baked daylight covers the main shell; other surfaces use the original dynamic lighting.
