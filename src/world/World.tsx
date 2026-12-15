import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import {
  BUILD_CENTER, BUILD_CRANE, BUILD_FRONT, BUILD_HALL, BUILD_STAIRS, BUILD_TIERS, HQ, HQ_BRIDGES,
  SELL_CENTER, SELL_PLAZA, SELL_RAMPS, SELL_RINGS, SPREAD_CENTER, SPREAD_HUB_R, SPREAD_SAT_BRIDGES,
  SPREAD_SAT_R, SPREAD_SATS, buildFrame, sellPolar, spreadFrame, yawToward, type V3,
} from '../data/layout'
import { mats, rng, scaleUV } from './materials'
import {
  ArchHouse, Banner, Bridge, BushSet, Cypresses, Island, Lanterns, Pots, Stall, Stairs, Waterfall,
  emblemTexture, useWaterfallClock,
} from './props'

type P4 = number[]

// ------------------------------------------------------------------
// Shared: terrace / ring helpers
// ------------------------------------------------------------------
function Terrace({ center, r, top, base }: { center: V3; r: number; top: number; base: number }) {
  const m = mats()
  const h = top - base
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(r, r, h, 56, 1)
    const uv = g.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) {
      if (i < 57 * 2) uv.setXY(i, uv.getX(i) * ((2 * Math.PI * r) / 7), uv.getY(i) * (h / 1.75))
      else uv.setXY(i, uv.getX(i) * (r / 3.2), uv.getY(i) * (r / 3.2))
    }
    return g
  }, [r, h])
  return (
    <group position={[center[0], base + h / 2, center[2]]}>
      <mesh geometry={geo} material={[m.stone, m.tiles, m.stone]} castShadow receiveShadow />
      {/* parapet cap ring */}
      <mesh material={m.stoneDark} position={[0, h / 2 + 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r - 0.45, r + 0.05, 56]} />
      </mesh>
      <CylinderCollider args={[h / 2, r]} />
    </group>
  )
}

/** Annulus collider made of box segments (Rapier has no ring primitive). */
function RingCollider({ center, inner, outer, y, depth = 6, n = 32 }: { center: V3; inner: number; outer: number; y: number; depth?: number; n?: number }) {
  const rm = (inner + outer) / 2
  const seg = ((2 * Math.PI * rm) / n) * 1.12
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2
        return (
          <group key={i} position={[center[0] + Math.sin(a) * rm, y - depth / 2, center[2] + Math.cos(a) * rm]} rotation={[0, a, 0]}>
            <CuboidCollider args={[seg / 2, depth / 2, (outer - inner) / 2]} />
          </group>
        )
      })}
    </>
  )
}

function ringPoints(center: V3, r: number, y: number, n: number, skip: (deg: number) => boolean = () => false, scale = 1, phase = 0): P4[] {
  const out: P4[] = []
  for (let i = 0; i < n; i++) {
    const deg = phase + (i / n) * 360
    if (skip(((deg % 360) + 540) % 360 - 180)) continue
    const a = (deg * Math.PI) / 180
    out.push([center[0] + Math.sin(a) * r, y, center[2] - Math.cos(a) * r, scale])
  }
  return out
}

/** Angle (deg, 0 = -z, clockwise) of a world point around a centre. */
const angleAround = (c: V3, p: V3) => (Math.atan2(p[0] - c[0], -(p[2] - c[2])) * 180) / Math.PI
const angDiff = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180)

// ------------------------------------------------------------------
// Central HQ — مقر القيادة
// ------------------------------------------------------------------
function BrandArch() {
  const m = mats()
  const plaque = useMemo(
    () => new THREE.MeshStandardMaterial({ map: emblemTexture('brain', '#364532'), roughness: 0.6, emissive: '#ffffff', emissiveMap: emblemTexture('brain', '#000000', '#E9C77B'), emissiveIntensity: 0.9 }),
    [],
  )
  const geo = useMemo(() => {
    const w = 5.2
    const h = 7.5
    const t = 1.1
    const s = new THREE.Shape()
    s.moveTo(-w / 2 - t, 0)
    s.lineTo(-w / 2, 0)
    s.lineTo(-w / 2, h - w / 2)
    s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true)
    s.lineTo(w / 2, 0)
    s.lineTo(w / 2 + t, 0)
    s.lineTo(w / 2 + t, h - w / 2)
    s.absarc(0, h - w / 2, w / 2 + t, 0, Math.PI, false)
    s.lineTo(-w / 2 - t, 0)
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.4, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 28 })
    g.translate(0, 0, -0.7)
    const uv = g.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3)
    return g
  }, [])
  const goldTrim = useMemo(() => {
    const curve = new THREE.EllipseCurve(0, 7.5 - 2.6, 2.6 + 0.55, 2.6 + 0.55, 0, Math.PI, false)
    const pts = curve.getPoints(40).map((p) => new THREE.Vector3(p.x, p.y, 0))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.09, 8, false)
  }, [])
  return (
    <group position={[0, 0, -4]}>
      <mesh material={m.stoneDark} position={[0, 0.3, 0]} receiveShadow castShadow>
        <boxGeometry args={[9.4, 0.6, 2.6]} />
      </mesh>
      <mesh geometry={geo} material={m.green} position={[0, 0.6, 0]} castShadow receiveShadow />
      <mesh geometry={goldTrim} material={m.gold} position={[0, 0.6, 0.78]} />
      <mesh geometry={goldTrim} material={m.gold} position={[0, 0.6, -0.78]} />
      <group position={[0, 9.4, 0]}>
        <mesh material={m.gold} castShadow>
          <boxGeometry args={[3.2, 3.2, 0.5]} />
        </mesh>
        <mesh material={plaque} position={[0, 0, 0.26]}>
          <planeGeometry args={[2.8, 2.8]} />
        </mesh>
        <mesh material={plaque} position={[0, 0, -0.26]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[2.8, 2.8]} />
        </mesh>
      </group>
      <CuboidCollider args={[1.25, 4, 0.8]} position={[-3.25, 4, 0]} />
      <CuboidCollider args={[1.25, 4, 0.8]} position={[3.25, 4, 0]} />
    </group>
  )
}

function CityGate({ toward, color, emblem }: { toward: V3; color: 'green' | 'mustard' | 'terracotta'; emblem: 'blocks' | 'signal' | 'funnel' }) {
  const m = mats()
  const yaw = Math.atan2(toward[0], toward[2])
  const r = HQ.radius - 2.2
  const hex = color === 'green' ? '#364532' : color === 'mustard' ? '#D5A95E' : '#9C6139'
  const sign = useMemo(() => new THREE.MeshStandardMaterial({ map: emblemTexture(emblem, hex, color === 'mustard' ? '#364532' : '#E9C77B'), roughness: 0.7 }), [emblem, hex, color])
  return (
    <group position={[Math.sin(yaw) * r, 0, Math.cos(yaw) * r]} rotation={[0, yaw, 0]}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 3.4, 0, 0]}>
          <mesh material={m.stone} position={[0, 2.4, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.2, 4.8, 1.2]} />
          </mesh>
          <mesh material={m[color]} position={[0, 4.95, 0]} castShadow>
            <boxGeometry args={[1.45, 0.3, 1.45]} />
          </mesh>
          <CuboidCollider args={[0.6, 2.4, 0.6]} position={[0, 2.4, 0]} />
        </group>
      ))}
      <mesh material={m[color]} position={[0, 5.4, 0]} castShadow>
        <boxGeometry args={[8.2, 0.9, 1]} />
      </mesh>
      <mesh material={sign} position={[0, 6.6, 0]}>
        <boxGeometry args={[1.6, 1.6, 0.25]} />
      </mesh>
      <Banner position={[-4.6, 0, 0.6]} emblem={emblem} color={hex} height={2.6} />
      <Banner position={[4.6, 0, 0.6]} emblem={emblem} color={hex} height={2.6} />
    </group>
  )
}

function MosaicFloor() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const g = c.getContext('2d')!
    g.translate(256, 256)
    const rings: [number, string][] = [[250, '#9C6139'], [236, '#E6D3B3'], [200, '#C9B18D'], [186, '#9C6139'], [176, '#E6D3B3'], [110, '#D5A95E'], [96, '#364532'], [80, '#F7F6EE']]
    rings.forEach(([r, col]) => {
      g.beginPath()
      g.arc(0, 0, r, 0, Math.PI * 2)
      g.fillStyle = col
      g.fill()
    })
    // 8-point star
    g.fillStyle = '#D5A95E'
    for (let i = 0; i < 8; i++) {
      g.save()
      g.rotate((i * Math.PI) / 4)
      g.beginPath()
      g.moveTo(0, -170)
      g.lineTo(18, -110)
      g.lineTo(-18, -110)
      g.closePath()
      g.fill()
      g.restore()
    }
    g.fillStyle = '#364532'
    g.font = '800 70px Cairo, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('BB', 0, 6)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 4]} receiveShadow>
      <circleGeometry args={[6.5, 64]} />
      <meshStandardMaterial map={tex} roughness={0.8} />
    </mesh>
  )
}

function HQIsland() {
  const lanterns = useMemo(
    () =>
      ringPoints([0, 0, 0], HQ.radius - 1, 0, 20, (deg) => HQ_BRIDGES.some((b) => angDiff(deg, angleAround([0, 0, 0], b.to)) < 14)),
    [],
  )
  const pots = useMemo(() => {
    const r = rng(5)
    return ringPoints([0, 0, 0], HQ.radius - 2.4, 0, 14, (deg) => HQ_BRIDGES.some((b) => angDiff(deg, angleAround([0, 0, 0], b.to)) < 20), 1, 12).map((p) => [p[0], p[1], p[2], 0.8 + r() * 0.5])
  }, [])
  const cypress = useMemo(() => [[-7.5, 0, -6.5, 1.2], [7.5, 0, -6.5, 1.2], [-10, 0, -2, 1], [10, 0, -2, 1]], [])
  return (
    <group>
      <Island position={[0, 0, 0]} radius={HQ.radius} depth={26} seed={3} bushes={22} />
      <MosaicFloor />
      <BrandArch />
      {HQ_BRIDGES.map((b) => (
        <CityGate
          key={b.city}
          toward={b.to}
          color={b.city === 'build' ? 'green' : b.city === 'spread' ? 'mustard' : 'terracotta'}
          emblem={b.city === 'build' ? 'blocks' : b.city === 'spread' ? 'signal' : 'funnel'}
        />
      ))}
      <Lanterns points={lanterns} />
      <Pots points={pots} />
      <Cypresses points={cypress} />
      <Waterfall position={[-12.6, -1.4, 12.6]} yaw={Math.PI * 0.25 + Math.PI} width={2.6} height={22} />
      <Waterfall position={[13.5, -1.4, -11.5]} yaw={-Math.PI * 0.27 + Math.PI * 0.5} width={2.2} height={20} />
    </group>
  )
}

// ------------------------------------------------------------------
// City 1 — مدينة الأساس (ابني)
// ------------------------------------------------------------------
function Crane({ position }: { position: V3 }) {
  const m = mats()
  const jib = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (jib.current) jib.current.rotation.y = Math.sin(clock.elapsedTime * 0.25) * 0.6
  })
  const mast = useMemo(() => {
    const g = new THREE.Group()
    return g
  }, [])
  void mast
  const H = 11
  return (
    <group position={position}>
      <mesh material={m.stone} position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.8, 2.2]} />
      </mesh>
      {[[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([x, z], i) => (
        <mesh key={i} material={m.gold} position={[x, H / 2 + 0.8, z]} castShadow>
          <boxGeometry args={[0.14, H, 0.14]} />
        </mesh>
      ))}
      {Array.from({ length: 10 }, (_, i) => (
        <group key={i} position={[0, 1.4 + i * 1.05, 0]}>
          <mesh material={m.gold} rotation={[0, 0, 0.75]} position={[0, 0, 0.5]}>
            <boxGeometry args={[1.4, 0.07, 0.07]} />
          </mesh>
          <mesh material={m.gold} rotation={[0.75, 0, 0]} position={[0.5, 0, 0]}>
            <boxGeometry args={[0.07, 0.07, 1.4]} />
          </mesh>
        </group>
      ))}
      <group ref={jib} position={[0, H + 1, 0]}>
        <mesh material={m.gold} position={[2.8, 0, 0]} castShadow>
          <boxGeometry args={[9, 0.5, 0.6]} />
        </mesh>
        <mesh material={m.stoneDark} position={[-2.2, -0.2, 0]} castShadow>
          <boxGeometry args={[1.4, 1, 1]} />
        </mesh>
        <mesh material={m.dark} position={[6.2, -2, 0]}>
          <boxGeometry args={[0.04, 4, 0.04]} />
        </mesh>
        <mesh material={m.stone} position={[6.2, -4.4, 0]} castShadow>
          <boxGeometry args={[1.6, 0.9, 1.1]} />
        </mesh>
      </group>
      <CuboidCollider args={[1.1, 6, 1.1]} position={[0, 6, 0]} />
    </group>
  )
}

function BuildCity() {
  const t0 = BUILD_TIERS[0]
  const frontYaw = Math.atan2(BUILD_FRONT[0], BUILD_FRONT[1])
  const hallYaw = yawToward(BUILD_HALL.pos, buildFrame(10, 0, 12))
  const deco = useMemo(() => {
    const lanterns: P4[] = []
    const cyp: P4[] = []
    const pots: P4[] = []
    // lanterns flanking each stair flight
    BUILD_STAIRS.forEach((s) => {
      for (const sgn of [-1, 1]) {
        const d = 0
        void d
        const yawL = Math.atan2(BUILD_FRONT[0], BUILD_FRONT[1])
        const side: [number, number] = [Math.cos(yawL), -Math.sin(yawL)]
        lanterns.push([s.from[0] + side[0] * sgn * 3, s.from[1], s.from[2] + side[1] * sgn * 3, 0.9])
      }
    })
    // rim lanterns on each tier
    BUILD_TIERS.forEach((t, i) => {
      const n = [16, 12, 9, 7][i]
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + 0.2
        const p: V3 = [t.center[0] + Math.sin(a) * (t.r - 0.9), t.y, t.center[2] + Math.cos(a) * (t.r - 0.9)]
        // skip if covered by an upper tier or on the front axis (stairs / bridge)
        const up = BUILD_TIERS[i + 1]
        if (up && Math.hypot(p[0] - up.center[0], p[2] - up.center[2]) < up.r + 1) continue
        const ang = Math.atan2(p[0] - t.center[0], p[2] - t.center[2])
        if (angDiff((ang * 180) / Math.PI, (frontYaw * 180) / Math.PI) < 13) continue
        lanterns.push([p[0], p[1], p[2], 0.85])
      }
    })
    const r = rng(77)
    ;[[11, -21], [11, 21], [-2, -15.5], [3, -14.5], [-8.5, -10.5], [-8.5, 10.5], [-21, -7], [-21, 7], [22, -6], [22, 6]].forEach(([d, s], i) => {
      const tier = i < 2 ? 0 : i < 4 ? 1 : i < 6 ? 2 : i < 8 ? 3 : 0
      const p = buildFrame(d, s, BUILD_TIERS[tier].y)
      cyp.push([p[0], p[1], p[2], 0.9 + r() * 0.4])
    })
    ;[[20, -4], [20, 4], [8, -4.5], [8, 4.5], [-1.5, -4], [-1.5, 4], [-9, -3.5], [-9, 3.5]].forEach(([d, s], i) => {
      const tier = Math.floor(i / 2)
      const p = buildFrame(d, s, BUILD_TIERS[tier].y)
      pots.push([p[0], p[1], p[2], 0.85])
    })
    return { lanterns, cyp, pots }
  }, [frontYaw])

  return (
    <group>
      <Island position={t0.center} radius={t0.r} depth={34} seed={11} bushes={30} />
      {BUILD_TIERS.slice(1).map((t, i) => (
        <Terrace key={i} center={t.center} r={t.r} top={t.y} base={t0.y - 0.5} />
      ))}
      {BUILD_STAIRS.map((s, i) => (
        <Stairs key={i} from={s.from} to={s.to} width={s.width} />
      ))}
      {/* houses on lower terraces */}
      <ArchHouse position={buildFrame(12, -17, 3)} yaw={frontYaw + 0.5} w={5.5} d={4.5} h={4.2} wall="terracotta" frame="green" />
      <ArchHouse position={buildFrame(12, 17, 3)} yaw={frontYaw - 0.5} w={5.5} d={4.5} h={4.2} wall="green" frame="stone" roof="dome" />
      <ArchHouse position={buildFrame(1, -13, 6)} yaw={frontYaw + 0.7} w={5} d={4} h={4.4} wall="terracotta" frame="green" roof="barrel" />
      {/* main hall on the summit */}
      <ArchHouse position={BUILD_HALL.pos} yaw={hallYaw} w={10} d={6.5} h={7} wall="green" frame="stone" />
      <group position={[BUILD_HALL.pos[0], BUILD_HALL.pos[1] + 7.4, BUILD_HALL.pos[2]]} rotation={[0, hallYaw, 0]}>
        <mesh material={mats().gold} castShadow>
          <boxGeometry args={[3.6, 3, 0.4]} />
        </mesh>
        <mesh position={[0, 0, 0.21]}>
          <planeGeometry args={[3.3, 2.7]} />
          <meshStandardMaterial map={emblemTexture('blocks', '#364532', '#B9C79A')} roughness={0.7} />
        </mesh>
      </group>
      <Banner position={buildFrame(-15.5, -6.2, 12)} yaw={hallYaw} emblem="blocks" color="#364532" height={3.4} />
      <Banner position={buildFrame(-15.5, 6.2, 12)} yaw={hallYaw} emblem="blocks" color="#364532" height={3.4} />
      <Banner position={buildFrame(24, -4.2, 3)} yaw={frontYaw} emblem="blocks" color="#364532" height={2.6} />
      <Banner position={buildFrame(24, 4.2, 3)} yaw={frontYaw} emblem="blocks" color="#364532" height={2.6} />
      <Crane position={BUILD_CRANE} />
      <Lanterns points={deco.lanterns} />
      <Cypresses points={deco.cyp} />
      <Pots points={deco.pots} />
      <Waterfall position={buildFrame(-6, -25.4, 1.6)} yaw={frontYaw - Math.PI / 2 - 0.25} width={3} height={26} />
      <Waterfall position={buildFrame(-10, 24.5, 1.6)} yaw={frontYaw + Math.PI / 2 + 0.4} width={2.4} height={24} />
    </group>
  )
}

// ------------------------------------------------------------------
// City 2 — مدينة البث (انتشر)
// ------------------------------------------------------------------
function BroadcastTower() {
  const m = mats()
  const rings = useRef<THREE.Group>(null)
  const ringMats = useMemo(
    () => [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#F2C46B').multiplyScalar(2.2), transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide })),
    [],
  )
  useFrame(({ clock }) => {
    rings.current?.children.forEach((c, i) => {
      const t = (clock.elapsedTime * 0.5 + i / 3) % 1
      c.scale.setScalar(0.6 + t * 1.8)
      if (ringMats[i]) ringMats[i].opacity = (1 - t) * 0.85
    })
  })
  const H = 14
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]]
  const drum = useMemo(() => {
    const g = new THREE.CylinderGeometry(5, 5, 3.2, 40, 1, true)
    return scaleUV(g, 6, 1)
  }, [])
  const sig = useMemo(() => new THREE.MeshStandardMaterial({ map: emblemTexture('signal', '#D5A95E', '#7A5A38'), roughness: 0.5 }), [])
  return (
    <group>
      {/* glazed drum building */}
      <mesh geometry={drum} material={m.glass} position={[0, 1.9, 0]} />
      <mesh material={m.wood} position={[0, 0.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[5.3, 5.5, 0.5, 40]} />
      </mesh>
      <mesh material={m.green} position={[0, 3.75, 0]} castShadow>
        <cylinderGeometry args={[5.4, 5.4, 0.8, 40]} />
      </mesh>
      <mesh material={m.stone} position={[0, 4.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[5.8, 5.6, 0.35, 40]} />
      </mesh>
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2
        return (
          <mesh key={i} material={m.woodDark} position={[Math.sin(a) * 5.02, 1.9, Math.cos(a) * 5.02]} rotation={[0, a, 0]}>
            <boxGeometry args={[0.18, 3.2, 0.18]} />
          </mesh>
        )
      })}
      {[0, Math.PI].map((a) => (
        <mesh key={a} material={sig} position={[Math.sin(a + 0.6) * 5.45, 2, Math.cos(a + 0.6) * 5.45]} rotation={[0, a + 0.6, 0]}>
          <boxGeometry args={[2.2, 2.2, 0.2]} />
        </mesh>
      ))}
      <CylinderCollider args={[2.2, 5.4]} position={[0, 2.2, 0]} />
      {/* lattice tower */}
      <group position={[0, 4.5, 0]}>
        {legs.map(([x, z], i) => (
          <mesh key={i} material={m.wood} position={[x * 0.9, H / 2, z * 0.9]} rotation={[z * 0.09, 0, -x * 0.09]} castShadow>
            <boxGeometry args={[0.28, H, 0.28]} />
          </mesh>
        ))}
        {Array.from({ length: 6 }, (_, i) => {
          const y = 1 + i * 2.2
          const w = 2.1 - i * 0.24
          return (
            <group key={i} position={[0, y, 0]}>
              {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((a) => (
                <group key={a} rotation={[0, a, 0]}>
                  <mesh material={m.gold} position={[0, 0, w / 2]}>
                    <boxGeometry args={[w, 0.12, 0.12]} />
                  </mesh>
                  <mesh material={m.wood} position={[0, 1.1, w / 2]} rotation={[0, 0, 0.8]}>
                    <boxGeometry args={[w * 1.3, 0.09, 0.09]} />
                  </mesh>
                </group>
              ))}
            </group>
          )
        })}
        <mesh material={m.gold} position={[0, H + 0.6, 0]} castShadow>
          <sphereGeometry args={[0.9, 24, 16]} />
        </mesh>
        <group ref={rings} position={[0, H + 0.6, 0]}>
          {ringMats.map((rm, i) => (
            <group key={i}>
              <mesh material={rm} rotation={[0, 0, 0]}>
                <torusGeometry args={[1.8, 0.12, 6, 40, Math.PI * 0.55]} />
              </mesh>
              <mesh material={rm} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[1.8, 0.12, 6, 40, Math.PI * 0.55]} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
      {/* satellite dishes on the drum roof */}
      {[1, -1].map((s) => (
        <group key={s} position={[s * 3.6, 4.5, -1.2]} rotation={[0, s * 0.7, 0]}>
          <mesh material={m.dark} position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.06, 0.08, 1, 6]} />
          </mesh>
          <mesh material={m.cream} position={[0, 1.4, 0.1]} rotation={[-1, 0, 0]} castShadow>
            <sphereGeometry args={[1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 3.2]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function SpreadCity() {
  const c = SPREAD_CENTER
  const deco = useMemo(() => {
    const lanterns: P4[] = []
    const bushes: P4[] = []
    const r = rng(31)
    // hub rim lanterns, avoid bridge mouths
    const mouths = [...SPREAD_SAT_BRIDGES.map((b) => b.from), HQ_BRIDGES[1].to]
    ringPoints(c, SPREAD_HUB_R - 0.9, c[1], 22).forEach((p) => {
      if (mouths.some((m) => Math.hypot(m[0] - p[0], m[2] - p[2]) < 3.4)) return
      lanterns.push(p)
    })
    SPREAD_SATS.forEach((s, i) => {
      const toward = Math.atan2(c[0] - s[0], -(c[2] - s[2])) * (180 / Math.PI)
      ringPoints(s, SPREAD_SAT_R - 0.7, s[1], 8, (deg) => angDiff(deg, toward) < 25, 0.85, i * 11).forEach((p) => lanterns.push(p))
      for (let k = 0; k < 4; k++) {
        const a = r() * Math.PI * 2
        bushes.push([s[0] + Math.sin(a) * (SPREAD_SAT_R - 1.2), s[1] + 0.2, s[2] + Math.cos(a) * (SPREAD_SAT_R - 1.2), 0.5 + r() * 0.4])
      }
    })
    return { lanterns, bushes }
  }, [c])
  return (
    <group>
      <Island position={c} radius={SPREAD_HUB_R} depth={22} seed={21} bushes={18} />
      <group position={c}>
        <BroadcastTower />
      </group>
      {SPREAD_SATS.map((s, i) => {
        const away = Math.atan2(s[0] - c[0], s[2] - c[2])
        return (
          <group key={i}>
            <Island position={s} radius={SPREAD_SAT_R} depth={12 + (i % 3) * 3} seed={40 + i} bushes={10} />
            <Waterfall position={[s[0] + Math.sin(away + 0.5) * (SPREAD_SAT_R - 0.2), s[1] - 1.4, s[2] + Math.cos(away + 0.5) * (SPREAD_SAT_R - 0.2)]} yaw={away + 0.5} width={1.6} height={14 + (i % 2) * 6} />
          </group>
        )
      })}
      {SPREAD_SAT_BRIDGES.map((b, i) => (
        <Bridge key={i} from={b.from} to={b.to} width={b.width} lanterns={false} />
      ))}
      <Banner position={spreadFrame(10.5, -4, c[1])} yaw={Math.atan2(-c[0], -c[2])} emblem="signal" color="#D5A95E" height={2.8} />
      <Banner position={spreadFrame(10.5, 4, c[1])} yaw={Math.atan2(-c[0], -c[2])} emblem="signal" color="#D5A95E" height={2.8} />
      <Lanterns points={deco.lanterns} />
      <BushSet points={deco.bushes} />
    </group>
  )
}

// ------------------------------------------------------------------
// City 3 — مدينة الحصاد (بيع)
// ------------------------------------------------------------------
function Fountain() {
  const m = mats()
  const lathe = useMemo(
    () =>
      new THREE.LatheGeometry(
        [[0, 0], [3.6, 0], [3.6, 0.7], [3.3, 0.75], [3.2, 0.35], [0.8, 0.35], [0.6, 1.6], [1.8, 1.8], [1.8, 2.1], [1.6, 2.1], [0.4, 2], [0.35, 3], [0.9, 3.15], [0.9, 3.35], [0.2, 3.3], [0.15, 3.8], [0, 4]].map(([x, y]) => new THREE.Vector2(x, y)),
        40,
      ),
    [],
  )
  const jets = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    jets.current?.children.forEach((c, i) => {
      c.scale.y = 0.85 + Math.sin(clock.elapsedTime * 3 + i) * 0.15
    })
  })
  const jetMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#dff4f7', transparent: true, opacity: 0.55, roughness: 0.1, emissive: '#bfe9f0', emissiveIntensity: 0.3 }), [])
  return (
    <group>
      <mesh geometry={lathe} material={m.stone} castShadow receiveShadow />
      <mesh material={m.water} position={[0, 0.6, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.8, 3.25, 40]} />
      </mesh>
      <mesh material={m.water} position={[0, 2.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.65, 32]} />
      </mesh>
      <group ref={jets}>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2
          return (
            <mesh key={i} material={jetMat} position={[Math.cos(a) * 1.3, 2.2, Math.sin(a) * 1.3]} rotation={[Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]}>
              <cylinderGeometry args={[0.03, 0.09, 1.6, 6]} />
            </mesh>
          )
        })}
        <mesh material={jetMat} position={[0, 4.6, 0]}>
          <cylinderGeometry args={[0.04, 0.1, 1.4, 6]} />
        </mesh>
      </group>
      <CylinderCollider args={[0.7, 3.6]} position={[0, 0.7, 0]} />
    </group>
  )
}

function GiantFunnel() {
  const m = mats()
  const coins = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    coins.current?.children.forEach((c, i) => {
      const t = (clock.elapsedTime * 0.45 + i / 6) % 1
      c.position.y = 5 - t * 6
      c.rotation.y = clock.elapsedTime * 2 + i
      c.visible = t < 0.95
    })
  })
  return (
    <group>
      <mesh material={m.gold} position={[0, 6, 0]} castShadow>
        <cylinderGeometry args={[2.6, 0.35, 3, 36, 1, true]} />
      </mesh>
      <mesh material={m.gold} position={[0, 4, 0]}>
        <cylinderGeometry args={[0.35, 0.35, 1.2, 12]} />
      </mesh>
      <group ref={coins}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} material={m.gold} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.3, 0.3, 0.06, 18]} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function SellCity() {
  const c = SELL_CENTER
  const m = mats()
  const wallMat = useMemo(() => {
    const w = m.terracotta.clone()
    w.side = THREE.DoubleSide
    return w
  }, [m])
  const ringGeos = useMemo(
    () =>
      SELL_RINGS.map((r) => {
        const g = new THREE.RingGeometry(r.inner, r.outer, 72, 2)
        // planar UVs in metres for tiles
        const p = g.attributes.position as THREE.BufferAttribute
        const uv = g.attributes.uv as THREE.BufferAttribute
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 5, p.getY(i) / 5)
        return g
      }),
    [],
  )
  const deco = useMemo(() => {
    const lanterns: P4[] = []
    const pots: P4[] = []
    lanterns.push(...ringPoints(c, 29.3, 2, 26, (d) => angDiff(d, 0) < 9, 0.9))
    lanterns.push(...ringPoints(c, 22.6, 2, 18, (d) => angDiff(d, 0) < 12, 0.75, 10))
    lanterns.push(...ringPoints(c, 15.5, 0, 14, (d) => angDiff(d, 180) < 16, 0.75, 6))
    lanterns.push(...ringPoints(c, 8.5, -2, 10, (d) => angDiff(d, 0) < 20, 0.7, 18))
    pots.push(...ringPoints(c, 9.6, -4 + 0.0, 0).map((p) => p))
    ringPoints(c, 7.2, -4, 8, (d) => angDiff(d, 0) < 25, 0.8, 22).forEach((p) => pots.push(p))
    return { lanterns, pots }
  }, [c])
  // stall positions: [radius, angleDeg, ringY]
  const stalls: [number, number, number][] = [
    [28.2, 25, 2], [28.2, -25, 2], [28.2, 95, 2], [28.2, -95, 2], [28.2, 125, 2], [28.2, -125, 2], [28.2, 150, 2], [28.2, -150, 2],
    [20.8, 40, 0], [20.8, -40, 0], [20.8, 140, 0], [20.8, -140, 0],
    [13.8, 125, -2], [13.8, -125, -2],
  ]
  return (
    <group>
      {/* rock underside + outer masonry rim */}
      <Island position={[c[0], -4.5, c[2]]} radius={30} depth={36} rim={0.01} seed={61} collider={false} bushes={0} />
      <mesh position={[c[0], (2 - 4.5) / 2, c[2]]} material={m.stone} castShadow receiveShadow>
        <cylinderGeometry args={[30, 30, 6.5, 72, 1, true]} />
      </mesh>
      {/* ring floors */}
      {SELL_RINGS.map((r, i) => (
        <mesh key={i} geometry={ringGeos[i]} material={m.tiles} position={[c[0], r.y, c[2]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow />
      ))}
      {/* retaining walls between rings (arched terracotta) */}
      {SELL_RINGS.map((r, i) => (
        <mesh key={`w${i}`} position={[c[0], r.y - 1, c[2]]} material={wallMat} receiveShadow castShadow>
          <cylinderGeometry args={[r.inner, r.inner, 2, 72, 1, true]} />
        </mesh>
      ))}
      {SELL_RINGS.map((r, i) => (
        <mesh key={`cap${i}`} position={[c[0], r.y + 0.1, c[2]]} rotation={[-Math.PI / 2, 0, 0]} material={m.stoneDark}>
          <ringGeometry args={[r.inner, r.inner + 0.5, 72]} />
        </mesh>
      ))}
      <mesh position={[c[0], SELL_PLAZA.y + 0.01, c[2]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[SELL_PLAZA.r, 48]} />
        <meshStandardMaterial color="#C98A5E" roughness={0.85} />
      </mesh>
      <mesh position={[c[0], SELL_PLAZA.y + 0.02, c[2]]} rotation={[-Math.PI / 2, 0, 0]} material={m.tiles}>
        <ringGeometry args={[4.5, 6.5, 48]} />
      </mesh>
      <group position={[c[0], SELL_PLAZA.y, c[2]]}>
        <Fountain />
      </group>
      {/* colliders */}
      <CylinderCollider args={[3, SELL_PLAZA.r + 0.2]} position={[c[0], SELL_PLAZA.y - 3, c[2]]} />
      {SELL_RINGS.map((r, i) => (
        <RingCollider key={i} center={c} inner={r.inner} outer={r.outer} y={r.y} n={i === 0 ? 40 : 32} />
      ))}
      {SELL_RAMPS.map((r, i) => (
        <Stairs key={i} from={r.from} to={r.to} width={r.width} walls={false} />
      ))}
      {stalls.map(([r, a, y], i) => {
        const p = sellPolar(r, a, y)
        return <Stall key={i} position={p} yaw={yawToward(p, c)} />
      })}
      {/* entrance gate with giant funnel over the HQ bridge landing */}
      <group position={sellPolar(28.6, 0, 2)} rotation={[0, yawToward(sellPolar(28.6, 0, 2), c), 0]}>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 3.4, 0, 0]}>
            <mesh material={m.stone} position={[0, 2.2, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.1, 4.4, 1.1]} />
            </mesh>
            <CuboidCollider args={[0.55, 2.2, 0.55]} position={[0, 2.2, 0]} />
          </group>
        ))}
        <mesh material={m.terracotta} position={[0, 4.8, 0]} castShadow>
          <boxGeometry args={[8, 0.9, 1.2]} />
        </mesh>
        <group position={[0, 1.6, 0]}>
          <GiantFunnel />
        </group>
        <Banner position={[-4.4, 0, 0.6]} emblem="funnel" color="#364532" height={2.6} />
        <Banner position={[4.4, 0, 0.6]} emblem="funnel" color="#364532" height={2.6} />
      </group>
      {/* main bazaar hall at the back with coin emblem */}
      {(() => {
        const p = sellPolar(26.5, 180, 2)
        const yaw = yawToward(p, c)
        return (
          <group>
            <ArchHouse position={p} yaw={yaw} w={9} d={5} h={6} wall="green" frame="terracotta" roof="barrel" />
            <group position={[p[0], p[1] + 7.6, p[2]]} rotation={[0, yaw, 0]}>
              <mesh material={m.terracotta} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[1.8, 1.8, 0.4, 36]} />
              </mesh>
              <mesh position={[0, 0, 0.21]}>
                <circleGeometry args={[1.6, 36]} />
                <meshStandardMaterial map={emblemTexture('coins', '#9C6139')} roughness={0.6} />
              </mesh>
            </group>
          </group>
        )
      })()}
      <Lanterns points={deco.lanterns} />
      <Pots points={deco.pots} />
      <Waterfall position={sellPolar(30.1, 120, 1.2)} yaw={(-120 * Math.PI) / 180 + Math.PI} width={3} height={28} />
      <Waterfall position={sellPolar(30.1, -140, 1.2)} yaw={(140 * Math.PI) / 180 + Math.PI} width={2.4} height={24} />
    </group>
  )
}

export function World() {
  useWaterfallClock()
  return (
    <RigidBody type="fixed" colliders={false}>
      <HQIsland />
      {HQ_BRIDGES.map((b) => (
        <Bridge key={b.city} from={b.from} to={b.to} width={b.width} />
      ))}
      <BuildCity />
      <SpreadCity />
      <SellCity />
    </RigidBody>
  )
}

export { BUILD_CENTER }
