# Third-party data notices

## PB2002 plate boundaries and polygons

- **Used in**: `data/plate-boundaries.json`, `data/plate-polygons.json`, `data/plate-meta.json`
- **Model**: Bird, P. (2003), *An updated digital model of plate boundaries*,
  Geochemistry, Geophysics, Geosystems.
- **GeoJSON collection**: [fraxen/tectonicplates](https://github.com/fraxen/tectonicplates)
  (data prepared by Hugo Ahlenius, Nordpil).
- **Additional source files**: `original/PB2002_steps.dat.txt` (boundary
  classes/lengths) and `original/PB2002_poles.dat.txt` (Euler poles) from the
  same repository.
- **Licence**: Open Data Commons Attribution License 1.0 —
  <https://opendatacommons.org/licenses/by/1-0/>
- **Attribution**: Peter Bird (2003); Hugo Ahlenius, Nordpil.
- **Changes made**: line coordinates quantised to 0.01°; consecutive duplicate
  points removed; each of the 241 segments classified as divergent,
  convergent or transform from the class codes (OSR/CRB, SUB/OCB/CCB,
  OTF/CTF) in `original/PB2002_steps.dat.txt`; segment length computed from
  the coordinates. Plate polygons use 51 plates (10 major plus 41 small),
  quantised to 0.1°, and are used for both the in-app plate detail window and
  the semi-transparent plate fill overlay. Euler poles come from
  `original/PB2002_poles.dat.txt`. Areas for the 10 major plates use common
  published approximations; small-plate areas are estimated from the
  outlines. No geometry was re-drawn.

This notice must remain with any redistribution of the files.
