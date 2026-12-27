// The editor and the datapack compiler consume the same block coordinates.
// Shapes use relative (x,y,z) offsets from the first air block above ground.
export const formations = {
  natural: ['Natural', 'The bare coastline follows the contours of the Overworld.'],
  arches: [
    'Arches',
    'Two weathered piers meet in a vaulted bridge. Walk beneath the span to see the mineral seam.',
  ],
  spires: ['Spires', 'Tall needles rise in uneven clusters. Pale stone marks each tip.'],
  tables: ['Tables', 'Wide, layered slabs balance on narrow pillars above the shore.'],
}
export const flora = {
  sun_lens: ['Sun lens', 'Four glass sails cup a glowing core. Smaller crystal reeds grow between the lenses.'],
  ember_aloe: [
    'Ember aloe',
    'Low, fleshy red leaves curl around a hot orange heart. Look for glowing buds on the tips.',
  ],
  veil_tree: [
    'Veil tree',
    'Long green fronds trail from a high, luminous canopy. Walk beneath the fringe to find the lights.',
  ],
  halo_fern: ['Halo fern', 'Forked stems bend into open rings, with gold spore pods on the inside of the curl.'],
}
export const frequencies = { rare: 0.125, scattered: 0.5, frequent: 1 }
export const plantColors = {
  stripped_crimson_stem: 0x8d3653,
  crimson_stem: 0x772b41,
  nether_wart_block: 0xb12131,
  shroomlight: 0xff9746,
  pearlescent_froglight: 0xffeef4,
  verdant_froglight: 0xe5ffb0,
  warped_wart_block: 0x148484,
  warped_stem: 0x0c6866,
  stripped_warped_stem: 0x36ada1,
  moss_block: 0x86b142,
  ochre_froglight: 0xffdb71,
  polished_basalt: 0x615d71,
  amethyst_block: 0xb682e8,
  amethyst_cluster: 0xf2d1ff,
}

const cardinal = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
]

export function specimen(type, variant = 0) {
  const cells = new Map()
  const put = (x, y, z, material) => {
    // Rotate the second variant without changing the block palette.
    if (variant) [x, z] = [-z, x]
    cells.set([x, y, z].join(','), { x, y, z, material })
  }
  const shaft = (x, z, low, high, block) => {
    for (let y = low; y <= high; y++) put(x, y, z, block)
  }
  const disc = (cx, y, cz, r, block) => {
    for (let x = -r; x <= r; x++)
      for (let z = -r; z <= r; z++) if (x * x + z * z <= r * r + 1) put(cx + x, y, cz + z, block)
  }

  if (type === 'natural') {
    disc(0, 0, 0, 4, 'shore')
    disc(0, 1, 0, 4, 'upland')
    disc(0, 2, 0, 3, 'upland')
    disc(1, 3, 0, 2, 'vein')
    disc(1, 4, 0, 1, 'upland')
  } else if (type === 'sun_lens') {
    const y = variant ? 7 : 4
    put(0, 0, 0, 'polished_basalt')
    shaft(0, 0, 1, y - 1, 'stripped_warped_stem')
    put(0, y, 0, 'amethyst_block')
    put(0, y + 1, 0, variant ? 'verdant_froglight' : 'pearlescent_froglight')
    put(0, y + 2, 0, 'amethyst_cluster')
    for (const [x, z] of cardinal) {
      put(x, y, z, 'amethyst_block')
      shaft(2 * x, 2 * z, y, y + 1, variant ? 'tall' : 'short')
      put(2 * x, y + 2, 2 * z, 'amethyst_cluster')
    }
  } else if (type === 'arches') {
    // A traversable opening with a thick rim and tapered abutments.
    for (let x = -6; x <= 6; x++) {
      const d = Math.abs(x)
      const low = [9, 9, 8, 7, 5, 0, 0][d] + (variant && d < 5 ? 2 : 0)
      const top = [12, 12, 11, 11, 10, 9, 7][d] + variant * 2
      for (let z = -1; z <= 1; z++) {
        const height = top - Math.abs(z) + (x === -4 && !z ? 1 : 0)
        for (let y = low; y <= height; y++) {
          put(x, y, z, y === height - 1 ? 'salt' : y < 4 ? 'shore' : 'upland')
        }
      }
    }
  } else if (type === 'spires') {
    for (const [x, z, height] of [
      [0, 0, 15 - 3 * variant],
      [2, 2, 7],
      [-2, 1, 9 + variant],
    ]) {
      for (let y = 0; y <= height; y++) {
        const r = y < 4 && !x ? 2 : y < height - 3 ? 1 : 0
        disc(x, y, z, r, y > height - 2 ? 'salt' : y === 5 ? 'vein' : y < 3 ? 'shore' : 'upland')
      }
    }
  } else if (type === 'tables') {
    const top = 8 + variant * 3
    for (let y = 0; y < top; y++) disc(0, y, 0, y < 3 || y === top - 1 ? 2 : 1, y < 2 ? 'shore' : 'upland')
    disc(0, top, 0, 3, 'vein')
    disc(0, top + 1, 0, 4, 'shore')
    disc(0, top + 2, 0, 4, 'salt')
    disc(0, top + 3, 0, 3, 'upland')
  } else if (type === 'ember_aloe') {
    const y = 3 + variant
    shaft(0, 0, 0, y, 'crimson_stem')
    disc(0, y, 0, 1, 'nether_wart_block')
    put(0, y + 1, 0, 'shroomlight')
    for (const [x, z] of cardinal) {
      const tip = y + 2 + Math.abs(x)
      put(2 * x, y, 2 * z, 'stripped_crimson_stem')
      shaft(3 * x, 3 * z, y, tip - 1, 'nether_wart_block')
      put(3 * x, tip, 3 * z, 'shroomlight')
    }
  } else if (type === 'veil_tree') {
    const top = 9 + variant * 3
    shaft(0, 0, 0, top, 'warped_stem')
    disc(0, top, 0, 3, 'warped_wart_block')
    disc(0, top + 1, 0, 2, 'stripped_warped_stem')
    put(0, top + 2, 0, 'pearlescent_froglight')
    for (const [x, z] of cardinal) {
      put(x, top - 1, z, 'verdant_froglight')
      shaft(3 * x, 3 * z, top - 3 - Math.abs(z), top, 'moss_block')
      put(3 * x, top - 4 - Math.abs(z), 3 * z, 'verdant_froglight')
    }
  } else if (type === 'halo_fern') {
    shaft(0, 0, 0, 4, 'stripped_warped_stem')
    for (const sign of [-1, 1]) {
      for (const [x, y] of [
        [1, 4],
        [2, 4],
        [2, 5],
        [3, 5],
        [3, 6],
        [3, 7],
        [3, 8],
        [2, 8],
        [2, 9],
        [1, 9],
      ]) {
        put(x * sign, y, 0, 'moss_block')
      }
      put(sign, 8, 0, 'ochre_froglight')
      for (const z of [-1, 1]) {
        put(3 * sign, 6, z, 'moss_block')
        put(3 * sign, 7, z, 'ochre_froglight')
      }
    }
  } else {
    throw new Error('Unknown specimen')
  }
  return Array.from(cells.values())
}
