# Third-party data notices

## PB2002 plate boundaries

- **Used in**: `data/plate-boundaries.json`
- **Model**: Bird, P. (2003), *An updated digital model of plate boundaries*,
  Geochemistry, Geophysics, Geosystems.
- **GeoJSON collection**: [fraxen/tectonicplates](https://github.com/fraxen/tectonicplates)
  (data prepared by Hugo Ahlenius, Nordpil).
- **Licence**: Open Data Commons Attribution License 1.0 —
  <https://opendatacommons.org/licenses/by/1-0/>
- **Attribution**: Peter Bird (2003); Hugo Ahlenius, Nordpil.
- **Changes made**: line coordinates quantised to 0.01°; consecutive duplicate
  points removed; segments grouped into `subduction` and generic `boundary`
  using the `Type` field of the source GeoJSON. No geometry was re-drawn.

This notice must remain with any redistribution of the file.
