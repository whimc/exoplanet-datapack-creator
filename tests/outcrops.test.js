import { test } from 'node:test'
import assert from 'node:assert/strict'
import { specimen, variantCount } from '../src/ecology.js'

for (const type of ['arches', 'hoodoos', 'flatirons']) {
  test(type + ' vary in profile independently of their orientation', () => {
    const profiles = new Set()
    assert.equal(variantCount(type), 4)
    for (let variant = 0; variant < variantCount(type); variant++) {
      const blocks = specimen(type, variant)
      const axis = variant % 2 ? 'z' : 'x'
      const slices = Array.from({ length: 15 }, (_, i) => blocks.filter((p) => p[axis] === i - 7))
      const ridge = slices.map((slice) => Math.max(-1, ...slice.map((p) => p.y)))
      profiles.add(ridge.join(','))
      const peak = Math.max(...ridge)
      if (type === 'arches') {
        // The full depth of the wall must be traversable under a roof.
        const clear = slices.filter((slice) => slice.length && slice.every((p) => p.y >= 4))
        assert.ok(clear.length >= 2)
        assert.notDeepEqual(ridge, ridge.toReversed())
      } else if (type === 'hoodoos') {
        const count = (y) => blocks.filter((p) => p.y === y).length
        assert.ok(count(peak - 1) > count(peak - 2), 'cap should overhang the neck')
      } else {
        // A long dip slope on one side and a steep scarp on the other.
        if (variant >= 2) ridge.reverse()
        const crest = ridge.indexOf(peak)
        assert.ok(crest >= 9)
        assert.ok(ridge[crest - 6] > 0 && ridge[crest - 6] < peak - 4)
        const end = Math.min(crest + 3, ridge.length - 1)
        assert.ok(ridge[end] < peak - 2 * (end - crest))
      }
    }
    assert.equal(profiles.size, variantCount(type))
  })
}
