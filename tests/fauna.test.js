import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fauna, spawnAttributes } from '../src/fauna.js'

const natural = 'minecraft:gameplay/natural_mob_spawns'
const patrols = 'minecraft:gameplay/can_pillager_patrol_spawn'
const oceans = ['water', 'lava', 'dry']

test('none replaces every inherited spawn category and disables patrols', () => {
  for (const ocean of oceans) {
    const attrs = spawnAttributes('none', ocean)
    assert.deepEqual(attrs[natural], { spawn_costs: {}, spawns_by_category: {} })
    assert.equal(attrs[patrols], false)
  }
})

test('all profiles use the correct Java spawn categories for their habitat', () => {
  const monsters = { monster: ['spider', 'zombie', 'skeleton', 'enderman'] }
  for (const ocean of oceans) {
    const wildlife = { creature: ['goat'], ambient: ['bat'] }
    if (ocean === 'water') {
      wildlife.water_ambient = ['tropical_fish']
      wildlife.water_creature = ['nautilus']
      wildlife.underground_water_creature = ['glow_squid']
    }
    if (ocean === 'lava') wildlife.creature.push('strider')
    const expected = { none: {}, wildlife, hostile: monsters, mixed: { ...wildlife, ...monsters } }
    for (const profile of Object.keys(fauna)) {
      const attributes = spawnAttributes(profile, ocean)
      const actual = {}
      for (const [group, entries] of Object.entries(attributes[natural].spawns_by_category)) {
        actual[group] = entries.map(({ type, count, weight }) => {
          assert.match(type, /^minecraft:[a-z_]+$/)
          assert.ok(Number.isInteger(count) && count > 0 && count <= 5)
          assert.ok(Number.isInteger(weight) && weight > 0)
          return type.slice('minecraft:'.length)
        })
      }
      assert.deepEqual(actual, expected[profile], profile + ' on ' + ocean)
      assert.equal(attributes[patrols], Boolean(expected[profile].monster))
    }
  }
})

test('unknown settings cannot silently select a different population', () => {
  for (const invalid of ['quiet', 'toString', ['none'], null, undefined]) {
    assert.throws(() => spawnAttributes(invalid, 'water'), /creature/)
  }
  assert.throws(() => spawnAttributes('wildlife', 'acid'), /water/)
})
