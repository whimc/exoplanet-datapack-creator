import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { strFromU8, unzipSync } from 'fflate'
import { oceanSettings } from '../src/oceans.js'
import { makePlanet } from '../src/pack.js'

const folder = 'data/glass_tide/worldgen/noise_settings/'

function readOcean(ocean) {
  const files = unzipSync(makePlanet(ocean === undefined ? {} : { ocean }))
  const read = (path) => JSON.parse(strFromU8(files[path]))
  const { generator } = read('data/minecraft/dimension/overworld.json')
  const settingsFiles = Object.keys(files).filter((path) => path.startsWith(folder))
  return { generator, settingsFiles, read }
}

test('water uses the existing Overworld settings by default', () => {
  assert.equal(oceanSettings(), 'minecraft:overworld')
  for (const ocean of [undefined, 'water']) {
    const { generator, settingsFiles } = readOcean(ocean)
    assert.equal(generator.settings, 'minecraft:overworld')
    assert.deepEqual(settingsFiles, [])
  }
})

for (const [ocean, fluid] of [
  ['lava', 'minecraft:lava'],
  ['dry', 'minecraft:air'],
]) {
  test(ocean + ' changes the actual ocean fill and retains the planet surface rules', () => {
    const { generator, settingsFiles, read } = readOcean(ocean)
    assert.match(generator.settings, /^glass_tide:[a-z_]+$/)
    const path = folder + generator.settings.split(':')[1] + '.json'
    assert.deepEqual(settingsFiles, [path])
    const settings = read(path)
    assert.equal(settings.default_fluid, fluid)
    assert.equal(settings.sea_level, 63)
    assert.equal(settings.material_rule, 'minecraft:overworld')
    assert.equal(settings.noise_router.final_density, 'minecraft:overworld/final_density')
    assert.ok(read('data/minecraft/worldgen/material_rule/overworld/surface.json'))
  })
}

test('unknown ocean modes fail before any files are emitted', () => {
  for (const value of [null, 'magma', 'toString', ['dry']]) {
    assert.throws(() => oceanSettings(value, assert.fail), /water/)
  }
})

// Optional offline integration test. Set MC_26_4_CLASSPATH to an absolute
// classpath containing the Java 26.4.1 server and its runtime libraries.
if (process.env.MC_26_4_CLASSPATH) {
  test('Minecraft samples water, lava and open air in generated basins', () => {
    const cwd = fileURLToPath(new URL('../.local/oceans/', import.meta.url))
    const source = fileURLToPath(new URL('./VerifyOceans.java', import.meta.url))
    mkdirSync(cwd + 'fixtures', { recursive: true })
    for (const ocean of ['water', 'lava', 'dry']) {
      writeFileSync(cwd + 'fixtures/' + ocean + '.zip', makePlanet({ ocean }))
    }
    execFileSync('java', ['-Xmx1100m', '-cp', process.env.MC_26_4_CLASSPATH, source, 'fixtures'], {
      cwd,
      stdio: 'inherit',
    })
  })
}
