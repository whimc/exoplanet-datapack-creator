import { delimiter } from 'node:path'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { worlds, defaults, makePlanet } from '../src/pack.js'

// Optional offline validation using the server's own registries and feature placer.
const classpath = process.env.MC_26_4_CLASSPATH
if (classpath) {
  const cwd = fileURLToPath(new URL('../.local/verification/', import.meta.url))
  const source = fileURLToPath(new URL('./VerifyGlassTide.java', import.meta.url))
  mkdirSync(cwd, { recursive: true })
  execFileSync('javac', ['-cp', classpath, '-d', cwd, source], { cwd, stdio: 'inherit' })
  const cases = [
    ...worlds,
    { ...defaults, name: 'Crystal field', plant: 'none', formation: 'arches' },
    { ...defaults, name: 'Barren', growth: 'off', creatures: 'none', ocean: 'dry' },
  ]
  for (const world of cases) {
    test('Minecraft loads and places features in ' + world.name, () => {
      const { rock, glass, formation, plant, ocean, growth } = world
      const dir = 'packs'
      mkdirSync(cwd + dir, { recursive: true })
      writeFileSync(cwd + dir + '/world.zip', makePlanet(world))
      execFileSync(
        'java',
        [
          '-Xmx1024m',
          '-cp',
          classpath + delimiter + cwd,
          'VerifyGlassTide',
          dir,
          rock,
          glass,
          formation,
          growth === 'off' ? 'off' : plant,
          ocean,
        ],
        { cwd, stdio: 'inherit' },
      )
    })
  }
}
