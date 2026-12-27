import assert from 'node:assert/strict'
import { test } from 'node:test'
import { strFromU8, unzipSync } from 'fflate'
import { makePlanet, worlds } from '../src/pack.js'
import { beds } from '../src/relief.js'

function terrain(options) {
  const docs = unzipSync(makePlanet({ growth: 'off', ...options }))
  const read = (key) => JSON.parse(strFromU8(docs['data/' + key + '.json']))
  const { generator } = read('minecraft/dimension/overworld')
  const key = generator.settings.split(':')[1]
  return {
    height: read('glass_tide/worldgen/density_function/height'),
    settings: read('glass_tide/worldgen/noise_settings/' + key),
    cliff: read('minecraft/worldgen/material_rule/overworld/surface'),
  }
}

test('the same canyon or tributary system can be dry, flooded or volcanic', () => {
  const models = []
  for (const relief of ['canyons', 'gullies']) {
    const base = terrain({ relief })
    for (const ocean of ['dry', 'water', 'lava']) {
      const { settings, height } = terrain({ relief, ocean })
      assert.deepEqual(height, base.height)
      assert.equal(settings.sea_level, 63)
      assert.equal(settings.default_fluid, 'minecraft:' + (ocean === 'dry' ? 'air' : ocean))
      assert.equal(settings.noise_router.chunk_surface_level, 'glass_tide:height')
      assert.deepEqual(settings.noise_router, base.settings.noise_router)
      assert.equal(settings.noise_router.final_density.first, 'minecraft:overworld/final_density')
    }
    models.push(base.height)
  }
  assert.notDeepEqual(...models)
  for (const relief of ['craters', null, 1, ['classic'], 'constructor'])
    assert.throws(() => makePlanet({ relief }))
})

test('walls carry the selected strata across their full height, including beneath ledges', () => {
  for (const rock of ['ice', 'basalt', 'sandstone', 'end_stone']) {
    const { settings, cliff } = terrain({ relief: 'canyons', rock })
    assert.deepEqual(settings.material_rule.sequence, ['minecraft:overworld/surface', 'minecraft:overworld'])
    const levels = cliff.sequence.map(({ if_true }) => if_true.anchor.absolute)
    assert.deepEqual(
      levels,
      beds([]).map(([y]) => y),
    )
    assert.ok(levels.every((y, i) => i === 0 || y < levels[i - 1]))
    assert.ok(new Set(cliff.sequence.map((r) => r.then_run.result_state)).size >= 6)
  }
})

test('arches also cut openings through the underlying rock independent of the small outcrops', () => {
  assert.equal(worlds.find((w) => w.name === 'Ember Dunes').relief, 'canyons')
  assert.equal(worlds.find((w) => w.name === 'Copper Gale').relief, 'gullies')
  for (const relief of ['canyons', 'gullies']) {
    const original = terrain({ relief })
    const shapes = new Set()
    for (const frequency of ['rare', 'scattered', 'frequent']) {
      const { height, settings } = terrain({ relief, frequency, formation: 'arches' })
      assert.deepEqual(height, original.height)
      const { final_density } = settings.noise_router
      assert.notDeepEqual(final_density, original.settings.noise_router.final_density)
      shapes.add(JSON.stringify(final_density))
    }
    assert.equal(shapes.size, 3)
  }
})
