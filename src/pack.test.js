import { test } from 'node:test'
import assert from 'node:assert/strict'
import { strFromU8, unzipSync } from 'fflate'
import { defaults, makePlanet, worlds } from './pack.js'

import { buildPlanet, sampleBlocks } from './landscape.js'
import { flora, formations, frequencies, specimen, variantCount } from './ecology.js'

function open(options) {
  const zip = unzipSync(makePlanet(options))
  return Object.fromEntries(
    Object.entries(zip).map(([key, value]) => [
      key,
      key.endsWith('.mcfunction') ? strFromU8(value) : JSON.parse(strFromU8(value)),
    ]),
  )
}

test('all 48 material, glass and growth combinations change world generation', () => {
  const distinct = new Set()
  for (const rock of ['basalt', 'ice', 'sandstone', 'end_stone']) {
    for (const glass of ['cyan', 'magenta', 'orange', 'lime']) {
      for (const growth of ['sparse', 'normal', 'dense']) {
        const files = open({ rock, glass, growth })
        assert.equal(Object.keys(files).length, 14)
        delete files['pack.mcmeta']
        distinct.add(JSON.stringify(files))

        const surface = files['data/minecraft/worldgen/material_rule/overworld/surface.json']
        const materials = new Set()
        function collect(rule) {
          if (rule.result_state) materials.add(rule.result_state)
          if (rule.then_run) collect(rule.then_run)
          if (rule.sequence) rule.sequence.forEach(collect)
        }
        collect(surface)
        const id = files['data/minecraft/dimension/overworld.json'].generator.biome_source.biome
        const base = 'data/glass_tide/worldgen/'
        assert.equal(id, 'glass_tide:littoral')
        const biome = files[base + 'biome/littoral.json']
        const features = biome.features[9]
        assert.equal(features.length, 4)
        for (const fullName of features) {
          const name = fullName.split(':')[1]
          const placement = files[base + 'placed_feature/' + name + '.json']
          assert.equal(placement.feature, fullName)
          const root = placement.placement.find((p) => p.predicate?.offset[1] === -1)
          assert.deepEqual(new Set(root.predicate.blocks), materials)
          const feature = files[base + 'feature/' + name + '.json']
          assert.ok(feature)
          if (name === 'sun_lens' || name === 'glass_reed') {
            assert.ok(JSON.stringify(feature).includes('minecraft:' + glass + '_stained_glass'))
          }
        }
      }
    }
  }
  assert.equal(distinct.size, 48)
})

test('colors, title, defaults and input validation', () => {
  assert.deepEqual(makePlanet(), makePlanet(defaults))
  const options = { name: 'Iris', sky: '#111222', fog: '#333444', water: '#deadbe' }
  const files = open(options)
  const biome = files['data/glass_tide/worldgen/biome/littoral.json']
  assert.ok(files['pack.mcmeta'].pack.description.includes(options.name))
  assert.equal(biome.attributes['minecraft:visual/sky_color'], options.sky)
  assert.equal(biome.attributes['minecraft:visual/fog_color'], options.fog)
  assert.equal(biome.effects.water_color, options.water)
  assert.throws(() => makePlanet({ rock: 'coal' }))
  assert.throws(() => makePlanet({ growth: 'low' }))
  assert.throws(() => makePlanet({ sky: '#bad' }))
})

const folder = 'data/glass_tide/worldgen/'

test('each starting world exports its own landforms, canopy and environment', () => {
  assert.equal(worlds.length, 8)
  assert.deepEqual(new Set(worlds.map((w) => w.plant)), new Set(Object.keys(flora)))
  // Two additional outcrops are available as edits to any template.
  const startingForms = new Set(worlds.map((w) => w.formation))
  assert.equal(startingForms.size, worlds.length)
  assert.deepEqual(new Set([...startingForms, 'hoodoos', 'flatirons']), new Set(Object.keys(formations)))
  const worldsSeen = new Set()
  for (const world of worlds) {
    const files = open(world)
    const { features } = files[folder + 'biome/littoral.json']
    const ids = features[9].map((id) => id.split(':')[1])
    const expected = [world.plant, 'tide_fan', 'glass_reed', 'seed_crystal']
    if (world.ocean !== 'water') expected.splice(1, 1)
    if (world.formation !== 'natural') expected.unshift(world.formation)
    assert.deepEqual(ids, expected)
    const goats = ['mixed', 'wildlife'].includes(world.creatures)
    assert.equal(
      Object.keys(files).length,
      5 +
        ids.length * 2 +
        Number(goats) +
        (world.relief === 'classic' ? Number(world.ocean !== 'water') : 2) +
        (world.cycle === 'normal' ? 0 : 2),
    )
    const rocks = files['data/minecraft/tags/block/goats_spawnable_on.json']
    assert.equal(Boolean(rocks), goats)
    if (goats) assert.ok(rocks.values.every((v) => /^minecraft:[a-z_]+$/.test(v)))
    for (const id of ids) {
      assert.ok(files[folder + 'feature/' + id + '.json'])
      assert.equal(files[folder + 'placed_feature/' + id + '.json'].feature, 'glass_tide:' + id)
    }
    const model = buildPlanet(world)
    assert.deepEqual(buildPlanet(world), model)
    const exposed = buildPlanet({ ...world, exposeReef: true })
    if (world.ocean === 'water') assert.notDeepEqual(exposed, model)
    else assert.deepEqual(exposed, model)
    worldsSeen.add(ids.join(','))
  }
  assert.equal(worldsSeen.size, 8)
})

test('every species works independently of geology and formation frequency', () => {
  const models = new Set()
  for (const formation in formations) {
    for (const plant in flora) {
      for (const frequency of formation === 'natural' ? ['scattered'] : Object.keys(frequencies)) {
        const settings = { formation, plant, frequency }
        const files = open(settings)
        assert.ok(files[folder + 'feature/' + plant + '.json'])
        if (formation !== 'natural') {
          const { placement } = files[folder + 'placed_feature/' + formation + '.json']
          const { chance, count } = placement[0]
          assert.equal(count ?? 1 / chance, frequencies[frequency])
        }
        // The shape and rate settings must visibly change the sampled landscape.
        const image = buildPlanet(settings)
        const signature = image.reduce((acc, c) => (Math.imul(acc, 31) + c) | 0, 0)
        assert.ok(!models.has(signature), JSON.stringify(settings))
        models.add(signature)
      }
    }
  }
  for (const invalid of [{ formation: 'bad' }, { plant: 'bad' }, { frequency: 'bad' }]) {
    assert.throws(() => makePlanet(invalid))
  }
})

test('all displayed specimens have a painted sprite and connected blocks within placement bounds', () => {
  for (const type of [...Object.keys(formations), ...Object.keys(flora)]) {
    const sprite = sampleBlocks(type, 'basalt', 'cyan')
    assert.equal(sprite.filter(Boolean).length, specimen(type).length)
    for (let variant = 0; variant < variantCount(type); variant++) {
      const shape = specimen(type, variant)
      const keys = new Set(shape.map(({ x, y, z }) => [x, y, z].join(',')))
      for (const { x, y, z } of shape) {
        assert.ok(Math.abs(x) <= 7 && Math.abs(z) <= 7 && y >= 0 && y <= 16)
      }
      const root = shape.find((s) => s.y === 0)
      const stack = [[root.x, root.y, root.z]]
      while (stack.length) {
        const [x, y, z] = stack.pop()
        if (keys.delete([x, y, z].join(','))) {
          stack.push([x - 1, y, z], [x + 1, y, z], [x, y - 1, z], [x, y + 1, z], [x, y, z - 1], [x, y, z + 1])
        }
      }
      assert.equal(keys.size, 0, type + ' has disconnected voxels')
    }
  }
})

test('the compiled feature columns reproduce the same shapes as the preview on level ground', () => {
  const materials = { upland: 'smooth_basalt', shore: 'blackstone', vein: 'tuff', salt: 'calcite' }
  for (const type of [...Object.keys(formations), ...Object.keys(flora)]) {
    if (type === 'natural' || type === 'sun_lens') continue
    const files = open(type in formations ? { formation: type } : { plant: type })
    const variants = files[folder + 'feature/' + type + '.json'].features
    assert.equal(variants.length, variantCount(type))
    for (const [variant, { feature, placement }] of variants.entries()) {
      assert.equal(placement[0].predicate.type, 'minecraft:volume_match')
      const cells = new Map()
      for (const column of feature.features) {
        const { x, y, z } = column.placement[0]
        let h = y
        const down = column.feature.direction === 'down'
        for (const { height, provider } of column.feature.layers) {
          for (let i = 0; i < height; i++) {
            if (h >= 0) cells.set([x, h, z].join(','), provider.id)
            h += down ? -1 : 1
          }
        }
      }
      const shape = specimen(type, variant)
      assert.equal(cells.size, shape.length)
      for (const { x, y, z, material } of shape) {
        assert.equal(cells.get([x, y, z].join(',')), 'minecraft:' + (materials[material] || material))
      }
    }
  }
})

test('atmospheres and clocks work independently of a selected world', () => {
  const load = 'data/minecraft/tags/function/load.json'
  const fn = 'data/glass_tide/function/rotation.mcfunction'
  const times = {
    rapid: ['resume', 'rate 4'],
    normal: [],
    slow: ['resume', 'rate 0.25'],
    locked: ['set 12600t', 'pause'],
  }
  const skies = {
    clear: [],
    glow: ['minecraft:end_rod'],
    spores: ['minecraft:warped_spore', 136],
    ash: ['minecraft:white_ash', 72],
  }
  for (const [cycle, commands] of Object.entries(times)) {
    for (const [air, [particle, fogEnd]] of Object.entries(skies)) {
      const files = open({ air, cycle })
      const { attributes } = files[folder + 'biome/littoral.json']
      assert.equal(attributes['minecraft:visual/ambient_particles']?.argument[0].particle.type, particle)
      assert.equal(attributes['minecraft:visual/fog_end_distance'], fogEnd)
      if (!commands.length) {
        assert.equal(files[load], undefined)
        assert.equal(files[fn], undefined)
      } else {
        assert.deepEqual(files[load].values, ['glass_tide:rotation'])
        assert.deepEqual(
          files[fn].trim().split('\n'),
          commands.map((c) => 'time of minecraft:overworld ' + c),
        )
      }
    }
  }
  for (const invalid of [{ air: 'dust' }, { cycle: 'bad' }, { creatures: 'wrong' }, { ocean: 'ice' }])
    assert.throws(() => makePlanet(invalid))
})

test('a lifeless planet keeps rock formations and can be planted without enabling creatures', () => {
  for (const ocean of ['water', 'dry', 'lava']) {
    const barren = { ocean, formation: 'helix', growth: 'off', creatures: 'none' }
    const { features, attributes } = open(barren)[folder + 'biome/littoral.json']
    assert.deepEqual(features[9], ['glass_tide:helix'])
    assert.deepEqual(attributes['minecraft:gameplay/natural_mob_spawns'].spawns_by_category, {})
    assert.deepEqual(buildPlanet(barren), buildPlanet({ ...barren, plant: 'star_lily', glass: 'orange' }))
    const crystals = { ...barren, plant: 'none', growth: 'dense' }
    const ids = open(crystals)[folder + 'biome/littoral.json'].features[9]
    assert.deepEqual(ids, ['glass_tide:helix', 'glass_tide:glass_reed', 'glass_tide:seed_crystal'])
    assert.notDeepEqual(buildPlanet(crystals), buildPlanet(barren))
    assert.notDeepEqual(buildPlanet(crystals), buildPlanet({ ...crystals, plant: 'star_lily' }))
  }
})
