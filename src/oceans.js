// Reference the game's registered density functions so all three modes keep
// the same continents, coastline and caves for a given seed.
const channels = [
  'continents',
  'erosion',
  'ridges',
  'temperature',
  'vegetation',
  'depth',
  'chunk_surface_level',
  'final_density',
]

export function oceanSettings(ocean = 'water', put) {
  if (ocean === 'water') return 'minecraft:overworld'
  if (ocean !== 'lava' && ocean !== 'dry') throw new Error('Choose water, lava or dry basins.')

  const lava = ocean === 'lava'
  const key = lava ? 'lava_seas' : 'dry_basins'
  // Omitting the optional aquifer network gives a uniform fill below sea
  // level. Minecraft can still generate deep lava below Y −54 in either mode.
  put('data/glass_tide/worldgen/noise_settings/' + key + '.json', {
    noise: { min_y: -64, height: 384 },
    noise_router: Object.fromEntries(channels.map((id) => [id, 'minecraft:overworld/' + id])),
    material_rule: 'minecraft:overworld',
    default_fluid: lava ? 'minecraft:lava' : 'minecraft:air',
    sea_level: 63,
    legacy_random_source: false,
    disable_mob_generation: false,
    // Prefer higher inland ridges on lava worlds and the former shoreline on
    // dry ones. Minecraft chooses the final spawn based on local terrain.
    spawn_target: [
      {
        'minecraft:overworld/continents': lava ? [0.2, 1] : [-0.18, 0.08],
        'minecraft:overworld/offset': lava ? [-0.18, -0.04] : [-0.45, -0.37],
        'minecraft:overworld/ridges_folded': lava ? [0.25, 0.87] : [-0.5, 0.5],
      },
    ],
  })
  return 'glass_tide:' + key
}
