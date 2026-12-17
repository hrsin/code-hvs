# 3D and font asset licenses

| File | Source | License |
|---|---|---|
| `../textures/*` (5 sets) | [Poly Haven](https://polyhaven.com) scans, as WebP | CC0 |
| `../fonts/Geist*.woff2` | Geist by Vercel | SIL OFL 1.1 (`../fonts/OFL.txt`) |
| `../stills/*.webp` | The city, rendered by `npm run capture:stills` | Owner's own work |
| `src/core/city/about/map/data/map.json` | [DataMeet](https://github.com/datameet) boundaries, simplified | CC BY 4.0 / CC BY-SA 2.5 IN (credited on the About page) |

The city can also load four models (`city`, `studio-tower`, `sofa`, `flyer`, all `.glb`). They derive from downloaded files and are not in this repository while their licences are being checked (ADR-061); without them the city builds its own shapes. Everything else is built in code. Add a row for any file you add; `npm run assets` checks budget, power-of-two sizes and glTF compression.
