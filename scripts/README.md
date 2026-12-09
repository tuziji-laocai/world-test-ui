# Scripts

Builds and tests do not regenerate geographic data; the shipped files are
committed artefacts with provenance recorded in `data/sources.md`.

## `data/land-50m.json`

Generated once from Natural Earth 1:50m land:

1. take the land polygons of the 1:50m release;
2. quantise each coordinate to 0.05° and drop consecutive duplicates;
3. store rings with at least 4 positions as flat integer pairs;
4. no dateline crossing is present in the source, so rings stay inside [-180, 180].

If you refresh the data, update `data/sources.md`, bump `version` in the JSON
when the shape changes, and run `pnpm test`.
