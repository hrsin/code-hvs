# 3D and font asset licenses

| File | Source | License |
|---|---|---|
| `city.glb` | Reduced and reworked from downloaded models (`BuildLot.fbx`, from CGTrader, and `CyberpunkCity.fbx`) | Royalty-free (BuildLot); use here confirmed by the owner, 2026-12-17 |
| `studio-tower.glb` | Reworked from a downloaded model (`Cyberpunk+Building_fbx.fbx`) | Confirmed by the owner, 2026-12-17 |
| `sofa.glb` | Reworked from a downloaded model (`SOFA.fbx`) | Confirmed by the owner, 2026-12-17 |
| `flyer.glb` | Reworked from a downloaded car model, its badges, lettering and grille removed | Confirmed by the owner, 2026-12-17 |
| `../textures/*` (5 sets) | [Poly Haven](https://polyhaven.com) scans, as WebP | CC0 |
| `../fonts/Geist*.woff2` | Geist by Vercel | SIL OFL 1.1 (`../fonts/OFL.txt`) |
| `../halcyon/**` | The city's own files: see [CREDITS.md](../halcyon/CREDITS.md) | as listed there |
| `../stills/*.webp` | The city, rendered by `npm run capture:stills` | Owner's own work |
| `src/core/city/about/map/data/map.json` | [DataMeet](https://github.com/datameet) boundaries, simplified | CC BY 4.0 / CC BY-SA 2.5 IN (credited on the About page) |

The models are third-party work under their own licences: don't reuse them outside this site. If they fail to load, the city builds its own shapes (ADR-061). Everything else is built in code. Add a row for any file you add; `npm run assets` checks budget, power-of-two sizes and glTF compression.
