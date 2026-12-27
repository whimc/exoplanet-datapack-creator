export const reliefs = {
  classic: ['Natural relief', 'Rolling hills, broad basins and mountain ranges follow the original terrain.'],
  canyons: ['Book cliffs', 'Deep winding canyons expose horizontal strata beneath broad, stepped plateau tops.'],
  gullies: ['Branching gullies', 'Narrow channels join and fork, cutting long fingers of rock into the slopes.'],
}

// All heights are functions of world X and Z. Sharing those coordinates across
// chunks lets a single escarpment run through the landscape for hundreds of blocks.
const fn = (name, fields) => ({ type: 'minecraft:' + name, ...fields })
const add = (...terms) => terms.reduce((left, right) => fn('add', { left, right }))
const scale = (left, right) => fn('mul', { left, right })
const abs = (input) => fn('abs', { input })
const clamp = (input, min = 0, max = 1) => fn('clamp', { input, min, max })
const noise = (name, xz_scale) =>
  fn('noise', {
    noise: 'minecraft:' + name,
    shift_x: 'minecraft:shift_x',
    shift_z: 'minecraft:shift_z',
    xz_scale,
    y_scale: 0,
  })
const ramp = (input, start, end) => clamp(scale(1 / (end - start), add(input, -start)))
const gradient = (from_coordinate, to_coordinate, from_value, to_value) =>
  fn('gradient', { axis: 'y', from_coordinate, to_coordinate, from_value, to_value })

function elevation(relief) {
  const trunk = fn('cache', { input: abs(noise('ridge', 0.63)) })
  const weathering = noise('erosion', 4.5)
  if (relief === 'canyons') {
    // A wide wash, a talus slope, two short resistant risers separated by
    // softer benches, then a nearly level cap. Vary the rim along the valley.
    return add(
      48,
      scale(18, ramp(trunk, 0.027, 0.15)),
      scale(16, ramp(trunk, 0.158, 0.199)),
      scale(5, ramp(trunk, 0.2, 0.27)),
      scale(18, ramp(trunk, 0.276, 0.32)),
      scale(5, ramp(trunk, 0.36, 0.46)),
      scale(5, noise('erosion', 0.7)),
      scale(2.5, weathering),
    )
  }
  // A second, shorter wavelength cuts into the shoulders of the main wash.
  // Fade its incision with distance, so branches die out in the high ground.
  const side = abs(noise('ridge', 1.56))
  const headwaters = add(scale(0.58, trunk), scale(0.96, side))
  const watershed = fn('min', { left: ramp(trunk, 0.012, 0.31), right: ramp(headwaters, 0.015, 0.46) })
  return add(47, scale(46, watershed), scale(13, noise('erosion', 0.58)), scale(2.5, weathering))
}

// Where a younger wash cuts across a thin interfluve, remove a lens from
// within the wall. The floor lies near the waterline. The roof can dip but
// never follows the top of the ridge, so intact caprock spans the opening.
function cutWindows(density, frequency) {
  const width = { rare: 0.104, scattered: 0.145, frequent: 0.19 }[frequency]
  const wash = fn('cache', { input: scale(1 / width, noise('ridge', 1.14)) })
  const center = fn('cache', { input: scale(-0.42, noise('erosion', 3.2)) })
  const level = add(gradient(48, 96, -2, 2), center)
  const window = add(fn('square', { input: wash }), fn('square', { input: level }), -1)
  return fn('min', { left: density, right: window })
}

// Retain the original underground below the channels. The selected ocean
// fills cuts below sea level. A channel can break through a wall mid-slope.
export function reliefRouter(relief, put, windows) {
  const height = 'glass_tide:height'
  put('data/glass_tide/worldgen/density_function/height.json', fn('cache', { input: elevation(relief) }))
  const depth = scale(0.075, fn('sub', { left: height, right: gradient(-64, 320, -64, 320) }))
  return {
    chunk_surface_level: height,
    final_density: fn('lerp', {
      alpha: gradient(10, 35, 0, 1),
      first: 'minecraft:overworld/final_density',
      second: add(clamp(windows ? cutWindows(depth, windows) : depth, -1, 1), fn('beardifier', {})),
    }),
  }
}

// Keep resistant beds at consistent absolute elevations, including inside
// cliff faces. Excavating the wall exposes the same layers as the river cut.
export function beds([cap, shore, bed, vein, salt, substrate, reefStone]) {
  return [
    [107, substrate],
    [104, cap],
    [102, vein],
    [97, cap],
    [96, salt],
    [90, shore],
    [88, bed],
    [82, cap],
    [80, vein],
    [76, shore],
    [75, salt],
    [70, substrate],
    [66, vein],
    [59, shore],
    [56, bed],
    [50, reefStone],
    [37, substrate],
  ]
}

export function strata(palette) {
  const above = (absolute, then_run) =>
    fn('condition', {
      if_true: fn('y_above', { anchor: { absolute }, add_stone_depth: false, surface_depth_multiplier: 0 }),
      then_run,
    })
  return fn('sequence', {
    sequence: beds(palette).map(([level, material]) =>
      above(level, fn('block', { result_state: 'minecraft:' + material })),
    ),
  })
}
