# Exoplanet Lab

**[Open Exoplanet Lab](https://whimc.github.io/exoplanet-datapack-creator/)** · [Download the offline editor](https://github.com/whimc/exoplanet-datapack-creator/raw/refs/heads/main/docs/index.html)

Design an alien coast, explore a rotating model and export a single-biome Overworld for **Minecraft Java Edition 26.4.x**. The editor runs in your browser. It remembers your last design locally, and needs no Minecraft mods or external services.

![Ember Dunes with sandstone arches, ember aloes and rose-colored water](docs/ember-dunes.png)

## Make a world

Pick a starting world or use **Randomize**. Try growing veil trees under stone arches, then switch to ice and increase the formation frequency. Drag the model to inspect the canopy. **Reveal reef** hides water in the preview so you can see the tide fans. The exported planet keeps its ocean.

| Starting world | Landforms | Plant life |
| --- | --- | --- |
| Glass Tide | Basalt cliffs and blackstone beaches follow the natural terrain. | Sun lenses carry four glass sails and an amethyst crown around a froglight. |
| Ember Dunes | Layered sandstone arches have openings wide enough to walk through. | Ember aloes spread red, fleshy leaves from a short crimson stem. Shroomlights mark their tips. |
| Polar Bloom | Pale needles of ice stand in uneven clusters. | Veil trees rise above the ice on warped stems. Fronds hang from a luminous canopy. |
| Pollen Moon | Slender columns support wide tables of end stone and purpur. | Halo ferns curl into upright rings with ochre light pods on both sides. |

## Visit your planet

1. Export the datapack and create a **new Default world** in Java 26.4.x. Creative or Spectator mode works well for exploring.
2. Under **More → Data Packs**, enable the downloaded ZIP alongside vanilla. Keep the ZIP intact. Enable one planet per world and leave Terralith and other world generation packs disabled.
3. Try seed `321` around **X −32, Z 288**. In Spectator mode with commands enabled, use `/tp @s -32 114 288` for an aerial view. Look for branching tide fans underwater and try nighttime to see their lights.

The sample coast shows what each setting changes. Minecraft supplies the actual terrain, oceans and caves, so the seed and available space determine where formations appear. Every planet includes glass reeds, low amethyst buds and submerged prismarine fans. The plants are static structures made of vanilla blocks. They use those blocks’ normal light and drops. Ordinary forests and some Survival resources can be scarce. The Nether and End retain their usual generators.

## Build and test

Use Node.js 22.12 or newer. Run `npm ci` to install dependencies.

- `npm run dev` serves the editor locally.
- `npm run build` writes the self-contained editor to [docs/index.html](docs/index.html). GitHub Pages serves the `docs` folder on `main`. Rebuild and commit that file when changing the source.
- `npm run example` writes the default Glass Tide datapack to `src/Glass-Tide-26.4.zip`.
- `npm test` checks the world generator. Install Chromium with `npx playwright install chromium`, then run `npm run test:ui` to exercise the offline build and inspect its ZIP.

## Generate a pack

[pack.js](src/pack.js) exports `makePlanet(options)`, which returns the complete ZIP as a Uint8Array, and `worlds`, the four starting configurations. All packs use the biome ID `glass_tide:littoral` and replace the Overworld. [build.mjs](src/build.mjs) reproduces the default Glass Tide ZIP.

| Option | Accepted values | Effect |
| --- | --- | --- |
| `name` | Text | Pack description |
| `sky`, `fog`, `water` | Hex colors such as `#57409b` | Sky, fog, clouds, water and underwater haze |
| `rock` | `basalt`, `sandstone`, `ice`, `end_stone` | Uplands, coast, substrate, seabed, seams and formations |
| `formation` | `natural`, `arches`, `spires`, `tables` | Natural terrain alone or an additional rock feature |
| `frequency` | `rare`, `scattered`, `frequent` | One formation attempt per eight chunks, two chunks or chunk on average, when enabled |
| `plant` | `sun_lens`, `ember_aloe`, `veil_tree`, `halo_fern` | Main terrestrial plant |
| `glass` | `cyan`, `magenta`, `orange`, `lime` | Reeds and, where selected, paired sun lens colors |
| `growth` | `sparse`, `normal`, `dense` | Plant, fan, reed and crystal placement rates |

[ecology.js](src/ecology.js) describes the shapes used for the model, selection icons and world generation. The three rock forms and three new plants compile into runs of vanilla block columns. Minecraft chooses between two variants per type. Clearance tests reject blocked sites. The rock supports extend down through small changes in elevation and require solid ground underneath. The original sun lenses and tide fans use their own column and overlay features.

## Verification

Run `npm test` from this folder with the project dependencies installed. Tests cover the four starting worlds, all 48 rock, glass and growth combinations, independent species and formation choices, connected shapes, and agreement between the miniature and compiled columns on level ground.

[VerifyGlassTide.java](tests/VerifyGlassTide.java) checks a generated ZIP against the official Java 26.4.1 classes offline. Each of the four starting packs returned the expected biome across 49,923 samples. Minecraft's own material evaluator and feature placer produced the expected surface layers, rock footprints, species and reef on simulated land and water. This checks feature placement on controlled surfaces. Lighting, placement frequency across full worlds and gameplay have not been inspected in a running client.

### Repeat the Java check

With JDK 25 and the [official Java 26.4.1 server JAR](https://www.minecraft.net/en-us/article/minecraft-java-edition-26-4-1), run these commands from this folder on macOS or Linux. Set the server JAR path to your download. This runs no server and creates no save.

```sh
work=$(mktemp -d)
unzip -qj "$HOME/Downloads/server.jar" 'META-INF/versions/*.jar' 'META-INF/libraries/*.jar' -d "$work/lib"
mkdir "$work/packs"
npm run example
cp src/Glass-Tide-26.4.zip "$work/packs/"
verifier="$PWD/tests/VerifyGlassTide.java"
(cd "$work" && java -Xmx1024m -cp "$work/lib/*" "$verifier" packs)
```

For another configuration, replace the temporary ZIP under the same filename and pass the rock, glass, formation and species identifiers after `packs`. The four tested combinations were `basalt cyan natural sun_lens`, `sandstone orange arches ember_aloe`, `ice magenta spires veil_tree` and `end_stone lime tables halo_fern`.

## Credits

Exoplanet Lab is a [WHIMC](https://github.com/whimc) project distributed under the [MIT License](LICENSE). It uses React, Lucide icons, fflate, DM Sans and Jersey 10. The downloadable HTML includes third-party license notices.

Minecraft is a trademark of Mojang Studios. This independent tool is unaffiliated with Mojang or Microsoft.
