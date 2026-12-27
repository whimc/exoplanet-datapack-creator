import { strToU8, zipSync } from 'fflate'
import { flora, formations, frequencies, specimen, variantCount } from './ecology.js'
import { oceanSettings } from './oceans.js'
import { strata } from './relief.js'
import { spawnAttributes } from './fauna.js'
import { airAttributes, clockCommands } from './sky.js'

export const defaults = {
  name: 'Glass Tide',
  sky: '#57409b',
  fog: '#ff9b8c',
  water: '#17dccb',
  rock: 'basalt',
  glass: 'cyan',
  growth: 'normal',
  formation: 'natural',
  relief: 'classic',
  frequency: 'scattered',
  plant: 'sun_lens',
  creatures: 'wildlife',
  ocean: 'water',
  air: 'glow',
  cycle: 'normal',
}

export const worlds = [
  defaults,
  {
    ...defaults,
    name: 'Ember Dunes',
    rock: 'sandstone',
    glass: 'orange',
    sky: '#713e73',
    fog: '#ffb761',
    water: '#be5d6d',
    growth: 'sparse',
    formation: 'arches',
    relief: 'canyons',
    frequency: 'rare',
    plant: 'ember_aloe',
  },
  {
    ...defaults,
    name: 'Polar Bloom',
    rock: 'ice',
    glass: 'magenta',
    sky: '#134161',
    fog: '#60e7bd',
    water: '#187be2',
    growth: 'dense',
    formation: 'spires',
    frequency: 'frequent',
    plant: 'veil_tree',
  },
  {
    ...defaults,
    name: 'Pollen Moon',
    rock: 'end_stone',
    glass: 'lime',
    sky: '#3e6256',
    fog: '#fce890',
    water: '#9a55da',
    growth: 'normal',
    formation: 'tables',
    frequency: 'rare',
    plant: 'halo_fern',
    air: 'spores',
  },
  {
    ...defaults,
    name: 'Cinder Rift',
    rock: 'basalt',
    glass: 'orange',
    sky: '#421e4f',
    fog: '#fa572b',
    water: '#fc9738',
    growth: 'normal',
    formation: 'calderas',
    frequency: 'frequent',
    plant: 'bell_cap',
    creatures: 'mixed',
    ocean: 'lava',
    air: 'ash',
    cycle: 'locked',
  },
  {
    ...defaults,
    name: 'Copper Gale',
    rock: 'sandstone',
    glass: 'lime',
    sky: '#127788',
    fog: '#ffdf9b',
    water: '#c0582d',
    growth: 'sparse',
    formation: 'fins',
    relief: 'gullies',
    frequency: 'scattered',
    plant: 'copper_palm',
    creatures: 'wildlife',
    ocean: 'dry',
    air: 'clear',
    cycle: 'rapid',
  },
  {
    ...defaults,
    name: 'Prism Vale',
    rock: 'ice',
    glass: 'magenta',
    sky: '#602995',
    fog: '#ffc6ef',
    water: '#537dfa',
    growth: 'dense',
    formation: 'geodes',
    frequency: 'frequent',
    plant: 'star_lily',
    creatures: 'none',
    ocean: 'water',
    air: 'glow',
    cycle: 'slow',
  },
  {
    ...defaults,
    name: 'Ion Spiral',
    rock: 'end_stone',
    glass: 'cyan',
    sky: '#152157',
    fog: '#50badd',
    water: '#8b63fa',
    growth: 'normal',
    formation: 'helix',
    frequency: 'scattered',
    plant: 'coil_vine',
    creatures: 'hostile',
    ocean: 'dry',
    air: 'spores',
    cycle: 'locked',
  },
]

// The last four materials are seams in the uplands, coast, substrate and seabed.
const geology = {
  basalt: ['smooth_basalt', 'blackstone', 'dark_prismarine', 'tuff', 'calcite', 'basalt', 'prismarine'],
  sandstone: [
    'sandstone',
    'red_sandstone',
    'orange_terracotta',
    'terracotta',
    'calcite',
    'smooth_sandstone',
    'red_terracotta',
  ],
  ice: [
    'packed_ice',
    'blue_ice',
    'light_blue_terracotta',
    'snow_block',
    'calcite',
    'packed_ice',
    'cyan_terracotta',
  ],
  end_stone: ['end_stone', 'purpur_block', 'obsidian', 'calcite', 'purpur_pillar', 'end_stone', 'crying_obsidian'],
}
const tallGlass = { cyan: 'magenta', magenta: 'purple', orange: 'yellow', lime: 'green' }
const densities = {
  off: {},
  sparse: { sun_lens: 0.25, tide_fan: 1, glass_reed: 1, seed_crystal: 4 },
  normal: { sun_lens: 0.5, tide_fan: 3, glass_reed: 3, seed_crystal: 12 },
  dense: { sun_lens: 2, tide_fan: 7, glass_reed: 8, seed_crystal: 28 },
}
const mc = (name) => 'minecraft:' + name
const reef = (name) => 'glass_tide:' + name
const biome = reef('littoral')

export function makePlanet(options = {}) {
  const {
    name,
    sky,
    fog,
    water,
    rock,
    glass,
    growth,
    relief,
    formation,
    frequency,
    plant,
    creatures,
    ocean,
    air,
    cycle,
  } = {
    ...defaults,
    ...options,
  }
  if (![rock, glass, growth, formation, frequency, plant, air, cycle].every((item) => typeof item === 'string'))
    throw new Error('Choose a valid planet configuration.')
  if (typeof name !== 'string') throw new Error('Choose a valid planet name.')
  if (![sky, fog, water].every((c) => /^#[0-9a-f]{6}$/i.test(c)))
    throw new Error('Choose a valid sky, fog and water color.')
  if (!Object.hasOwn(geology, rock) || !Object.hasOwn(tallGlass, glass) || !Object.hasOwn(densities, growth)) {
    throw new Error('Choose a valid rock, glass color and density.')
  }
  if (
    !Object.hasOwn(formations, formation) ||
    !Object.hasOwn(frequencies, frequency) ||
    (plant !== 'none' && !Object.hasOwn(flora, plant))
  ) {
    throw new Error('Choose a valid landform, frequency and plant species.')
  }
  const [upland, shore, bed, vein, salt, substrate, reefStone] = geology[rock]
  const shortPane = glass + '_stained_glass'
  const tallPane = tallGlass[glass] + '_stained_glass'
  const waterFog =
    '#' +
    water
      .slice(1)
      .match(/../g)
      .map((channel) =>
        Math.round(parseInt(channel, 16) * 0.4)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')

  const documents = {}
  function put(path, data) {
    documents[path] = strToU8(JSON.stringify(data, null, 2) + '\n')
  }
  put('pack.mcmeta', {
    pack: {
      id: 'glass_tide',
      min_format: 129,
      max_format: 129,
      description:
        (name.trim() || defaults.name) + ' • ' + formations[formation][0] + ' • ' + ocean + ' • Java 26.4.x',
    },
  })
  put('data/minecraft/dimension/overworld.json', {
    type: mc('overworld'),
    generator: {
      type: mc('noise'),
      settings: oceanSettings(ocean, put, relief, formation === 'arches' ? frequency : undefined),
      biome_source: { type: mc('fixed'), biome },
    },
  })

  const clock = clockCommands(cycle)
  if (clock) {
    put('data/minecraft/tags/function/load.json', { values: [reef('rotation')] })
    documents['data/glass_tide/function/rotation.mcfunction'] = strToU8(clock)
  }

  // Classic worlds use coastal belts. Incised terrain exposes stacked beds.
  const block = (name) => ({ type: mc('block'), result_state: mc(name) })
  const when = (if_true, then_run) => ({ type: mc('condition'), if_true, then_run })
  const sequence = (...rules) => ({ type: mc('sequence'), sequence: rules })
  const above = (absolute) => ({
    type: mc('y_above'),
    anchor: { absolute },
    add_stone_depth: false,
    surface_depth_multiplier: 0,
  })
  const band = (name, min, max, stone) =>
    when(
      {
        type: mc('noise_threshold'),
        noise: mc(name),
        min_threshold: min,
        max_threshold: max,
      },
      block(stone),
    )

  put(
    'data/minecraft/worldgen/material_rule/overworld/surface.json',
    relief !== 'classic'
      ? strata(geology[rock])
      : sequence(
          when(
            mc('on_floor'),
            sequence(
              when(
                above(67),
                sequence(band('surface', 0.35, 3, shore), band('gravel', -0.055, 0.055, vein), block(upland)),
              ),
              when(
                above(59),
                sequence(band('surface', -0.052, 0.052, salt), band('gravel', 0.17, 3, substrate), block(shore)),
              ),
              band('surface', -3, -0.25, reefStone),
              block(bed),
            ),
          ),
          when(mc('under_floor'), block(substrate)),
          when(mc('deep_under_floor'), block(shore)),
        ),
  )

  // A placed feature starts on the seafloor or solid land. Never build on top
  // of another organism. Match the medium at both the root and the crown.
  const offset = (x, y, z) => ({ type: mc('offset'), x, y, z })
  const matches = (blocks, y = 0) => ({
    type: mc('matching_blocks'),
    blocks: Array.isArray(blocks) ? blocks.map(mc) : mc(blocks),
    offset: [0, y, 0],
  })
  const check = (predicate) => ({ type: mc('block_predicate_filter'), predicate })
  const floor = [...new Set(geology[rock])]
  if (creatures === 'wildlife' || creatures === 'mixed') {
    put('data/minecraft/tags/block/goats_spawnable_on.json', { values: floor.map(mc) })
  }
  const growths = []
  function grow(name, feature, medium, height, density = densities[growth][name]) {
    const id = reef(name)
    growths.push(id)
    put('data/glass_tide/worldgen/feature/' + name + '.json', feature)
    put('data/glass_tide/worldgen/placed_feature/' + name + '.json', {
      feature: id,
      placement: [
        density < 1 ? { type: mc('rarity_filter'), chance: 1 / density } : { type: mc('count'), count: density },
        { type: mc('in_square') },
        { type: mc('heightmap'), heightmap: medium === 'water' ? 'OCEAN_FLOOR_WG' : 'WORLD_SURFACE_WG' },
        check(matches(floor, -1)),
        check(matches(medium)),
        check(matches(medium, height - 1)),
        { type: mc('biome') },
      ],
    })
  }
  const placed = (feature, ...placement) => ({ feature, placement })
  const simple = (to_place) => ({ type: mc('simple_block'), to_place })
  const choose = (...features) => ({
    type: mc('simple_random_selector'),
    features: features.map((f) => placed(f)),
  })
  const overlay = (features) => ({ type: mc('overlay'), features })
  const shard = (size, submerged = false) => ({
    id: mc(size),
    properties: { facing: 'up', waterlogged: String(submerged) },
  })
  const uniform = (low, high) => ({ type: mc('uniform'), min_inclusive: low, max_inclusive: high })
  const layer = (height, name) => ({ height, provider: typeof name === 'string' ? { id: mc(name) } : name })
  const column = (medium, ...layers) => ({
    type: mc('block_column'),
    direction: 'up',
    allowed_placement: matches(medium),
    prioritize_tip: false,
    layers,
  })

  // Compile each contiguous run into a block column. Check the entire shape
  // before placing it so an occupied site never leaves a floating canopy.
  function compileShape(type, variant, stone) {
    const cells = specimen(type, variant)
    const colors = { upland, shore, vein, salt }
    const shafts = new Map()
    for (const { x, y, z, material } of cells) {
      const key = x + ',' + z
      if (!shafts.has(key)) shafts.set(key, { x, z, blocks: [] })
      shafts.get(key).blocks[y] = colors[material] ?? material
    }
    const parts = []
    const guards = []
    const clearance = stone ? 2 : 3
    const span = (axis) => Math.max(...cells.map((c) => Math.abs(c[axis])))
    guards.push(
      check({
        type: mc('volume_match'),
        min: [-span('x'), clearance, -span('z')],
        max: [span('x'), span('y'), span('z')],
        match: matches('air'),
      }),
    )
    if (!stone)
      guards.push(check({ type: mc('volume_match'), min: [0, 0, 0], max: [0, 2, 0], match: matches('air') }))
    for (const { x, z, blocks } of shafts.values()) {
      if (stone && blocks[0]) {
        // Extend feet down through air on small slopes. A solid block three
        // steps below the anchor is required beneath every supporting column.
        guards.push(check({ type: mc('solid'), offset: [x, -3, z] }))
        // At the outer edge of a scree fan only a single layer may remain.
        const start = blocks[1] ? 1 : 0
        parts.push(
          placed(
            {
              ...column('air', layer(start + 3, blocks[0])),
              direction: 'down',
              allowed_placement: matches(ocean === 'dry' ? 'air' : ['air', ocean], 1),
            },
            offset(x, start, z),
          ),
        )
      }
      let y = stone ? clearance : 0
      while (y < blocks.length) {
        if (!blocks[y]) {
          y++
          continue
        }
        const start = y,
          layers = []
        while (blocks[y]) {
          const block = blocks[y],
            first = y++
          while (blocks[y] === block) y++
          layers.push(layer(y - first, block))
        }
        // BlockColumn checks one step ahead. Offset back to the cell written.
        parts.push(
          placed({ ...column('air', ...layers), allowed_placement: matches('air', -1) }, offset(x, start, z)),
        )
      }
    }
    return placed(overlay(parts), ...guards)
  }
  function growShape(type, stone, rate) {
    const features = Array.from({ length: variantCount(type) }, (_, variant) => compileShape(type, variant, stone))
    grow(type, { type: mc('simple_random_selector'), features }, 'air', 3, rate)
  }
  if (formation !== 'natural') growShape(formation, true, frequencies[frequency])

  // A sun collector: four glass sails curl up around a glowing heart. Every sail
  // is anchored to the central trunk. Tall and squat forms grow independently.
  function lantern(stem, glassColor, bulb) {
    const parts = [
      placed(
        column(
          'air',
          layer(1, 'polished_basalt'),
          layer(stem - 1, 'stripped_warped_stem'),
          layer(1, 'amethyst_block'),
          layer(1, bulb),
          layer(1, shard('amethyst_cluster')),
        ),
      ),
    ]
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const add = (r, y, state) =>
        parts.push(placed(simple(state), offset(r * dx, y, r * dz), check(matches('air'))))
      add(1, stem, { id: mc('amethyst_block') })
      add(2, stem, { id: mc(glassColor) })
      add(2, stem + 1, { id: mc(glassColor) })
      add(2, stem + 2, shard('large_amethyst_bud'))
    }
    return overlay(parts)
  }
  if (growth !== 'off') {
    if (plant !== 'none' && plant !== 'sun_lens') growShape(plant, false, densities[growth].sun_lens)
    else if (plant === 'sun_lens')
      grow(
        'sun_lens',
        choose(lantern(4, shortPane, 'pearlescent_froglight'), lantern(7, tallPane, 'verdant_froglight')),
        'air',
        10,
      )

    // Sparse luminous sea fans with a central spine and asymmetric side branches.
    function fan(dx, dz) {
      const branch = (height) =>
        column(
          'water',
          layer(height, 'prismarine'),
          layer(1, 'sea_lantern'),
          layer(1, shard('amethyst_cluster', true)),
        )
      return overlay([
        placed(branch(3)),
        placed(branch(1), offset(dx, 1, dz), check(matches('water'))),
        placed(branch(2), offset(-dx, 1, -dz), check(matches('water'))),
      ])
    }
    if (ocean === 'water' && plant !== 'none')
      grow('tide_fan', choose(fan(1, 0), fan(0, 1), fan(-1, 0), fan(0, -1)), 'water', 5)

    // Glinting low growth and young, slender stems fill the space between lenses.
    grow(
      'glass_reed',
      column(
        'air',
        layer(uniform(1, 3), shortPane),
        layer(1, 'amethyst_block'),
        layer(1, shard('amethyst_cluster')),
      ),
      'air',
      5,
    )
    grow(
      'seed_crystal',
      choose(
        simple(shard('medium_amethyst_bud')),
        simple(shard('large_amethyst_bud')),
        simple(shard('amethyst_cluster')),
      ),
      'air',
      1,
    )
  }
  put('data/glass_tide/worldgen/biome/littoral.json', {
    attributes: {
      'minecraft:visual/sky_color': sky,
      'minecraft:visual/fog_color': fog,
      'minecraft:visual/water_fog_color': waterFog,
      'minecraft:visual/cloud_color': '#bf' + fog.slice(1),
      ...airAttributes(air),
      ...spawnAttributes(creatures, ocean),
    },
    has_precipitation: false,
    temperature: 0.85,
    downfall: 0,
    effects: { water_color: water },
    carvers: [mc('cave'), mc('canyon')],
    features: [
      [],
      [],
      [mc('amethyst_geode')],
      [],
      [],
      [],
      ['ore_coal_upper', 'ore_iron_middle', 'ore_gold', 'ore_diamond', 'ore_copper'].map(mc),
      [],
      [],
      growths,
    ],
  })
  put('data/minecraft/tags/worldgen/biome/is_overworld.json', { values: [biome] })
  return zipSync(documents, { level: 9, mtime: new Date(2000, 0, 1) })
}
