export const fauna = {
  none: ['None', 'No natural biome spawns or pillager patrols. Special events can still bring visitors.'],
  wildlife: [
    'Wildlife',
    'Goats roam the rocks and bats shelter in caves. Water adds sea life and lava adds striders.',
  ],
  hostile: ['Monsters', 'Spiders, zombies, skeletons and endermen can spawn in darkness on Easy, Normal or Hard.'],
  mixed: ['Mixed', 'Wildlife shares the planet with monsters. Peaceful difficulty keeps the monsters away.'],
}

// Count is the group size. Weight only chooses between species in one category.
// Minecraft still applies its own light, terrain, difficulty and population limits.
function spawn(species, count, weight) {
  return { type: 'minecraft:' + species, count, weight }
}

export function spawnAttributes(creatures, ocean) {
  if (typeof creatures !== 'string' || !Object.hasOwn(fauna, creatures)) {
    throw new Error('Choose a valid creature profile.')
  }
  if (!['water', 'lava', 'dry'].includes(ocean)) throw new Error('Choose water, lava or a dry world.')

  const spawns = {}
  const monsters = creatures === 'hostile' || creatures === 'mixed'
  if (creatures === 'wildlife' || creatures === 'mixed') {
    // The pack adds the planet's rocks to goats_spawnable_on. Bats use the
    // original Overworld stone below the surface in unlit caves.
    spawns.creature = [spawn('goat', 2, 10)]
    spawns.ambient = [spawn('bat', 4, 10)]
    if (ocean === 'water') {
      spawns.water_ambient = [spawn('tropical_fish', 5, 8)]
      spawns.water_creature = [spawn('nautilus', 1, 3)]
      spawns.underground_water_creature = [spawn('glow_squid', 3, 7)]
    } else if (ocean === 'lava') {
      spawns.creature.push(spawn('strider', 2, 10))
    }
  }
  if (monsters) {
    spawns.monster = [
      spawn('spider', 2, 10),
      spawn('zombie', 3, 10),
      spawn('skeleton', 2, 10),
      spawn('enderman', 1, 1),
    ]
  }

  return {
    // A direct attribute value replaces the entire inherited list. An overlay
    // with no categories would leave dimension-level spawns intact.
    'minecraft:gameplay/natural_mob_spawns': { spawn_costs: {}, spawns_by_category: spawns },
    'minecraft:gameplay/can_pillager_patrol_spawn': monsters,
  }
}
