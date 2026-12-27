import { plantColors, specimen, variantCount } from './ecology.js'
import { beds } from './relief.js'
import { width as N, ceiling as H } from './terrain.js'

// Uplands, beaches, seabeds, veins, salt, substrate and reef stone.
const rocks = {
  basalt: [0x625f72, 0x383142, 0x176462, 0x848e8b, 0xe5e5ec, 0x504d60, 0x4c9e91],
  sandstone: [0xf4cf8a, 0xd47a35, 0xa75133, 0xac735e, 0xfff6e8, 0xe5bf87, 0xa54531],
  ice: [0xa6d9f4, 0x427de2, 0x647395, 0xf9fdff, 0xe3f9ff, 0x92c7f9, 0x417777],
  end_stone: [0xe3dd9b, 0xbb82ba, 0x2e233f, 0xfaf4e3, 0xefd5ef, 0xe3dd9b, 0x573a77],
}
const sails = {
  cyan: [0x1bd7eb, 0xf164e8],
  magenta: [0xf15edb, 0x8d41ec],
  orange: [0xff772a, 0xffd34a],
  lime: [0xb2ed47, 0x49ac4e],
}
const sea = 10
const rates = {
  off: [0, 0, 0, 0],
  sparse: [2, 1, 1, 4],
  normal: [6, 3, 3, 12],
  dense: [14, 7, 8, 28],
}
const clamp = (n) => Math.max(0, Math.min(1, n))
function mix(a, b, f) {
  const blend = (n) => Math.round(((a >> n) & 255) * (1 - f) + ((b >> n) & 255) * f)
  return (blend(16) << 16) | (blend(8) << 8) | blend(0)
}

// Thin bright ribbons separate cooler rafts of lava crust. The submerged
// side of the model grades down to a much deeper orange.
function lava(x, y, z, glint) {
  const ripple = Math.sin(x * 0.92 - z * 0.43) + Math.cos(z * 0.69 + x * 0.31)
  if (y < sea) return mix(0x9b1b12, 0xff751b, clamp(0.86 - (sea - y) * 0.12 + ripple * 0.14))
  const cracks = Math.cos(x * 0.44 + ripple) + Math.sin(z * 0.6 - ripple * 0.4)
  const heat = 1 - Math.abs(cracks) * 0.62
  return mix(0xbf2b0c, 0xffdb50, clamp(heat * heat + glint))
}

export function sampleBlocks(type, rock, glass, variant = 0) {
  const [upland, shore, , vein, salt] = rocks[rock]
  const [short, tall] = sails[glass]
  const colors = { ...plantColors, upland, shore, salt, vein, short, tall }
  const blocks = new Uint32Array(N * N * H)
  for (const { x, y, z, material } of specimen(type, variant)) {
    blocks[((x + N / 2) * N + z + N / 2) * H + y] = colors[material]
  }
  return blocks
}

// Keep the sample coastline fixed while the editor changes the materials.
function ridge(x, z) {
  const peak = (u, v, top, grade) => top - grade * Math.hypot(x - u, z - v)
  return Math.max(
    0,
    peak(8, 17, 22, 1.86),
    peak(20, 6, 17, 1.95),
    peak(4, 28, 14, 1.57),
    peak(33, 9, 12, 1.75),
    peak(4, 43, 7, 0.93),
  )
}

// This cutaway shows representative profiles at miniature scale. Run the
// drainage downhill toward the front corner so the channels are easy to see
// in the initial view. The actual world uses Minecraft's seeded noise.
function cutHeight(x, z, relief, eddy) {
  const along = (x + z) * Math.SQRT1_2
  const canyon = relief === 'canyons'
  const axis = canyon
    ? 3 * Math.sin(along * 0.2) + 1.7 * Math.sin(along * 0.34)
    : 1.3 * Math.sin(along * 0.15) + Math.sin(along * 0.25)
  const across = (x - z) * Math.SQRT1_2 - axis
  const d = Math.abs(across)
  if (canyon) {
    const bank = d - along * 0.045 + eddy * 0.53
    // Hard layers leave a sequence of steep risers and level benches.
    const steps = 6 * clamp((bank - 2) / 3) + 6 * clamp(bank - 6) + 4 * clamp(bank - 9)
    return 6 + steps + 5 * clamp(bank - 13) + Math.sin(along * 0.24) + eddy * 0.42
  }

  // Tributaries join the trunk at an angle. Their floors rise toward
  // the head of each gully, exposing long ridges between adjacent cuts.
  const upland = 28 - along * 0.17 + 1.1 * eddy
  let floor = 6 + Math.max(0, d - along * 0.022 + eddy * 0.4) * 3
  const mouths = across < 0 ? [15, 35, 51, 69] : [24, 43, 60]
  for (const mouth of mouths) {
    const offset = along - mouth + d * 0.65 + 1.5 * Math.sin(d * 0.32 + mouth) + eddy * 0.3
    const bed = 6 + d * 0.32 + Math.max(0, d - 22) * 0.86 + Math.abs(offset) * 2.5
    floor = Math.min(floor, bed)
  }
  return Math.min(upland, floor)
}

export function buildPlanet({
  rock = 'basalt',
  glass = 'cyan',
  growth = 'normal',
  plant = 'sun_lens',
  relief = 'classic',
  formation = 'natural',
  frequency = 'scattered',
  ocean = 'water',
  water = '#17dccb',
  exposeReef = false,
} = {}) {
  const blocks = new Uint32Array(N * N * H)
  const tops = new Uint8Array(N * N)
  const [upland, shore, floor, vein, salt, substrate, reef] = rocks[rock]
  const [short, tall] = sails[glass]
  const liquid = parseInt(water.slice(1), 16)
  const [lenses, fans, reeds, crystals] = rates[growth]
  const dry = ocean === 'dry'
  let seed = 321
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const id = (x, y, z) => (x * N + z) * H + y
  const put = (x, y, z, c) => {
    blocks[id(x, y, z)] = c
  }
  const texture = (c, amount) => mix(c, random() < 0.5 ? 0x18162a : 0xf4f5ff, random() * amount)

  // A few level patches let the miniature show the footprints and portals
  // that the pack places only where the game finds enough clearance.
  const carved = relief !== 'classic'
  const variants = variantCount(formation)
  const anchors = carved
    ? [
        [23, 43],
        [42, 18],
        [8, 47],
        [48, 34],
        [8, 23],
      ]
    : [
        [15, 30],
        [31, 12],
        [10, 10],
        [9, 43],
        [30, 27],
      ]
  const density = formation === 'natural' ? 0 : { rare: 1, scattered: 3, frequent: 5 }[frequency]
  const sites = anchors.slice(0, density).map(([x, z], i) => {
    const shape = specimen(formation, i % variants)
    const extent = (axis) => Math.max(...shape.map((cell) => Math.abs(cell[axis])))
    const level = carved ? cutHeight(x, z, relief, 0) : x + z < 30 ? 23 : 16
    return { x, z, shape, level, dx: extent('x'), dz: extent('z') }
  })
  const clearance = (x, z, site) =>
    Math.hypot(Math.max(0, Math.abs(site.x - x) - site.dx), Math.max(0, Math.abs(site.z - z) - site.dz))
  // Compress three world blocks into each layer, aligned at sea level.
  const layers = beds(rocks[rock])
  const strata = Array.from(
    { length: H },
    (_, y) => layers.find(([min]) => 63 + (y - sea) * 3 >= min)?.[1] ?? 0x2d2a39,
  )

  for (let x = 0; x < N; x++) {
    for (let z = 0; z < N; z++) {
      const eddy = Math.sin(x * 0.49 + z * 0.33) + Math.cos(x * 0.25 - z * 0.7)
      const coast = 46 - x - z * 0.43 + 4 * Math.cos(z * 0.26) + 2.5 * Math.sin(x * 0.38) + eddy
      let elevation
      if (carved) elevation = cutHeight(x, z, relief, eddy)
      else if (coast < 0) elevation = sea + Math.max(-7, coast * 0.6)
      else {
        const hills = ridge(x, z) + eddy * 1.5 + Math.sin(x * 1.1 - z * 0.2)
        elevation = sea + Math.min(6, coast * 0.51) + clamp(coast / 7) * hills + random() * 0.9
      }
      for (const site of sites) {
        elevation += (site.level - elevation) * clamp(1 - clearance(x, z, site) / 4)
      }
      const height = Math.floor(elevation)
      tops[x * N + z] = height
      const high = height >= sea + 4
      const coastBelt = height >= sea - 4
      const line = Math.sin(x * 0.24 + z * 0.13 + eddy * 0.6)
      const bank = carved ? height - sea : coast
      let cap
      if (carved) cap = strata[height]
      else if (high) cap = Math.abs(line) < 0.16 ? vein : line > 0.7 ? shore : upland
      else if (coastBelt) cap = Math.abs(line) < 0.17 ? salt : eddy > 0.5 ? substrate : shore
      else cap = line < -0.25 ? reef : floor

      for (let y = 0; y <= height; y++) {
        let color = strata[y]
        if (!carved) {
          const band = y + Math.sin((x + z) * 0.3) + eddy * 0.4
          color = y < 2 ? 0x2d2a39 : band < 5 ? mix(shore, 0x282337, 0.48) : shore
          if (band > 5 && band < 5.8) color = vein
          if (y >= height - 3) color = substrate
          if (y === height) color = cap
        }
        if (ocean === 'lava' && bank >= 0 && bank < 3 && y > sea - 2) {
          color = mix(color, 0xff6722, 0.42 * (1 - bank / 3))
        }
        put(x, y, z, texture(color, high ? 0.14 : 0.11))
      }

      // The shared renderer is opaque, so tint each water column by its
      // depth and carry the submerged reef's highlights onto its surface.
      for (let y = height + 1; y <= sea; y++) {
        const depth = sea - height
        const attenuation = 0.13 * (sea - y) + 0.04 * depth
        const deep = mix(liquid, 0x0e205c, Math.min(0.82, attenuation))
        const shallow = depth < 3 ? 0.46 - depth * 0.13 : 0
        const glint = y === sea && random() < 0.046 ? 0.45 : 0
        const filtered = mix(deep, cap, y === sea ? 0.1 : 0.14)
        // Consume the same random numbers with or without water so revealing
        // the seabed never reshuffles the geology or growths.
        const color = texture(mix(filtered, 0xeaffff, shallow + glint), 0.046)
        if (ocean === 'lava') put(x, y, z, lava(x, y, z, glint))
        else if (!dry && !exposeReef) put(x, y, z, color)
      }
    }
  }

  // A waterline opening through the near wall illustrates the second pass
  // of erosion. Keep the roof intact and the channel open to the main wash.
  if (carved && formation === 'arches') {
    const radius = { rare: 4.2, scattered: 5, frequent: 5.8 }[frequency]
    for (let z = 22; z < N; z++) {
      const axis = 23 + 1.9 * Math.sin(z * 0.19)
      for (let x = 15; x <= 31; x++) {
        const top = tops[x * N + z]
        const width = ((x - axis) / radius) ** 2
        const inside = (y) => width + ((y - sea - 2) / 5.8) ** 2 < 1
        const bottom = sea - 2
        for (let y = bottom; y <= Math.min(top, sea + 8); y++) {
          if (!inside(y)) continue
          const fill = ocean === 'lava' ? lava(x, y, z, 0) : dry || exposeReef ? 0 : liquid
          put(x, y, z, y <= sea ? fill : 0)
        }
        while (tops[x * N + z] >= bottom && inside(tops[x * N + z])) tops[x * N + z]--
      }
    }
  }

  const colors = { ...plantColors, upland, shore, salt, vein, short, tall }
  function place(shape, x, z) {
    const base = tops[x * N + z] + 1
    for (const cell of shape) {
      const u = x + cell.x,
        v = z + cell.z
      const floorY = tops[u * N + v]
      const color = colors[cell.material]
      if (cell.y === 0) {
        for (let j = floorY + 1; j < base; j++) put(u, j, v, color)
      }
      if (base + cell.y > floorY) put(u, base + cell.y, v, color)
    }
  }
  for (const { shape, x, z } of sites) place(shape, x, z)
  const garden = [
    [14, 27, 7],
    [12, 47, 4],
    [36, 12, 4],
    [34, 23, 7],
    [26, 6, 7],
    [25, 38, 4],
    [4, 34, 4],
    [17, 15, 4],
    [20, 6, 7],
    [6, 21, 4],
    [21, 24, 7],
    [18, 42, 4],
    [8, 7, 7],
    [29, 30, 4],
  ]
  // With the basin drained, even a sparse population can colonize its floor.
  if (dry) {
    garden.splice(1, 0, [43, 43, 7])
    garden.splice(3, 0, [50, 24, 4])
    garden.splice(7, 0, [32, 48, 4], [49, 35, 7])
  }
  let planted = 0
  for (const [x, z, stem] of garden) {
    if (plant === 'none' || planted === lenses) break
    const top = tops[x * N + z]
    if ((!dry && top < sea) || sites.some((site) => clearance(x, z, site) < 4)) continue
    place(specimen(plant, stem === 7 ? 1 : 0), x, z)
    planted++
  }

  for (let x = 1; x < N - 1; x++) {
    for (let z = 1; z < N - 1; z++) {
      const h = tops[x * N + z]
      const y = h + 1
      const roll = random() * 256
      const length = 1 + Math.floor(random() * 3)
      const bud = [0xb683e1, 0xd3adff, 0x905acc][length - 1]
      if ((dry || h >= sea) && !blocks[id(x, y, z)]) {
        if (roll < reeds) {
          if (blocks[id(x, y + length, z)] || blocks[id(x, y + length + 1, z)]) continue
          for (let i = 0; i < length; i++) put(x, y + i, z, short)
          put(x, y + length, z, 0x9352c2)
          put(x, y + length + 1, z, bud)
        } else if (roll < reeds + crystals) put(x, y, z, bud)
      } else if (ocean === 'water' && plant !== 'none' && h <= sea - 5 && roll < fans) {
        const dx = length === 1 ? 0 : 1
        const dz = 1 - dx
        for (const [side, tier] of [
          [0, 3],
          [1, 2],
          [-1, 1],
        ]) {
          const u = x + dx * side,
            v = z + dz * side
          const tip = y + (side ? 1 : 0) + tier
          if (tops[u * N + v] >= tip - tier) continue
          for (let j = tip - tier; j < tip; j++) put(u, j, v, 0x468582)
          put(u, tip, v, 0xc3fff6)
          put(u, tip + 1, v, bud)
          if (!exposeReef) put(u, sea, v, mix(liquid, side ? 0xbccaff : 0xf5ffff, 0.82 - (sea - tip) * 0.14))
        }
      }
    }
  }
  return blocks
}
