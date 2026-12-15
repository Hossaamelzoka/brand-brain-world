/**
 * Single source of truth for world geometry. Every island, bridge, stair and
 * station position is derived here so the 3D world, the physics colliders,
 * the sky map and quick-travel all agree.
 */
export type V3 = [number, number, number]

export const PALETTE = {
  green: '#364532',
  gold: '#D5A95E',
  terracotta: '#9C6139',
  cream: '#F7F6EE',
  wood: '#7A5A38',
  stone: '#E6D3B3',
  stoneDark: '#C9B18D',
  rock: '#8E7562',
}

// ---------- Central HQ ----------
export const HQ = { center: [0, 0, 0] as V3, radius: 18 }

// ---------- helpers ----------
const norm2 = (x: number, z: number) => {
  const l = Math.hypot(x, z)
  return [x / l, z / l] as const
}

/** Convert (d along front, s along side) in a city's local frame to world. */
function frame(c: V3, front: readonly [number, number]) {
  const side = [-front[1], front[0]] as const
  return (d: number, s: number, y: number): V3 => [
    c[0] + front[0] * d + side[0] * s,
    y,
    c[2] + front[1] * d + side[1] * s,
  ]
}

/** Yaw (rotation.y) that makes local +Z face the given xz direction. */
export const yawToward = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2])

// ---------- City 1: Build (terraced citadel) ----------
export const BUILD_CENTER: V3 = [-58, 3, -38]
export const BUILD_FRONT = norm2(-BUILD_CENTER[0], -BUILD_CENTER[2])
const bf = frame(BUILD_CENTER, BUILD_FRONT)
export const BUILD_TIERS = [
  { off: 0, r: 26, y: 3 },
  { off: 7, r: 19, y: 6 },
  { off: 13, r: 13.5, y: 9 },
  { off: 16, r: 9.5, y: 12 },
].map((t) => ({ ...t, center: bf(-t.off, 0, t.y) }))

/** Stairs between consecutive tiers along the front axis. */
export const BUILD_STAIRS = BUILD_TIERS.slice(0, -1).map((t, i) => {
  const next = BUILD_TIERS[i + 1]
  const edge = next.r - next.off // front edge of the upper tier, in d units
  return { from: bf(edge + 6, 0, t.y), to: bf(edge - 0.6, 0, next.y), width: 4.2 }
})
export const BUILD_HALL = { pos: bf(-20.5, 0, 12), yaw: 0 }
export const BUILD_CRANE = bf(-2, 14.5, 6)
export const buildFrame = bf

// ---------- City 2: Spread (broadcast hub + satellites) ----------
export const SPREAD_CENTER: V3 = [58, 5, -38]
export const SPREAD_FRONT = norm2(-SPREAD_CENTER[0], -SPREAD_CENTER[2])
const sf = frame(SPREAD_CENTER, SPREAD_FRONT)
export const SPREAD_HUB_R = 13
export const SPREAD_SAT_R = 7
export const SPREAD_SAT_DIST = 27
const satAngles = [30, 90, 150, -150, -90, -30].map((a) => (a * Math.PI) / 180)
export const SPREAD_SATS = satAngles.map((a) =>
  sf(Math.cos(a) * SPREAD_SAT_DIST, Math.sin(a) * SPREAD_SAT_DIST, SPREAD_CENTER[1]),
)
export const SPREAD_SAT_BRIDGES = satAngles.map((a) => ({
  from: sf(Math.cos(a) * (SPREAD_HUB_R - 0.5), Math.sin(a) * (SPREAD_HUB_R - 0.5), SPREAD_CENTER[1]),
  to: sf(
    Math.cos(a) * (SPREAD_SAT_DIST - SPREAD_SAT_R + 0.5),
    Math.sin(a) * (SPREAD_SAT_DIST - SPREAD_SAT_R + 0.5),
    SPREAD_CENTER[1],
  ),
  width: 3.6,
}))
export const spreadFrame = sf

// ---------- City 3: Sell (tiered circular bazaar) ----------
export const SELL_CENTER: V3 = [0, 2, 62]
/** Rings from outer to inner; y is the walking surface. */
export const SELL_RINGS = [
  { inner: 22, outer: 30, y: 2 },
  { inner: 15, outer: 22, y: 0 },
  { inner: 8, outer: 15, y: -2 },
]
export const SELL_PLAZA = { r: 8, y: -4 }
const polar = (r: number, angDeg: number, y: number): V3 => {
  // angle 0 = toward HQ (-z); positive = clockwise when seen from above
  const a = (angDeg * Math.PI) / 180
  return [SELL_CENTER[0] + Math.sin(a) * r, y, SELL_CENTER[2] - Math.cos(a) * r]
}
export const sellPolar = polar
export const SELL_RAMPS = [
  { from: polar(22.2, 0, 2), to: polar(16.2, 0, 0), width: 4 },
  { from: polar(15.2, 180, 0), to: polar(9.2, 180, -2), width: 4 },
  { from: polar(8.2, 0, -2), to: polar(4.2, 0, -4), width: 3.4 },
]

// ---------- Bridges from HQ ----------
const hqEdge = (to: V3, y = 0): V3 => {
  const [x, z] = norm2(to[0], to[2])
  return [x * (HQ.radius - 0.6), y, z * (HQ.radius - 0.6)]
}
export const HQ_BRIDGES = [
  { city: 'build' as const, from: hqEdge(BUILD_CENTER), to: bf(BUILD_TIERS[0].r - 0.6, 0, 3), width: 5 },
  {
    city: 'spread' as const,
    from: hqEdge(SPREAD_CENTER),
    to: sf(SPREAD_HUB_R - 0.6, 0, SPREAD_CENTER[1]),
    width: 5,
  },
  { city: 'sell' as const, from: hqEdge(SELL_CENTER), to: polar(30 - 0.6, 0, 2), width: 5 },
]

// ---------- Stations ----------
export interface Placement {
  id: number
  pos: V3
  yaw: number
}

function buildPlacements(): Placement[] {
  // [d, s, tierIndex]
  const spots: [number, number, number][] = [
    [18, -11, 0], [18, 11, 0],
    [6.5, -9, 1], [6.5, 9, 1],
    [-3.2, -6, 2], [-3.2, 6, 2],
    [-12, -5, 3], [-12, 5, 3],
  ]
  return spots.map(([d, s, t], i) => {
    const pos = bf(d, s, BUILD_TIERS[t].y)
    // face toward the walking axis (and slightly toward HQ)
    const look = bf(d + 6, 0, BUILD_TIERS[t].y)
    return { id: i + 1, pos, yaw: yawToward(pos, look) }
  })
}

function spreadPlacements(): Placement[] {
  const hubSpot = sf(4.5, 7.5, SPREAD_CENTER[1])
  const list: Placement[] = [{ id: 9, pos: hubSpot, yaw: yawToward(hubSpot, sf(10, 0, 0)) }]
  SPREAD_SATS.forEach((p, i) => {
    // station slightly behind satellite centre, facing the hub
    const dir = norm2(p[0] - SPREAD_CENTER[0], p[2] - SPREAD_CENTER[2])
    const pos: V3 = [p[0] + dir[0] * 1.5, p[1], p[2] + dir[1] * 1.5]
    list.push({ id: 10 + i, pos, yaw: yawToward(pos, SPREAD_CENTER) })
  })
  return list
}

function sellPlacements(): Placement[] {
  const spots: [number, number, number][] = [
    [26, -55, 0], [26, 55, 0],
    [18.5, -95, 1], [18.5, 95, 1],
    [11.5, -60, 2], [11.5, 60, 2],
  ]
  return spots.map(([r, a, ring], i) => {
    const pos = polar(r, a, SELL_RINGS[ring].y)
    return { id: 16 + i, pos, yaw: yawToward(pos, SELL_CENTER) }
  })
}

export const PLACEMENTS: Placement[] = [...buildPlacements(), ...spreadPlacements(), ...sellPlacements()]
export const placementOf = (id: number) => PLACEMENTS.find((p) => p.id === id)!

export const SPAWN: V3 = [0, 1.5, 6]

export const TRAVEL_POINTS: Record<'hq' | 'build' | 'spread' | 'sell', V3> = {
  hq: SPAWN,
  build: bf(22, 0, 4.5),
  spread: sf(9, -3, SPREAD_CENTER[1] + 1.5),
  sell: polar(22.6, 16, 3.5),
}

/** Camera azimuth (input.camYaw) so the camera sits behind the hero looking INTO each destination. */
export const TRAVEL_CAM_YAW: Record<'hq' | 'build' | 'spread' | 'sell', number> = {
  hq: yawToward([0, 0, -4], TRAVEL_POINTS.hq),
  build: yawToward(BUILD_HALL.pos, TRAVEL_POINTS.build),
  spread: yawToward(SPREAD_CENTER, TRAVEL_POINTS.spread),
  sell: yawToward(SELL_CENTER, TRAVEL_POINTS.sell),
}
