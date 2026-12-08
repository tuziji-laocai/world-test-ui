# Scripts

Builds and tests do not regenerate geographic data; the shipped files are
committed artefacts with provenance recorded in `data/sources.md`.

## `data/land-110m.json`

Generated once from Natural Earth 1:110m land:

1. take the land polygons of the 1:110m release;
2. simplify with Douglas–Peucker at a 0.18° tolerance;
3. quantise each coordinate to 0.1° and store flat integer pairs;
4. keep the Antarctic pole edge so the south cap stays closed.

If you refresh the data, update `data/sources.md`, bump `version` in the JSON
when the shape changes, and run `pnpm test`.
