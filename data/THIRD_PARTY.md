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


## NOAA ETOPO1

- **Used in**: `data/terrain.jpg`
- **Model**: Amante, C., & Eakins, B. W. (2009). ETOPO1 1 Arc-Minute Global Relief Model: Procedures, Data Sources and Analysis. NOAA Technical Memorandum NESDIS NGDC-24.
- **Source**: NOAA/NCEI ETOPO1, accessed through the ERDDAP `etopo180` dataset (0.25° subset).
- **Licence**: U.S. Government work / public domain.
- **Changes**: downsampled to 0.25°, hypsometric colouring and hillshade, resized to 2048×1024 JPEG.
- **Disclaimer**: not a survey-grade DEM; NOAA/ERDDAP make no warranty.

## USGS Earthquake Catalog

- **Used in**: `data/earthquakes.json`
- **Source**: U.S. Geological Survey Earthquake Catalog, FDSN event query, M6.0+ 1970–2026 snapshot.
- **Licence**: USGS public domain.
- **Changes**: compacted to lon/lat/magnitude/depth/date/place; no geometry changes.

## Smithsonian Global Volcanism Program

- **Used in**: `data/volcanoes.json`
- **Source**: Global Volcanism Program, Smithsonian Institution, *Volcanoes of the World* (Holocene), WFS snapshot.
- **Citation**: Global Volcanism Program (2025). *Volcanoes of the World* (v. 5.5.3). <https://doi.org/10.5479/si.GVP.VOTW5-2025.5.3>
- **Terms**: <https://volcano.si.edu/gvp_termsofuse.cfm>
- **Changes**: compacted to name/location/elevation/type/country/last eruption/short summary; citation must remain.


## GEM Global Active Faults

- **Used in**: `data/faults.json`
- **Source**: Global Earthquake Model Foundation, *GEM Global Active Faults* (harmonized), GitHub `GEMScienceTools/gem-global-active-faults`.
- **Licence**: Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0).
- **Attribution**: Global Earthquake Model Foundation (GEM).
- **Changes**: filtered to faults >= 50 km, simplified line geometry, quantised coordinates.
- **ShareAlike**: the derived fault file remains under CC BY-SA 4.0.

## EarthByte seafloor age isochrons

- **Used in**: `data/seafloor-age.json`
- **Source**: Seton et al. (2020), present-day seafloor age and spreading parameters; EarthByte / Zenodo record 6782543.
- **DOI**: <https://doi.org/10.5281/zenodo.6782543>
- **Licence**: CC BY 4.0.
- **Changes**: extracted 0–180 Ma isochrons, corrected lon/lat order, simplified polylines.


## NOAA Ocean Service / PMEL surface currents

- **Used in**: `data/currents.json`
- **Source**: NOAA Ocean Service and NOAA PMEL public educational material on major surface currents.
- **Licence**: U.S. Government work / public domain.
- **Changes**: 20 major currents converted into simplified schematic polylines by TerraShell; not measured velocity fields.
- **Disclaimer**: not for navigation; direction is schematic.


## NOAA HYCOM

- **Used in**: `public/current-field/`
- **Source**: HYCOM ESPC-D-V02 global 1/12° analysis/forecast, NOAA HYCOM / Naval Research Laboratory.
- **Licence**: U.S. Government work / public domain.
- **Changes**: surface layer sampled, downsampled to 0.48°, quantised to int16, one 2026-12-14 12Z snapshot.
- **Disclaimer**: model analysis/forecast, not an observed current field.


## NOAA OISST v2.1

- **Used in**: `public/sst-field/`
- **Source**: NOAA/NCEI Daily Optimum Interpolation Sea Surface Temperature (OISST) v2.1, AVHRR-only, 0.25° daily.
- **Licence**: NOAA public domain.
- **Changes**: downsampled to 0.5°, retained five 2026-12-10–14 daily frames, quantised to int16 (0.01°C).
- **Disclaimer**: preliminary daily analysis, not a real-time observation.
