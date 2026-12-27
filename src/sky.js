export const cycles = {
  rapid: ['5 min', 'A full day and night pass in five real minutes at normal game speed.', 4],
  normal: ['20 min', 'The standard Minecraft day. Sunlight lasts about ten minutes.', 1],
  slow: ['80 min', 'Long days and long nights. The sun moves at a quarter of its usual speed.', 0.25],
  locked: ['Fixed dusk', 'A tidally locked twilight zone. The sun stays on the horizon.', 0],
}

export const atmospheres = {
  clear: ['Clear', 'Clear air with long views and no added particles.'],
  glow: ['Glow', 'Pinpoints of light drift in clear air.', 'end_rod', 0.0015],
  spores: [
    'Spores',
    'Turquoise spores float through a haze that limits visibility to 136 blocks.',
    'warped_spore',
    0.012,
    136,
  ],
  ash: [
    'Ash',
    'Pale ash falls through dense volcanic fog. Visibility drops to 72 blocks.',
    'white_ash',
    0.026,
    72,
  ],
}

export function airAttributes(air) {
  if (!Object.hasOwn(atmospheres, air)) throw new Error('Choose a valid atmosphere.')
  const [, , particle, probability, distance] = atmospheres[air]
  const attributes = {}
  if (particle)
    attributes['minecraft:visual/ambient_particles'] = {
      modifier: 'append',
      argument: [{ particle: { type: 'minecraft:' + particle }, probability }],
    }
  if (distance) {
    attributes['minecraft:visual/fog_start_distance'] = 8
    attributes['minecraft:visual/fog_end_distance'] = distance
  }
  return attributes
}

// A load function sets the Overworld clock once per load. No ticking function
// is needed, and the standard cycle leaves existing clock settings untouched.
export function clockCommands(cycle) {
  if (!Object.hasOwn(cycles, cycle)) throw new Error('Choose a valid day length.')
  if (cycle === 'normal') return ''
  const commands = cycle === 'locked' ? ['set 12600t', 'pause'] : ['resume', 'rate ' + cycles[cycle][2]]
  return commands.map((action) => 'time of minecraft:overworld ' + action + '\n').join('')
}
