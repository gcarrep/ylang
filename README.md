# Ylang

Open [walkthrough/index.html](walkthrough/index.html) in a modern browser with WebGL enabled. The `walkthrough/` folder is self-contained and works offline; keep its files together. Some phone file managers restrict local JavaScript. In that case serve this folder on a trusted local network with `python -m http.server 8080 --directory walkthrough`, then open the computer's LAN address on the phone. Stop the server with Ctrl+C.

Drag or use arrow keys to look, WASD to walk, Shift to move faster, and 1–9 or the view buttons to jump to a view. Rooms contains the remaining destinations. On touch screens, drag to look and use the thumbstick to walk. Doors open as you approach. The bulb button or L opens lighting controls for day, dusk, night and individual circuits; H opens help.

The settings button offers optional body-camera motion and footsteps, both off initially. Footsteps use locally bundled, trimmed and level-adjusted CC0 recordings: sturmankin’s [ceramic](https://freesound.org/people/sturmankin/sounds/272157/) and [wood](https://freesound.org/people/sturmankin/sounds/273374/), conleec’s [grass](https://freesound.org/people/conleec/sounds/149233/) and Félix Blume’s [gravel](https://freesound.org/people/felix.blume/sounds/705738/). These recordings are dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

## Make changes with Codex

Open this project folder in Codex and describe your changes, such as adjusting a wall or the garden while keeping walking paths clear. `walkthrough/custom.js` is the starting point for custom geometry. Dimensions are metres: X is left/right, Y is up, and Z points toward the terrace. The deck is at Y=0 and the indoor floor at Y=0.1. `box(x,y,z,width,height,depth,color)` creates geometry, `obstacle(x,z,width,depth)` adds an optional walking barrier, and `flush()` finishes the batch. Keep custom additions before `lighting.js` and `walk.js` in the page. Ask Codex to check views, collisions and lighting after changes.

`villa.js` defines the shell and floor, `bathrooms.js` the fixed fixtures, `island.js` and `garden.js` the landscape, `lighting.js` the lighting controls, and `walk.js` the views and movement. `vendor/` contains the local Three.js library and license.

## Rebuild daylight and reflections

The runtime does not require developer tools. The separate `bake/` and `tests/` directories reproduce the lighting with Node.js, Python with NumPy, ImageMagick (`magick`), a C++17 compiler with OpenMP, and libwebp. Capturing reflections additionally requires Playwright and a browser with working WebGL. From the project root:

```sh
bake/run 64 24
tests/run bake/probe.cjs
node tests/public.cjs
node tests/lighting.cjs
tests/run tests/navigation.cjs
```

Set `NODE_PATH` to a directory containing Playwright. The browser harness defaults to Chrome; to use Playwright's Firefox instead, set `TEST_BROWSER=firefox` and, if needed, `FIREFOX` to its executable path. Firefox must support WebGL; the harness uses an available display when `DISPLAY` is set. The mobile viewport test uses a touch-enabled viewport on Firefox; it does not emulate a mobile browser user agent. Intermediate files are written to `tests/local/`. The first command generates `walkthrough/daylight.js` from the empty shell; the second captures a fallback `walkthrough/probe.js` from the resulting scene. Both are embedded locally so the walkthrough runs offline. Rebuild after changing shell geometry or permanent objects that should cast baked shadows, and regenerate the probe after changes visible in reflections. The supplied baker selects the static shell; custom additions must be included in its exporter and mesh selection to participate in the bake. The floor and glass also use live view-dependent reflections. Baked daylight covers the main shell; other surfaces use dynamic lighting. `OMP_NUM_THREADS` and `OMP_THREAD_LIMIT` control bake parallelism, both defaulting to two.
