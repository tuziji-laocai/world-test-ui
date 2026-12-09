# Third-party data notices

## PB2002 plate boundaries and polygons

- **Used in**: `data/plate-boundaries.json`, `data/plate-polygons.json`
- **Model**: Bird, P. (2003), *An updated digital model of plate boundaries*,
  Geochemistry, Geophysics, Geosystems.
- **GeoJSON collection**: [fraxen/tectonicplates](https://github.com/fraxen/tectonicplates)
  (data prepared by Hugo Ahlenius, Nordpil).
- **Licence**: Open Data Commons Attribution License 1.0 —
  <https://opendatacommons.org/licenses/by/1-0/>
- **Attribution**: Peter Bird (2003); Hugo Ahlenius, Nordpil.
- **Changes made**: line coordinates quantised to 0.01°; consecutive duplicate
  points removed; segments grouped into `subduction` and generic `boundary`
  using the `Type` field of the source GeoJSON. Plate polygons use 51 plates
  (10 major plus 41 small plates), are quantised to 0.1°, and are used only for
  the in-app plate detail window. No geometry was re-drawn.

This notice must remain with any redistribution of the file.
