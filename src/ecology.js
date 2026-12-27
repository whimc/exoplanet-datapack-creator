// The editor and the datapack compiler consume the same block coordinates.
// Shapes use relative (x,y,z) offsets from the first air block above ground.
export const formations = {
  natural: ['Natural', 'The rock follows the contours of the Overworld, leaving the terrain open.'],
  arches: [
    'Arches',
    'Two weathered piers meet in a vaulted bridge. Walk beneath the span to see the mineral seam.',
  ],
  spires: ['Spires', 'Tall needles rise in uneven clusters. Pale stone marks each tip.'],
  tables: ['Tables', 'Wide, layered slabs balance on narrow stone pillars.'],
  calderas: [
    'Calderas',
    'Broken rims of stone surround hot pools of magma and glowstone. Watch your step inside.',
  ],
  fins: ['Fins', 'Parallel blades of rock lean into the wind. A pale stripe runs along the crest of each blade.'],
  geodes: ['Geodes', 'Split stone shells expose amethyst chambers. Violet glass needles rise from the floor.'],
  helix: ['Helix', 'Stone winds around an open shaft. Lanterns trace the spiral all the way to its tip.'],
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
  bell_cap: [
    'Bell cap',
    'Orange caps flare into a striped skirt. Amber lights hang beneath the rim like tiny bells.',
  ],
  copper_palm: ['Copper palm', 'A bent copper trunk bears long turquoise fronds and a cluster of glowing fruit.'],
  star_lily: [
    'Star lily',
    'Bright pink petals spread around a pale luminous center. Green sepals cup the flower below.',
  ],
  coil_vine: ['Coil vine', 'Two blue vines twist around each other, carrying glass fins and cool white lights.'],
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
  magma_block: 0xd64619,
  glowstone: 0xffcc52,
  bone_block: 0xf1e8c9,
  purple_stained_glass: 0x9d4aef,
  polished_blackstone: 0x342d41,
  sea_lantern: 0xc2fffa,
  orange_concrete: 0xef6c0d,
  yellow_terracotta: 0xc68b30,
  copper_block: 0xd17650,
  weathered_copper: 0x6fa68c,
  oxidized_copper: 0x43c4aa,
  pink_concrete: 0xf277a3,
  magenta_concrete: 0xc442ba,
  blue_terracotta: 0x4e466c,
  light_blue_stained_glass: 0x55cafa,
  blue_stained_glass: 0x4842dc,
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
  } else if (type === 'calderas') {
    // A shallow basin with a broken lip. Keep the bottom two layers
    // identical so the exporter's downward support columns match the model.
    for (let x = -5; x <= 5; x++) {
      for (let z = -5; z <= 5; z++) {
        const r = Math.hypot(x, z)
        if (r > 5.3) continue
        const cracks = Math.abs(x + 2 * z + variant) % 5 === 0
        const lip = 7 + variant - (x + (variant ? -z : z) > 1 ? 2 : 0)
        const top = r < 2.8 ? 4 : r < 4 ? lip - (cracks ? 1 : 0) : r < 4.8 ? 4 : 2
        shaft(x, z, 0, 1, 'shore')
        shaft(x, z, 2, top, 'upland')
        if (r < 2.8) put(x, top, z, cracks || r < 1.5 ? 'glowstone' : 'magma_block')
        else if (cracks) shaft(x, z, 2, top, 'magma_block')
        else put(x, top, z, 'vein')
      }
    }
  } else if (type === 'fins') {
    // Erosion exposes three slanted ridges with successively lower crests.
    for (let z = -3; z <= 3; z++) {
      for (let x = -4; x <= 1; x++) shaft(x, z, 0, 1, 'shore')
      if (z % 3 !== 0) continue
      const height = 10 - z + variant
      const tip = 2 - z
      for (let y = 2; y <= height; y++) {
        const t = (y - 2) / (height - 2)
        const left = Math.round(-4 + (4 + tip) * t)
        const right = Math.ceil(1 + (tip - 1) * t)
        for (let x = left; x <= right; x++) put(x, y, z, x === right ? 'bone_block' : y % 4 ? 'upland' : 'vein')
      }
    }
  } else if (type === 'geodes') {
    // An oblique cut leaves the crystal cavity visible from the front.
    for (let x = -5; x <= 5; x++) {
      for (let z = -5; z <= 5; z++) {
        if (x * x + z * z <= 11) shaft(x, z, 0, 1, 'shore')
        for (let y = 2; y <= 11; y++) {
          const distance = x * x + z * z + (y - 6) ** 2
          if (distance > 28 || distance < 9 || x + (variant ? -z : z) > 2) continue
          put(x, y, z, distance < 18 ? 'amethyst_block' : distance < 22 ? 'salt' : 'upland')
        }
      }
    }
    for (const [x, z, top] of [
      [0, 0, 6],
      [2, 0, 5],
      [0, 2, 4],
    ]) {
      shaft(x, z, 2, 3, 'amethyst_block')
      shaft(x, z, 4, top + variant, 'purple_stained_glass')
    }
  } else if (type === 'helix') {
    disc(0, 0, 0, 3, 'shore')
    disc(0, 1, 0, 3, 'shore')
    // Two overlapping sections per step keep the winding ramp connected.
    for (let y = 2; y <= 15 - variant * 2; y++) {
      for (let j = 0; j < 2; j++) {
        const theta = (((2 * y + j) * Math.PI) / 8) * (variant ? -1 : 1)
        const x = Math.round(Math.cos(theta) * 3),
          z = Math.round(Math.sin(theta) * 3)
        disc(x, y, z, 1, j ? 'upland' : 'polished_blackstone')
        if (j) {
          const u = Math.sign(x),
            v = Math.sign(z)
          put(x + u, y, z + v, y % 3 === 0 ? 'sea_lantern' : 'salt')
        }
      }
    }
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
  } else if (type === 'bell_cap') {
    const brim = 6 + variant * 2
    shaft(0, 0, 0, brim, 'yellow_terracotta')
    disc(0, brim, 0, 3, 'orange_concrete')
    disc(0, brim + 1, 0, 2, 'orange_concrete')
    disc(0, brim + 2, 0, 1, 'shroomlight')
    for (const [x, z] of cardinal) {
      put(2 * x, brim + 1, 2 * z, 'yellow_terracotta')
      shaft(3 * x, 3 * z, brim - 1, brim, 'yellow_terracotta')
      put(3 * x, brim - 2, 3 * z, 'shroomlight')
      put(2 * (x - z), brim - 1, 2 * (x + z), 'orange_concrete')
    }
  } else if (type === 'copper_palm') {
    const top = 10 + variant * 2
    shaft(0, 0, 0, 4, 'copper_block')
    shaft(1, 0, 4, top - 3, 'copper_block')
    shaft(0, 0, top - 3, top, 'weathered_copper')
    for (const [x, z] of cardinal) {
      shaft(x, z, top - 2, top - 1, 'ochre_froglight')
      put(x, top, z, 'oxidized_copper')
      shaft(2 * x, 2 * z, top, top + 1, 'oxidized_copper')
      shaft(3 * x, 3 * z, top - 2, top + 1, 'weathered_copper')
      for (const side of [-1, 1]) {
        put(2 * x + side * z, top, 2 * z + side * x, 'oxidized_copper')
        put(3 * x + side * z, top, 3 * z + side * x, 'oxidized_copper')
      }
    }
  } else if (type === 'star_lily') {
    const bud = 5 + variant * 2
    shaft(0, 0, 0, bud, 'moss_block')
    disc(0, bud - 1, 0, 1, 'moss_block')
    disc(0, bud, 0, 1, 'magenta_concrete')
    shaft(0, 0, bud + 1, bud + 2, 'pearlescent_froglight')
    for (const [x, z] of cardinal) {
      shaft(x, z, bud, bud + 1, 'pink_concrete')
      for (const side of [-1, 0, 1]) {
        put(2 * x + side * z, bud + 1, 2 * z + side * x, 'pink_concrete')
      }
      shaft(3 * x, 3 * z, bud + 1, bud + 2, 'magenta_concrete')
    }
  } else if (type === 'coil_vine') {
    shaft(0, 0, 0, 3, 'blue_terracotta')
    const bends = [
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
    ]
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= 9 + variant * 2; i++) {
        const [u, v] = bends[i % bends.length]
        const x = u * sign,
          z = v * sign
        shaft(x, z, 3 + i, 4 + i, sign > 0 ? 'blue_terracotta' : 'blue_stained_glass')
        if (i % 2 === 0) {
          shaft(2 * x, 2 * z, 3 + i, 4 + i, 'light_blue_stained_glass')
          put(2 * x, 5 + i, 2 * z, 'sea_lantern')
        }
      }
    }
  } else {
    throw new Error('Unknown specimen')
  }
  return Array.from(cells.values())
}
