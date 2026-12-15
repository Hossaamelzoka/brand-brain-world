import * as THREE from 'three'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, CylinderCollider } from '@react-three/rapier'
import { mats, rng, scaleUV } from './materials'
import type { V3 } from '../data/layout'

// ------------------------------------------------------------------
// Frame helpers
// ------------------------------------------------------------------
export function segmentFrame(from: V3, to: V3) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const dz = to[2] - from[2]
  const h = Math.hypot(dx, dz)
  const len = Math.hypot(h, dy)
  const yaw = Math.atan2(dx, dz)
  const pitch = -Math.atan2(dy, h)
  const mid: V3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]
  const rot = new THREE.Euler(pitch, yaw, 0, 'YXZ')
  return { len, h, dy, yaw, pitch, mid, rot }
}

// ------------------------------------------------------------------
// Floating island: masonry rim + tiled top + sculpted rock underside
// ------------------------------------------------------------------
function rockUnderside(r: number, depth: number, seed: number) {
  const geo = new THREE.ConeGeometry(r, depth, 40, 10, true)
  geo.rotateX(Math.PI) // point down
  geo.translate(0, -depth / 2, 0)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const rand = rng(seed)
  const phases = Array.from({ length: 6 }, () => rand() * Math.PI * 2)
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const t = -v.y / depth // 0 at top, 1 at tip
    if (t < 0.02) continue
    const a = Math.atan2(v.z, v.x)
    const n =
      Math.sin(a * 3 + phases[0]) * 0.18 +
      Math.sin(a * 7 + phases[1] + t * 4) * 0.1 +
      Math.sin(a * 13 + phases[2] + t * 9) * 0.05 +
      Math.sin(t * 11 + phases[3]) * 0.06
    // bulge in the upper third so it reads as a chunky rock, then taper
    const bulge = Math.sin(Math.min(t * 2.2, 1) * Math.PI) * 0.12
    const k = 1 + n * Math.min(1, t * 3) + bulge
    v.x *= k
    v.z *= k
    v.y += Math.sin(a * 5 + phases[4]) * depth * 0.04 * t
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  scaleUV(geo, (r * 2 * Math.PI) / 8, depth / 6)
  return geo
}

export function Island({
  position,
  radius,
  depth = radius * 1.4,
  rim = 1.4,
  seed = 1,
  top = 'tiles',
  collider = true,
  bushes = 14,
}: {
  position: V3
  radius: number
  depth?: number
  rim?: number
  seed?: number
  top?: 'tiles' | 'stone' | 'grass'
  collider?: boolean
  bushes?: number
}) {
  const m = mats()
  const rimGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(radius, radius * 0.985, rim, 64, 1, false)
    // scale side uvs (group 0) & cap uvs — approximate: overall scale by circumference
    const uv = g.attributes.uv as THREE.BufferAttribute
    const sideCount = 65 * 2
    for (let i = 0; i < uv.count; i++) {
      if (i < sideCount) uv.setXY(i, uv.getX(i) * ((radius * 2 * Math.PI) / 7), uv.getY(i) * (rim / 1.75))
      else uv.setXY(i, uv.getX(i) * (radius / 3.2), uv.getY(i) * (radius / 3.2))
    }
    return g
  }, [radius, rim])
  const under = useMemo(() => rockUnderside(radius * 0.99, depth, seed), [radius, depth, seed])
  const topMat = top === 'tiles' ? m.tiles : top === 'grass' ? m.grass : m.stone
  const bushPts = useMemo(() => {
    const r = rng(seed * 7 + 3)
    return Array.from({ length: bushes }, () => {
      const a = r() * Math.PI * 2
      const rr = radius * (0.9 + r() * 0.12)
      return [Math.cos(a) * rr, -rim * (0.3 + r() * 0.5), Math.sin(a) * rr, 0.6 + r() * 0.9] as const
    })
  }, [seed, bushes, radius, rim])

  return (
    <group position={position}>
      <mesh geometry={rimGeo} material={[m.stone, topMat, m.rock]} position={[0, -rim / 2, 0]} castShadow receiveShadow />
      <mesh geometry={under} material={m.rock} position={[0, -rim, 0]} castShadow receiveShadow />
      <BushSet points={bushPts} />
      {collider && <CylinderCollider args={[1.5, radius]} position={[0, -1.5, 0]} />}
    </group>
  )
}

// ------------------------------------------------------------------
// Instanced decor sets
// ------------------------------------------------------------------
const tmpObj = new THREE.Object3D()

function useInstanced(
  ref: React.RefObject<THREE.InstancedMesh | null>,
  points: readonly (readonly number[])[],
  fn: (o: THREE.Object3D, p: readonly number[], i: number) => void,
) {
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    points.forEach((p, i) => {
      tmpObj.position.set(p[0], p[1], p[2])
      tmpObj.rotation.set(0, 0, 0)
      tmpObj.scale.setScalar(1)
      fn(tmpObj, p, i)
      tmpObj.updateMatrix()
      mesh.setMatrixAt(i, tmpObj.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [points, ref, fn])
}

const bushGeo = new THREE.IcosahedronGeometry(1, 1)
export function BushSet({ points }: { points: readonly (readonly number[])[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const fn = useMemo(
    () => (o: THREE.Object3D, p: readonly number[], i: number) => {
      o.scale.set(p[3] ?? 1, (p[3] ?? 1) * 0.75, p[3] ?? 1)
      o.rotation.y = i * 1.7
    },
    [],
  )
  useInstanced(ref, points, fn)
  if (!points.length) return null
  return <instancedMesh ref={ref} args={[bushGeo, mats().foliage, points.length]} castShadow receiveShadow />
}

const cypGeo = (() => {
  const g = new THREE.ConeGeometry(0.7, 4.2, 8, 3)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    const k = 1 + Math.sin(y * 3 + i) * 0.08
    p.setX(i, p.getX(i) * k * (1.15 - Math.abs(y) * 0.05))
    p.setZ(i, p.getZ(i) * k)
  }
  g.translate(0, 2.6, 0)
  g.computeVertexNormals()
  return g
})()
const trunkGeo = new THREE.CylinderGeometry(0.12, 0.16, 0.8, 6).translate(0, 0.4, 0)
export function Cypresses({ points }: { points: readonly (readonly number[])[] }) {
  const a = useRef<THREE.InstancedMesh>(null)
  const b = useRef<THREE.InstancedMesh>(null)
  const fn = useMemo(
    () => (o: THREE.Object3D, p: readonly number[]) => {
      o.scale.setScalar(p[3] ?? 1)
    },
    [],
  )
  useInstanced(a, points, fn)
  useInstanced(b, points, fn)
  if (!points.length) return null
  return (
    <>
      <instancedMesh ref={a} args={[cypGeo, mats().foliage, points.length]} castShadow />
      <instancedMesh ref={b} args={[trunkGeo, mats().woodDark, points.length]} />
    </>
  )
}

// Lantern: stone post + brass cage + glowing core (bloom)
const postGeo = new THREE.BoxGeometry(0.42, 1.5, 0.42).translate(0, 0.75, 0)
const capGeo = new THREE.BoxGeometry(0.6, 0.18, 0.6).translate(0, 1.55, 0)
const cageGeo = new THREE.CylinderGeometry(0.2, 0.26, 0.5, 6, 1, true).translate(0, 1.92, 0)
const roofGeo = new THREE.ConeGeometry(0.32, 0.26, 6).translate(0, 2.3, 0)
const coreGeo = new THREE.SphereGeometry(0.15, 10, 8).translate(0, 1.92, 0)
export function Lanterns({ points }: { points: readonly (readonly number[])[] }) {
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)]
  const fn = useMemo(() => (o: THREE.Object3D, p: readonly number[]) => o.scale.setScalar(p[3] ?? 1), [])
  refs.forEach((r) => useInstanced(r, points, fn))
  const m = mats()
  if (!points.length) return null
  const n = points.length
  return (
    <>
      <instancedMesh ref={refs[0]} args={[postGeo, m.stone, n]} castShadow receiveShadow />
      <instancedMesh ref={refs[1]} args={[capGeo, m.stoneDark, n]} castShadow />
      <instancedMesh ref={refs[2]} args={[cageGeo, m.brass, n]} />
      <instancedMesh ref={refs[3]} args={[roofGeo, m.brass, n]} castShadow />
      <instancedMesh ref={refs[4]} args={[coreGeo, m.lampGlow, n]} />
    </>
  )
}

const potGeo = new THREE.LatheGeometry(
  [
    [0.0, 0], [0.32, 0], [0.42, 0.12], [0.5, 0.42], [0.44, 0.7], [0.3, 0.82], [0.34, 0.9], [0.0, 0.9],
  ].map(([x, y]) => new THREE.Vector2(x, y)),
  12,
)
export function Pots({ points }: { points: readonly (readonly number[])[] }) {
  const a = useRef<THREE.InstancedMesh>(null)
  const b = useRef<THREE.InstancedMesh>(null)
  const fn = useMemo(() => (o: THREE.Object3D, p: readonly number[]) => o.scale.setScalar(p[3] ?? 1), [])
  const fnPlant = useMemo(
    () => (o: THREE.Object3D, p: readonly number[]) => {
      const s = p[3] ?? 1
      o.position.y += 1.05 * s
      o.scale.set(0.55 * s, 0.5 * s, 0.55 * s)
    },
    [],
  )
  useInstanced(a, points, fn)
  useInstanced(b, points, fnPlant)
  if (!points.length) return null
  return (
    <>
      <instancedMesh ref={a} args={[potGeo, mats().clayPot, points.length]} castShadow />
      <instancedMesh ref={b} args={[bushGeo, mats().foliage, points.length]} castShadow />
    </>
  )
}

// ------------------------------------------------------------------
// Stone arch bridge with rails + colliders
// ------------------------------------------------------------------
export function Bridge({ from, to, width = 5, lanterns = true }: { from: V3; to: V3; width?: number; lanterns?: boolean }) {
  const f = useMemo(() => segmentFrame(from, to), [from, to])
  const m = mats()
  const L = f.len
  const deck = useMemo(() => scaleUV(new THREE.BoxGeometry(width, 0.5, L), width / 3, L / 3), [width, L])
  const rail = useMemo(() => scaleUV(new THREE.BoxGeometry(0.35, 0.75, L), 0.4, L / 3), [L])
  const arch = useMemo(() => {
    const H = Math.min(4, 1.6 + L * 0.06)
    const s = new THREE.Shape()
    s.moveTo(-L / 2, 0)
    s.lineTo(L / 2, 0)
    s.lineTo(L / 2, -H * 0.55)
    s.lineTo(L * 0.42, -H * 0.6)
    s.absellipse(0, -H * 1.05, L * 0.42, H * 0.85, 0, Math.PI, false)
    s.lineTo(-L / 2, -H * 0.6)
    s.lineTo(-L / 2, 0)
    const g = new THREE.ExtrudeGeometry(s, { depth: width - 0.6, bevelEnabled: false, curveSegments: 24 })
    g.translate(0, 0, -(width - 0.6) / 2)
    g.rotateY(Math.PI / 2)
    // world-ish UVs for masonry
    const uv = g.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3.5, uv.getY(i) / 3.5)
    return g
  }, [L, width])
  const lanternPts = useMemo(() => {
    if (!lanterns) return []
    const n = Math.max(1, Math.floor(L / 9))
    const pts: number[][] = []
    for (let i = 0; i <= n; i++) {
      const z = -L / 2 + 1.2 + ((L - 2.4) * i) / n
      pts.push([width / 2 - 0.2, 0.35, z, 0.75], [-width / 2 + 0.2, 0.35, z, 0.75])
    }
    return pts
  }, [L, width, lanterns])

  return (
    <group position={f.mid} rotation={f.rot}>
      <mesh geometry={deck} material={m.tiles} position={[0, -0.25, 0]} receiveShadow castShadow />
      <mesh geometry={rail} material={m.stone} position={[width / 2 - 0.18, 0.37, 0]} castShadow receiveShadow />
      <mesh geometry={rail} material={m.stone} position={[-width / 2 + 0.18, 0.37, 0]} castShadow receiveShadow />
      <mesh geometry={arch} material={m.stoneDark} position={[0, -0.5, 0]} castShadow receiveShadow />
      <Lanterns points={lanternPts} />
      <CuboidCollider args={[width / 2, 0.25, L / 2 + 0.6]} position={[0, -0.25, 0]} />
      <CuboidCollider args={[0.18, 0.9, L / 2 - 0.8]} position={[width / 2 - 0.18, 0.6, 0]} />
      <CuboidCollider args={[0.18, 0.9, L / 2 - 0.8]} position={[-width / 2 + 0.18, 0.6, 0]} />
    </group>
  )
}

// ------------------------------------------------------------------
// Stairs: visual steps + inclined ramp collider
// ------------------------------------------------------------------
export function Stairs({ from, to, width = 4, walls = true }: { from: V3; to: V3; width?: number; walls?: boolean }) {
  const dx = to[0] - from[0]
  const dz = to[2] - from[2]
  const run = Math.hypot(dx, dz)
  const rise = to[1] - from[1]
  const yaw = Math.atan2(dx, dz)
  const steps = Math.max(3, Math.round(Math.abs(rise) / 0.3))
  const m = mats()
  const stepGeo = useMemo(() => scaleUV(new THREE.BoxGeometry(width, 1, 1), width / 3, 0.3), [width])
  const f = useMemo(() => segmentFrame(from, to), [from, to])
  const sh = rise / steps
  const sd = run / steps
  return (
    <group>
      <group position={from} rotation={[0, yaw, 0]}>
        {Array.from({ length: steps }, (_, i) => {
          // each step is a block from the base up to its tread height
          const top = rise > 0 ? sh * (i + 1) : sh * i
          const base = Math.min(0, rise) - 0.5
          const hgt = Math.max(0.1, top - base)
          return (
            <mesh
              key={i}
              geometry={stepGeo}
              material={m.stone}
              position={[0, base + hgt / 2, sd * (i + 0.5)]}
              scale={[1, hgt, sd + 0.02]}
              castShadow
              receiveShadow
            />
          )
        })}
        {walls &&
          [-1, 1].map((sgn) => (
            <mesh
              key={sgn}
              material={m.stoneDark}
              position={[sgn * (width / 2 + 0.3), rise / 2 + 0.2, run / 2]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.6, Math.abs(rise) + 1.4, run]} />
            </mesh>
          ))}
      </group>
      <group position={f.mid} rotation={f.rot}>
        <CuboidCollider args={[width / 2, 0.2, f.len / 2 + 0.3]} position={[0, -0.12, 0]} />
      </group>
    </group>
  )
}

// ------------------------------------------------------------------
// Waterfall (animated shader) falling from an island edge
// ------------------------------------------------------------------
const waterfallMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform float uTime;
    float h(float n){ return fract(sin(n)*43758.5453); }
    void main(){
      float x = vUv.x; float y = vUv.y;
      float streak = 0.0;
      for(int i=0;i<4;i++){
        float fi = float(i);
        float sx = floor(x*(12.0+fi*7.0));
        float sp = 0.6 + h(sx+fi*13.0)*0.8;
        streak += smoothstep(0.55,1.0, fract(y*2.5 + uTime*sp + h(sx*1.7+fi)) ) * 0.35;
      }
      float edge = smoothstep(0.0,0.18,x)*smoothstep(1.0,0.82,x);
      float fade = smoothstep(0.0,0.35,y);
      vec3 col = mix(vec3(0.72,0.86,0.92), vec3(1.0), clamp(streak,0.0,1.0));
      float a = (0.55 + streak*0.45) * edge * fade;
      gl_FragColor = vec4(col, a);
    }
  `,
})

export function useWaterfallClock() {
  useFrame((_, dt) => {
    waterfallMat.uniforms.uTime.value += dt
  })
}

export function Waterfall({ position, yaw = 0, width = 2.2, height = 16 }: { position: V3; yaw?: number; width?: number; height?: number }) {
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <mesh material={waterfallMat} position={[0, -height / 2, 0.15]} renderOrder={2}>
        <planeGeometry args={[width, height, 1, 1]} />
      </mesh>
      <mesh material={mats().water} position={[0, 0.02, -0.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, 1.4]} />
      </mesh>
    </group>
  )
}

// ------------------------------------------------------------------
// Emblem textures (blocks / signal / funnel / brain) for banners & plaques
// ------------------------------------------------------------------
export type Emblem = 'blocks' | 'signal' | 'funnel' | 'brain' | 'coins'
const emblemCache = new Map<string, THREE.CanvasTexture>()
export function emblemTexture(kind: Emblem, bg: string, fg = '#E9C77B') {
  const key = kind + bg + fg
  if (emblemCache.has(key)) return emblemCache.get(key)!
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = bg
  g.fillRect(0, 0, 256, 256)
  g.fillStyle = fg
  g.strokeStyle = fg
  g.lineCap = 'round'
  g.lineJoin = 'round'
  if (kind === 'blocks') {
    const blk = (x: number, y: number) => {
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + 34, y - 17)
      g.lineTo(x + 68, y)
      g.lineTo(x + 34, y + 17)
      g.closePath()
      g.fill()
      g.globalAlpha = 0.75
      g.fillRect(x, y, 34, 26)
      g.globalAlpha = 0.55
      g.fillRect(x + 34, y, 34, 26)
      g.globalAlpha = 1
    }
    blk(94, 70)
    blk(60, 112)
    blk(128, 112)
    blk(26, 154)
    blk(94, 154)
    blk(162, 154)
  } else if (kind === 'signal') {
    g.lineWidth = 16
    g.beginPath()
    g.arc(128, 128, 22, 0, Math.PI * 2)
    g.fill()
    ;[52, 84].forEach((r) => {
      g.beginPath()
      g.arc(128, 128, r, -0.75, 0.75)
      g.stroke()
      g.beginPath()
      g.arc(128, 128, r, Math.PI - 0.75, Math.PI + 0.75)
      g.stroke()
    })
  } else if (kind === 'funnel') {
    g.beginPath()
    g.moveTo(52, 60)
    g.lineTo(204, 60)
    g.lineTo(144, 140)
    g.lineTo(144, 200)
    g.lineTo(112, 214)
    g.lineTo(112, 140)
    g.closePath()
    g.fill()
  } else if (kind === 'coins') {
    for (let i = 0; i < 4; i++) {
      g.beginPath()
      g.ellipse(110, 180 - i * 26, 56, 18, 0, 0, Math.PI * 2)
      g.fill()
    }
    g.beginPath()
    g.arc(170, 120, 48, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = bg
    g.font = 'bold 64px Cairo, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('$', 170, 124)
  } else {
    // stylised "B" brain mark
    g.font = '800 170px Cairo, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('B', 120, 136)
    g.beginPath()
    g.arc(190, 186, 16, 0, Math.PI * 2)
    g.fillStyle = '#C8643E'
    g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  emblemCache.set(key, t)
  return t
}

export function Banner({ position, yaw = 0, emblem, color = '#364532', height = 3.2, pole = true }: { position: V3; yaw?: number; emblem: Emblem; color?: string; height?: number; pole?: boolean }) {
  const m = mats()
  const tex = useMemo(() => emblemTexture(emblem, color), [emblem, color])
  const shape = useMemo(() => {
    const w = 1.4
    const s = new THREE.Shape()
    s.moveTo(-w / 2, 0)
    s.lineTo(w / 2, 0)
    s.lineTo(w / 2, -height)
    s.lineTo(0, -height - 0.55)
    s.lineTo(-w / 2, -height)
    s.closePath()
    const g = new THREE.ShapeGeometry(s)
    const uv = g.attributes.uv as THREE.BufferAttribute
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, 1 + p.getY(i) / w - 0.25)
    return g
  }, [height])
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.x = Math.sin(clock.elapsedTime * 1.4 + position[0]) * 0.04
  })
  const mat = useMemo(() => {
    const t = tex.clone()
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    t.needsUpdate = true
    return new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 })
  }, [tex])
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      {pole && (
        <mesh material={m.woodDark} position={[0, (height + 1.6) / 2, -0.08]} castShadow>
          <cylinderGeometry args={[0.07, 0.09, height + 1.6, 6]} />
        </mesh>
      )}
      <mesh material={m.brass} position={[0, height + 1.2, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.05, 0.05, 1.7, 6]} />
      </mesh>
      <group ref={ref} position={[0, height + 1.15, 0]}>
        <mesh geometry={shape} material={mat} castShadow />
      </group>
    </group>
  )
}

// ------------------------------------------------------------------
// Arched building (terracotta / green / cream) with glowing glazing
// ------------------------------------------------------------------
export function ArchHouse({
  position,
  yaw = 0,
  w = 6,
  d = 5,
  h = 4.5,
  wall = 'terracotta',
  frame = 'green',
  collider = true,
  roof = 'flat',
}: {
  position: V3
  yaw?: number
  w?: number
  d?: number
  h?: number
  wall?: 'terracotta' | 'green' | 'cream' | 'stone'
  frame?: 'green' | 'terracotta' | 'mustard' | 'stone'
  collider?: boolean
  roof?: 'flat' | 'dome' | 'barrel'
}) {
  const m = mats()
  const wallMat = m[wall]
  const frameMat = frame === 'stone' ? m.stoneDark : m[frame]
  const archGeo = useMemo(() => {
    const fw = w * 0.78
    const fh = h * 0.86
    const s = new THREE.Shape()
    s.moveTo(-fw / 2, 0)
    s.lineTo(fw / 2, 0)
    s.lineTo(fw / 2, fh - fw / 2)
    s.absarc(0, fh - fw / 2, fw / 2, 0, Math.PI, false)
    s.lineTo(-fw / 2, 0)
    const ow = fw * 0.72
    const hole = new THREE.Path()
    hole.moveTo(-ow / 2, 0.02)
    hole.lineTo(ow / 2, 0.02)
    hole.lineTo(ow / 2, fh - fw / 2)
    hole.absarc(0, fh - fw / 2, ow / 2, 0, Math.PI, false)
    hole.lineTo(-ow / 2, 0.02)
    s.holes.push(hole)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 20 })
    const uv = g.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3)
    const glass = new THREE.ShapeGeometry(
      (() => {
        const gs = new THREE.Shape()
        gs.moveTo(-ow / 2, 0.02)
        gs.lineTo(ow / 2, 0.02)
        gs.lineTo(ow / 2, fh - fw / 2)
        gs.absarc(0, fh - fw / 2, ow / 2, 0, Math.PI, false)
        gs.lineTo(-ow / 2, 0.02)
        return gs
      })(),
      20,
    )
    return { frame: g, glass, ow, fh, fw }
  }, [w, h])
  const body = useMemo(() => scaleUV(new THREE.BoxGeometry(w, h, d), w / 3, h / 3), [w, h, d])
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <mesh geometry={body} material={wallMat} position={[0, h / 2, 0]} castShadow receiveShadow />
      {/* stone cornice + base */}
      <mesh material={m.stone} position={[0, h + 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.5, 0.36, d + 0.5]} />
      </mesh>
      <mesh material={m.stoneDark} position={[0, 0.25, 0]} receiveShadow>
        <boxGeometry args={[w + 0.3, 0.5, d + 0.3]} />
      </mesh>
      {roof === 'dome' && (
        <mesh material={m.green} position={[0, h + 0.36, 0]} castShadow>
          <sphereGeometry args={[Math.min(w, d) * 0.42, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      )}
      {roof === 'barrel' && (
        <mesh material={m.terracottaDark} position={[0, h + 0.36, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[d * 0.45, d * 0.45, w * 0.9, 18, 1, false, 0, Math.PI]} />
        </mesh>
      )}
      {/* front arch frame + glowing glazing */}
      <mesh geometry={archGeo.frame} material={frameMat} position={[0, 0.05, d / 2 - 0.1]} castShadow />
      <mesh geometry={archGeo.glass} material={m.glass} position={[0, 0.05, d / 2 + 0.02]} />
      {/* mullions */}
      {[-1, 0, 1].map((k) => (
        <mesh key={k} material={m.dark} position={[(k * archGeo.ow) / 3, archGeo.fh / 2, d / 2 + 0.06]}>
          <boxGeometry args={[0.07, archGeo.fh * 0.95, 0.05]} />
        </mesh>
      ))}
      <mesh material={m.dark} position={[0, archGeo.fh * 0.45, d / 2 + 0.06]}>
        <boxGeometry args={[archGeo.ow, 0.07, 0.05]} />
      </mesh>
      {collider && <CuboidCollider args={[w / 2 + 0.2, h / 2, d / 2 + 0.2]} position={[0, h / 2, 0]} />}
    </group>
  )
}

// ------------------------------------------------------------------
// Market stall with striped awning
// ------------------------------------------------------------------
export function Stall({ position, yaw = 0, w = 3.4 }: { position: V3; yaw?: number; w?: number }) {
  const m = mats()
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <mesh material={m.wood} position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 1, 1.2]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={m.woodDark} position={[(s * w) / 2 - s * 0.1, 1.3, 0.55]} castShadow>
          <boxGeometry args={[0.12, 2.6, 0.12]} />
        </mesh>
      ))}
      <mesh material={m.awning} position={[0, 2.55, 0.9]} rotation={[0.45, 0, 0]} castShadow>
        <planeGeometry args={[w + 0.4, 1.9]} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} material={i % 2 ? m.cream : m.wood} position={[-w / 3 + (i * w) / 3, 1.2, 0.05]} castShadow>
          <boxGeometry args={[0.6, 0.4, 0.5]} />
        </mesh>
      ))}
      <CuboidCollider args={[w / 2, 0.6, 0.65]} position={[0, 0.6, 0]} />
    </group>
  )
}
