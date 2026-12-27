// The basal layers meet the downward support columns in the exporter.
// Higher layers follow a gently dipping bed, continuous across separate spurs.
function bedding(x, y, z, variant) {
  if (y < 2) return 'shore'
  const dip = Math.round((x + z * 0.35) * (variant < 2 ? 0.12 : -0.16))
  const bed = (y + dip + variant) % 10
  if (bed === 3 || bed === 9) return 'vein'
  return bed < 3 ? 'shore' : 'upland'
}

// Longitudinal sections through eroded fins. Two separate profiles describe
// the irregular crest and how far the undercut reaches up into it. Keeping
// those independent avoids a constant-thickness curve around the opening.
const sections = [
  [
    [4, 7, 11, 12, 11, 10, 10, 11, 11, 13, 12, 15, 14, 9, 3],
    [0, 0, 0, 0, 4, 6, 7, 7, 6, 6, 4, 0, 0, 0, 0],
  ],
  [
    [5, 10, 13, 12, 15, 16, 14, 13, 13, 11, 12, 12, 10, 5, 2],
    [0, 0, 0, 0, 0, 0, 5, 8, 9, 8, 6, 0, 0, 0, 0],
  ],
  [
    [3, 7, 9, 9, 8, 8, 9, 10, 10, 11, 13, 12, 8, 9, 4],
    [0, 0, 0, 3, 4, 5, 5, 6, 6, 4, 0, 0, 0, 0, 0],
  ],
  [
    [2, 6, 12, 14, 13, 10, 11, 10, 11, 10, 10, 9, 10, 8, 3],
    [0, 0, 0, 0, 0, 4, 6, 5, 0, 0, 5, 6, 4, 0, 0],
  ],
]

function arches(put, variant) {
  const [crest, opening] = sections[variant]
  const axis = crest.map((_, i) => Math.sin((i - 7) * 0.31 + variant) * 0.85)
  for (let i = 0; i < crest.length; i++) {
    const x = i - 7
    for (let z = -4; z <= 4; z++) {
      const d = Math.abs(z - axis[i])
      // Scree spreads in overlapping fans around the remaining buttresses.
      // Loose material spills a few blocks across the foot of each opening.
      let apron = 0
      for (let j = 0; j < crest.length; j++) {
        // Drainage along the centre of each passage keeps the channel open.
        if (opening[j] || (opening[i] && Math.abs(i - j) > 1)) continue
        const fall = Math.hypot((j - i) * 1.35, z - axis[j])
        apron = Math.max(apron, Math.round(crest[j] * 0.41 - fall * 1.55))
      }
      for (let y = 0; y < apron; y++) put(x, y, z, bedding(x, y, z, variant))
      // Broken ledges narrow the crown above the passage.
      if (d > 1.65) continue
      const inset = Math.max(0, Math.round((d - 0.65) * 3))
      const bottom = opening[i] + (opening[i] && d > 1 ? 1 : 0)
      for (let y = bottom; y < crest[i] - inset; y++) put(x, y, z, bedding(x, y, z, variant))
    }
  }
}

// Each pair of neighbouring towers shares a skirt of debris. The more
// resistant cap sits slightly off centre over a deeply undercut neck.
const towers = [
  [
    [-4, 1, 9],
    [0, -1, 15],
    [4, 1, 11],
  ],
  [
    [-4, -1, 13],
    [1, 1, 8],
    [4, -1, 5],
  ],
  [
    [-4, -1, 6],
    [0, 1, 11],
    [4, -1, 16],
  ],
  [
    [-4, 0, 12],
    [0, -1, 14],
    [4, 1, 7],
  ],
]

function hoodoos(put, variant) {
  for (const [cx, cz, height] of towers[variant]) {
    const lean = Math.sin(height * 2 + variant)
    for (let y = 0; y < height; y++) {
      const t = y / height
      const cap = y >= height - 2
      const radius = cap
        ? (y === height - 1 ? 1.46 : 1.93) + lean * 0.15
        : Math.max(2.96 - y * 0.62, 1.8 - t + Math.sin(y * 1.5 + cx) * 0.22)
      const shift = y < 2 ? 0 : lean * (cap ? 0.82 : t * 0.68)
      for (let u = -3; u <= 3; u++) {
        for (let v = -3; v <= 3; v++) {
          if (Math.hypot(u - shift, v * (1.08 + lean * 0.11)) > radius) continue
          const x = cx + u,
            z = cz + v
          put(x, y, z, cap ? (y === height - 1 ? 'upland' : 'vein') : bedding(x, y, z, variant))
        }
      }
    }
  }
}

// Across the strike of a tilted bed, each channel cuts back the exposed
// face to a different height. Behind the crest a much steeper scarp drops
// to ground level. Seams run parallel to the dipping face, even in gullies.
const crests = [
  [4, 9, 6, 4, 12, 16, 13, 8, 3],
  [2, 5, 10, 14, 11, 6, 3, 7, 3],
  [3, 8, 13, 9, 4, 8, 11, 7, 2],
  [2, 6, 4, 7, 12, 15, 10, 4, 2],
]

function flatirons(put, variant) {
  const dip = [1.45, 1.7, 1.2, 1.55][variant]
  for (let z = -4; z <= 4; z++) {
    const peak = crests[variant][z + 4]
    const rake = Math.round(Math.sin(z * 0.95 + variant) * 1.6)
    for (let x = -7; x <= 7; x++) {
      const plane = Math.round((x + 6) * dip) + rake
      const talus = Math.floor(4 - Math.abs(x + 1) * 0.52 - Math.abs(z) * 0.23)
      const scarp = Math.round(peak - (plane - peak) * 2.25)
      const height = Math.max(talus, Math.min(plane, scarp))
      if (height < 2) continue
      for (let y = 0; y < height; y++) {
        const depth = plane - y
        const bed = depth % 6
        put(variant < 2 ? x : -x, y, z, y < 2 || bed < 2 ? 'shore' : bed === 2 ? 'vein' : 'upland')
      }
    }
  }
}

export const outcrops = { arches, hoodoos, flatirons }
