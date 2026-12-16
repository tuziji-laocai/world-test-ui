# Changelog

## [Unreleased]

### Changed

- Upgraded the land mask to Natural Earth 1:50m (0.05° quantised, ~1.4k rings) and the desktop texture to 4096×2048 for sharper coastlines.
- Softened the coastline stroke and lowered far-side opacity so the front plates read more clearly.
- Fixed inverted wheel zoom (scrolling up now zooms in) and double-click zoom direction.


### Added

- Plugin contract with auto-discovery (`src/plugins/*.plugin.ts`), ordering, validation and per-plugin failure isolation.
- Built-ins migrated to plugins; `main.ts` no longer registers tools, layers or viewpoints.
- UI slots (`addStageOverlay`, `addHeaderAction`) for plugin contributions.
- Copyable templates and `pnpm new:plugin` generator for tool/layer/viewpoint/blank plugins.
- Knowledge data packs: JSON files in `data/knowledge/` are auto-discovered, each top-level category becomes a layer, and points are clickable with details.
- Unified layer panel replacing footer checkboxes, with swatches and a layer count.
- `pnpm new:plugin knowledge <name>` data-pack template.
- Knowledge entries can carry GeoJSON-style LineString, MultiLineString, Polygon and MultiPolygon geometry; lines are densified along great circles, polygons are triangulated, subdivided and projected to the sphere, and both are clickable.
- Sample line/polygon entries (Himalaya, Sahara, Ring of Fire).
- Solar day/night terminator: NOAA subsolar point, custom globe shader, sun marker, and a time-of-day slider with "now" and "locate the sun" actions.
- Solar playback: play/pause, 1× real time, 60× and 600× speeds, second-precision clock, and slider synchronization.
- Solar date picker: any date, preserves the time of day, and midnight rollover updates the date automatically.
- 2D Canvas fallback (`MapBackend`): equirectangular map with pan/zoom, land/coast, graticule, plate boundaries, knowledge geometry, solar shading, select/query tools, layer panel and the same solar controls. Auto-switches when WebGL fails; `?2d` forces it. Shares data and detail building with the 3D view.
- Header 3D / 2D switch with `sessionStorage` state restore for solar time, layers, active tool and playback speed; 3D is disabled when WebGL is unavailable.
- Tectonic plate knowledge pack: 10 major plates with type, approximate area, representative point and boundary notes; new `构造板块` layer in both 3D and 2D.
- Plate detail modal: clicking a plate marker opens a flat PB2002 outline map plus a procedurally generated schematic contour image (clearly labelled as non-real elevation); works in 3D and 2D.
- Small plates: 41 additional PB2002 small plates (Caribbean, Cocos, Juan de Fuca, Scotia, etc.); all 51 plates share the `构造板块` layer and have plan/contour detail and marker click support. Small plates use the second-level category `小板块`.
- Plate surfaces: equirectangular plate-fill overlay on the 3D globe, direct Canvas fills in 2D, major-plate name labels, selected gold highlight, and clickable plate regions in both views.
- Plate hierarchy: major/small marker styles, layer item counts, major/small legend, and a searchable/filterable plate browser.
- Boundary types: classified PB2002 boundary steps into divergent/convergent/transform, coloured 3D/2D lines, legend, and clickable boundary detail cards with class/length/adjacent plates.
- Plate metadata: type, approximate area, neighbours and Euler poles; structured detail rows, info-card "view plan"/"locate" actions, and richer small-plate summaries.
- Rendering sharpness pass: plate fill texture 2048→4096 with anisotropy 8 and vector plate outlines, lighter fill opacity, 1024px label sprites without mipmaps, 3D pixel-ratio cap 2.5, 2D DPR cap 3, and a stronger coastline stroke.
- Plate literature content: literature-based summaries for all 51 plates (10 major + 41 small), with lithosphere/crust, motion, boundaries, geological features and clickable references.
- Layer groups: layer metadata (`group`, `source`, `license`, `updated`), a `底图 / 构造 / 自然 / 海洋 / 人文` tree, parent tri-state toggles, per-layer counts and source tooltips; dynamic legend.
- Terrain/bathymetry: NOAA ETOPO1 0.25° downsampled relief texture, sun-aware shader overlay in 3D and translucent base in 2D.
- Earthquakes and volcanoes: USGS M6+ 1970–2026 (7,962 points) and Smithsonian GVP Holocene (1,209) point layers with clickable details, depth/magnitude colours and dynamic legend.
- Faults and seafloor age: GEM major active faults (4,677 lines, >=50 km, slip-type colours) and EarthByte seafloor-age isochrons (1,316 lines, age-band colours); 3D LineSegments and 2D polylines, clickable details and dynamic legends. Hidden layers no longer intercept 3D picking.
- Lazy layer loading: earthquake, volcano, fault, seafloor-age and terrain data/assets now load on first visibility via dynamic imports / TextureLoader; initial JS chunk dropped from ~2.9 MB to ~413 KB. Layer panel shows a loading badge, and pickables are rebuilt after async layers finish.
- Layer tree cleanup: collapsible groups (default only 底图 open), disclosure arrow + separate parent tri-state checkbox, indented children with tree guide, logical child order, hidden single-item counts, preserved panel scroll and open state. Removed the plate sub-legend row; details remain in the tooltip and plate browser.
- Ocean expansion: 20 simplified major surface currents with warm/cold colours; 2D smooth glow lines with repeated white arrowheads and ten major-current names; 3D tube ribbons with end arrowheads and camera-facing names; ocean knowledge expanded from 1 to 7 entries (trenches, ridges, seamount chain, Great Barrier Reef, Sargasso Sea); lazy-loaded current data and ocean overlays.
- HYCOM field v1: five 2026-12-10–14 12Z global surface U/V snapshots (0.48°, 750×355, int16), in-layer data-time selector/playback, per-frame lazy loading and in-memory cache, click-to-sample speed/direction, 2D/3D arrows coloured by speed, `CurrentFieldSource` + `times/frames` manifest + `VITE_CURRENTS_BASE`.
- SST field v1: five 2026-12-10–14 NOAA OISST daily 0.5° snapshots, 3D sun-aware overlay and 2D translucent image, time selector/playback, SST colour scale, `SstSource` + `VITE_SST_BASE`.

- PB2002 plate boundary layer with subduction zones highlighted, toggled from the footer.
- Layer toggles are now generated from the registered layers, with a legend for boundaries.
- PB2002 provenance, ODC-BY attribution and a third-party notice.

## [0.1.0] - 2026-12-08

### Added

- Transparent globe with continental / oceanic crust texture and a faint far hemisphere.
- Drag-to-rotate, wheel / pinch zoom, double-click zoom, inertial spin.
- Tool plugin registry with built-in move, select and query tools.
- Measurement example plugin (great-circle distance and initial bearing).
- Graticule layer, hover readout, place details rail.
- Viewpoint packs with provenance validation (official packs require an approval number).
- Natural Earth 110m schematic land data, unit tests, typecheck, CI and GitHub Pages workflow.
