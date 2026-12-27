# Changing the room

The workbench is a set of pictures in `room/`, made from the 3D scene in `src/scene.js`.

1. Bundle `src/scene.js` with esbuild (needs `three`, `n8ao`, `postprocessing`) next to `render.html`, and serve that folder on port 8130 with `src`, `fonts`, `ryu.jpg` and `cnc.bin` inside it.
2. `node export.js d|m night lamp` photographs one mood into `work/raw` (`d` desktop, `m` phone; `night` and `lamp` are 0 or 1). Run all eight.
3. `python3 pack.py` cuts out the moving pieces and writes `room/` and `work/raw/layout.json`.
4. `build.sh` puts the layout into `src/room.js`, bundles `js/` and updates the version in `index.html`.

Paths assume you run from the top of the repository, with `work/` as a scratch folder.
