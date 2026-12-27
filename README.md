# Exoplanet Lab

**[Open Exoplanet Lab](https://whimc.github.io/exoplanet-datapack-creator/)** · [See the worlds in Minecraft](https://whimc.github.io/exoplanet-datapack-creator/field/) · [Download the offline editor](https://github.com/whimc/exoplanet-datapack-creator/raw/refs/heads/main/docs/index.html)

Build a world for **Minecraft Java Edition 26.4.x**. Choose a planet, rotate the terrain and export a single-biome Overworld as a datapack. Everything runs in your browser. The editor remembers your last design locally.

![Sandstone arches above water in the layered cliffs of Ember Dunes](docs/field/ember_aloe.webp)

The [field guide](https://whimc.github.io/exoplanet-datapack-creator/field/) includes 20 in-game views, the matching ZIPs and teleport commands for seed `321`. It covers all eight presets plus two rock studies with vegetation switched off. The photographs use Java 26.4.1 with no shaders and clouds disabled. They show these specific configurations. The rotatable editor model illustrates your own changes.

## Pick a starting world

| World | Terrain | Plant | Oceans | Creatures | Atmosphere | Day length |
| --- | --- | --- | --- | --- | --- | --- |
| Glass Tide | Natural basalt cliffs | Sun lens | Water | Wildlife | Glow | 20 min |
| Ember Dunes | Book cliffs and arches | Ember aloe | Water | Wildlife | Glow | 20 min |
| Polar Bloom | Ice spires | Veil tree | Water | Wildlife | Glow | 20 min |
| Pollen Moon | End stone tables | Halo fern | Water | Wildlife | Spores | 20 min |
| Cinder Rift | Basalt calderas | Bell cap | Lava | Mixed | Ash | Fixed dusk |
| Copper Gale | Branching gullies and fins | Copper palm | Dry | Wildlife | Clear | 5 min |
| Prism Vale | Split geodes in ice | Star lily | Water | None | Glow | 80 min |
| Ion Spiral | End stone helices | Coil vine | Dry | Monsters | Spores | Fixed dusk |

Drag the model or use the left and right arrows to rotate it. Switch to **Overhead** to trace channels between the cliffs. Click any readout below the model to jump to its settings. **Randomize** creates a fresh combination. **Undo** restores the world you had before switching templates or randomizing.

- **Terrain** sets the rock palette, large-scale landscape, shape and frequency of outcrops, and liquid that fills basins. **Reveal reef** hides water only in the preview. **Dry** exposes the seabed in the exported world.
- **Life** sets the main plant, crystal colors, growth density and creature population. **Crystals only** keeps glass reeds and amethyst clusters. **Off** removes all custom growth, including underwater fans. Use **None** under Creatures for a quiet world.
- **Sky** sets the sky, fog and water colors, airborne particles, visibility and day length. Try **Fixed dusk** to model the twilight zone of a tidally locked world.

<details>
<summary>See the plant catalog and creature controls</summary>

![Ember Dunes with ember aloes and the eight plant choices](docs/ember-dunes.png)

</details>

## Try the new geology

| Starting point | Change | What to look for |
| --- | --- | --- |
| Ember Dunes | Keep **Book cliffs** and **Arches** | A flooded wash passes through narrow rock walls. At `/tp @s 50 77 278 -30 1`, follow the bands over the openings. |
| Ember Dunes | Switch to **Hoodoos** and **Dry**, then turn growth off | Resistant caps rest on narrow, weathered necks. Look for debris where adjacent towers meet. |
| Copper Gale | Select **Flatirons** and **Water** | The ridges have steep backs, sloping faces and seams that dip with the rock. |
| Copper Gale | Keep **Branching gullies** and select **Natural** under rock formations | View the tributaries and fingers of rock without local outcrops. |

The landscape and rock settings work independently. Each of Arches, Hoodoos and Flatirons has four shapes to inspect and rotate. With either new landscape, choosing Arches also cuts channels through the terrain itself. Frequency changes the width of the cuts as well as the chance of a smaller outcrop. The geometry represents the result of erosion at world creation. Water does not continue eroding the blocks during play.

## How the settings work

**Oceans.** Water with Natural relief uses Minecraft’s ordinary aquifers. Custom landscapes fill low cuts uniformly with water, lava or air below sea level. Lava and dry basins also use uniform fill on Natural relief. On lava planets, caves can flood and the spawn area can be dangerous. Deep lava can still form on dry planets.

**Life.** Plants are structures made from vanilla blocks. Wildlife allows goats on the planet’s rocks and bats in caves. Water adds tropical fish, nautiluses and glow squid. Lava adds striders. Monsters allows zombies, spiders, skeletons and endermen. Mixed combines both groups. Difficulty, terrain, light and population limits affect actual spawns. None disables natural biome spawns and patrols. Structures, special events and commands can still introduce mobs.

**Atmosphere and time.** Glow adds points of light. Spores and Ash add particles and set fog end distances of 136 and 72 blocks. Client settings can reduce visibility further. The standard 20-minute cycle leaves the clock alone. Other cycles use a load function to adjust the Overworld clock each time the pack loads. Fast and slow days run at 4× and ¼× speed. Fixed dusk pauses the clock at 12,600 ticks. To restore normal time after disabling a custom cycle, run `/time of minecraft:overworld resume` and `/time of minecraft:overworld rate 1` with commands enabled.

## Visit your planet

1. Export the datapack and create a **new Default world** in Java 26.4.x. Creative or Spectator mode works well for exploring.
2. Under **More → Data Packs**, enable the downloaded ZIP alongside vanilla. Keep the ZIP intact. Enable one planet per world and leave Terralith and other world generation packs disabled.
3. Try seed `321` around **X −32, Z 288**. In Spectator mode with commands enabled, use `/tp @s -32 114 288` for an aerial view.

The model illustrates terrain, color and growth. The game uses your seed and the space available at each site. Use Creative mode on lava worlds. Survival resources such as ordinary trees can be scarce. The Nether and End retain their usual generators.

## Build and test

Use Node.js 22.12 or newer. Run `npm ci` to install dependencies.

- `npm run dev` serves the editor locally.
- `npm run build` writes the self-contained editor to [docs/index.html](docs/index.html). GitHub Pages serves the `docs` folder on `main`. It also rebuilds [the field guide](docs/field/index.html) using the planet configurations, notes, camera positions and photographs in `docs/field/`. Rebuild and commit both pages after editing the source. When changing a template, recheck its photographs and coordinates in Minecraft.
- `npm run example` writes the default Glass Tide datapack to `src/Glass-Tide-26.4.zip`.
- `npm test` checks the world generator. Install Chromium with `npx playwright install chromium`, then run `npm run test:ui` to exercise the offline build and inspect its ZIP.

## Generate a pack

[pack.js](src/pack.js) exports `makePlanet(options)`, which returns the complete ZIP as a Uint8Array, and `worlds`, the eight starting configurations. All packs use the biome ID `glass_tide:littoral` and replace the Overworld. [build.mjs](src/build.mjs) reproduces the default Glass Tide ZIP.

| Option | Accepted values | Effect |
| --- | --- | --- |
| `name` | Text | Pack description |
| `sky`, `fog`, `water` | Hex colors such as `#57409b` | Sky, fog, clouds, water and underwater haze |
| `rock` | `basalt`, `sandstone`, `ice`, `end_stone` | Uplands, coast, substrate, seabed, seams and formations |
| `relief` | `classic`, `canyons`, `gullies` | Large-scale terrain and exposed beds across chunk boundaries |
| `formation` | `natural`, `arches`, `hoodoos`, `flatirons`, `spires`, `tables`, `calderas`, `fins`, `geodes`, `helix` | Natural terrain alone or an additional rock feature |
| `frequency` | `rare`, `scattered`, `frequent` | On average, one attempt every eight chunks, every two chunks or every chunk |
| `plant` | `sun_lens`, `ember_aloe`, `veil_tree`, `halo_fern`, `bell_cap`, `copper_palm`, `star_lily`, `coil_vine`, `none` | Main terrestrial plant |
| `glass` | `cyan`, `magenta`, `orange`, `lime` | Reeds and, where selected, paired sun lens colors |
| `growth` | `off`, `sparse`, `normal`, `dense` | Plant, fan, reed and crystal placement rates |
| `ocean` | `water`, `lava`, `dry` | Ocean fill and aquifers |
| `creatures` | `none`, `wildlife`, `hostile`, `mixed` | Natural spawn tables and patrols |
| `air` | `clear`, `glow`, `spores`, `ash` | Ambient particles and fog distance |
| `cycle` | `rapid`, `normal`, `slow`, `locked` | Five, twenty or eighty minutes per full cycle, or fixed dusk |

[ecology.js](src/ecology.js) describes the shapes used for the model, selection icons and world generation. Nine rock forms and seven plants compile into runs of vanilla block columns. Minecraft chooses from four variants for arches, hoodoos and flatirons, and two for the other outcrops. Clearance tests reject blocked sites. The rock supports extend down through small changes in elevation and require solid ground underneath. The original sun lenses and tide fans use their own column and overlay features.

## Verification

The Node tests check terrain profiles, independent settings, connected block shapes, preview geometry, spawn categories and ZIP contents. The browser tests download all eight templates and both geology studies offline, compare them with the generator and check editing on phones and desktops.

The optional Java checks use [Minecraft 26.4.1](https://www.minecraft.net/en-us/article/minecraft-java-edition-26-4-1) and JDK 25. [VerifyGlassTide.java](tests/VerifyGlassTide.java) resolves 49,923 biome samples per pack, checks placement on controlled surfaces and parses the clock functions. [VerifyOceans.java](tests/VerifyOceans.java) checks 9,801 terrain columns across three seeds. These checks run offline without creating a save or starting a server. They do not simulate clock ticks, live mob populations or a client playthrough.

To repeat the Java checks on macOS or Linux, run the following from the project folder with the official server JAR at the path shown.

```sh
work=$(mktemp -d)
unzip -qj "$HOME/Downloads/server.jar" 'META-INF/versions/*.jar' 'META-INF/libraries/*.jar' -d "$work/lib"
MC_26_4_CLASSPATH="$work/lib/*" npm test
```

## Credits

Exoplanet Lab is a [WHIMC](https://github.com/whimc) project distributed under the [MIT License](LICENSE). It uses React, Lucide icons, fflate, DM Sans and Jersey 10. The downloadable HTML includes third-party license notices.

The field guide shows screenshots captured for this project in Minecraft Java Edition. The MIT license covers the project code. Minecraft is a trademark of Mojang Studios. This independent tool is unaffiliated with Mojang or Microsoft.
