import * as THREE from 'three'
import { useMemo, useRef, type ReactNode, type JSX } from 'react'
import { useFrame } from '@react-three/fiber'
import { mats } from './materials'
import { emblemTexture } from './props'

/**
 * 21 station landmarks, each a small sculpted vignette that echoes the
 * curriculum idea. Local space: centred on the plinth, facing +Z, ground y=0.
 */

const M = () => mats()

function Spin({ speed = 0.5, axis = 'y', children, ...rest }: { speed?: number; axis?: 'x' | 'y' | 'z'; children: ReactNode } & JSX.IntrinsicElements['group']) {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation[axis] += dt * speed
  })
  return (
    <group ref={ref} {...rest}>
      {children}
    </group>
  )
}

function Bob({ amp = 0.15, speed = 1.5, children, ...rest }: { amp?: number; speed?: number; children: ReactNode } & JSX.IntrinsicElements['group']) {
  const ref = useRef<THREE.Group>(null)
  const base = (rest.position as number[] | undefined)?.[1] ?? 0
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = base + Math.sin(clock.elapsedTime * speed) * amp
  })
  return (
    <group ref={ref} {...rest}>
      {children}
    </group>
  )
}

function Box({ a, p, r, mat, cast = true }: { a: [number, number, number]; p: [number, number, number]; r?: [number, number, number]; mat: THREE.Material; cast?: boolean }) {
  return (
    <mesh position={p} rotation={r} material={mat} castShadow={cast} receiveShadow>
      <boxGeometry args={a} />
    </mesh>
  )
}
function Cyl({ a, p, r, mat }: { a: [number, number, number, number?]; p: [number, number, number]; r?: [number, number, number]; mat: THREE.Material }) {
  return (
    <mesh position={p} rotation={r} material={mat} castShadow receiveShadow>
      <cylinderGeometry args={[a[0], a[1], a[2], a[3] ?? 16]} />
    </mesh>
  )
}

const blueprintTex = (() => {
  let t: THREE.CanvasTexture | null = null
  return () => {
    if (t) return t
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = '#364532'
    g.fillRect(0, 0, 256, 256)
    g.strokeStyle = 'rgba(247,246,238,0.25)'
    g.lineWidth = 1
    for (let i = 0; i < 256; i += 16) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke()
      g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke()
    }
    g.strokeStyle = '#F7F6EE'
    g.lineWidth = 3
    const iso = (x: number, y: number, s: number) => {
      g.beginPath()
      g.moveTo(x, y); g.lineTo(x + s, y - s / 2); g.lineTo(x + 2 * s, y); g.lineTo(x + s, y + s / 2); g.closePath()
      g.moveTo(x, y); g.lineTo(x, y + s * 0.8); g.lineTo(x + s, y + s * 1.3); g.lineTo(x + 2 * s, y + s * 0.8); g.lineTo(x + 2 * s, y)
      g.moveTo(x + s, y + s / 2); g.lineTo(x + s, y + s * 1.3)
      g.stroke()
    }
    iso(88, 70, 40); iso(48, 120, 40); iso(128, 120, 40)
    t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }
})()

const boardTex = (() => {
  let t: THREE.CanvasTexture | null = null
  return () => {
    if (t) return t
    const c = document.createElement('canvas')
    c.width = 256; c.height = 192
    const g = c.getContext('2d')!
    g.fillStyle = '#F7F6EE'
    g.fillRect(0, 0, 256, 192)
    g.strokeStyle = '#364532'
    g.lineWidth = 2
    for (let x = 0; x <= 7; x++) { g.beginPath(); g.moveTo(16 + x * 32, 16); g.lineTo(16 + x * 32, 176); g.stroke() }
    for (let y = 0; y <= 5; y++) { g.beginPath(); g.moveTo(16, 16 + y * 32); g.lineTo(240, 16 + y * 32); g.stroke() }
    const cols = ['#9C6139', '#D5A95E', '#364532']
    for (let i = 0; i < 14; i++) {
      g.fillStyle = cols[i % 3]
      g.fillRect(20 + (i % 7) * 32, 20 + Math.floor(i / 7) * 32 + (i % 2) * 64, 24, 24)
    }
    t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }
})()

const screenTex = (() => {
  const cache = new Map<string, THREE.CanvasTexture>()
  return (kind: 'play' | 'bars' | 'ad') => {
    if (cache.has(kind)) return cache.get(kind)!
    const c = document.createElement('canvas')
    c.width = 256; c.height = 160
    const g = c.getContext('2d')!
    g.fillStyle = kind === 'ad' ? '#F7F6EE' : '#364532'
    g.fillRect(0, 0, 256, 160)
    if (kind === 'play') {
      g.fillStyle = '#F7F6EE'
      g.beginPath(); g.moveTo(108, 50); g.lineTo(160, 80); g.lineTo(108, 110); g.closePath(); g.fill()
    } else if (kind === 'bars') {
      g.fillStyle = '#D5A95E'
      ;[40, 60, 85, 115].forEach((h, i) => g.fillRect(50 + i * 42, 140 - h, 28, h))
    } else {
      g.fillStyle = '#9C6139'
      g.font = '800 48px Cairo, sans-serif'
      g.textAlign = 'center'
      g.fillText('عرض!', 128, 78)
      g.fillStyle = '#364532'
      g.fillRect(70, 100, 116, 30)
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    cache.set(kind, t)
    return t
  }
})()

function Screen({ kind, p, w = 1.6, h = 1, r }: { kind: 'play' | 'bars' | 'ad'; p: [number, number, number]; w?: number; h?: number; r?: [number, number, number] }) {
  const m = M()
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: screenTex(kind), emissive: '#ffffff', emissiveMap: screenTex(kind), emissiveIntensity: 0.35 }), [kind])
  return (
    <group position={p} rotation={r}>
      <Box a={[w + 0.16, h + 0.16, 0.12]} p={[0, 0, -0.04]} mat={m.wood} />
      <mesh position={[0, 0, 0.03]} material={mat}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </group>
  )
}

function Easel({ p, r, tex }: { p: [number, number, number]; r?: [number, number, number]; tex: THREE.Texture }) {
  const m = M()
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), [tex])
  return (
    <group position={p} rotation={r}>
      <Box a={[0.12, 2.6, 0.12]} p={[-0.7, 1.3, 0]} r={[0.12, 0, 0.08]} mat={m.wood} />
      <Box a={[0.12, 2.6, 0.12]} p={[0.7, 1.3, 0]} r={[0.12, 0, -0.08]} mat={m.wood} />
      <Box a={[0.12, 2.5, 0.12]} p={[0, 1.2, -0.5]} r={[-0.35, 0, 0]} mat={m.wood} />
      <Box a={[1.9, 1.5, 0.08]} p={[0, 1.75, 0.18]} r={[-0.12, 0, 0]} mat={m.wood} />
      <mesh position={[0, 1.76, 0.23]} rotation={[-0.12, 0, 0]} material={mat}>
        <planeGeometry args={[1.7, 1.3]} />
      </mesh>
      <Box a={[1.9, 0.1, 0.25]} p={[0, 0.98, 0.25]} mat={m.wood} />
    </group>
  )
}

function Scale({ p, s = 1 }: { p: [number, number, number]; s?: number }) {
  const m = M()
  const beam = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (beam.current) beam.current.rotation.z = Math.sin(clock.elapsedTime * 0.9) * 0.12
  })
  return (
    <group position={p} scale={s}>
      <Cyl a={[0.45, 0.55, 0.15]} p={[0, 0.08, 0]} mat={m.woodDark} />
      <Cyl a={[0.06, 0.08, 2.2, 8]} p={[0, 1.2, 0]} mat={m.gold} />
      <group ref={beam} position={[0, 2.25, 0]}>
        <Box a={[2.2, 0.08, 0.08]} p={[0, 0, 0]} mat={m.gold} />
        {[-1, 1].map((k) => (
          <group key={k} position={[k * 1.05, 0, 0]}>
            <Cyl a={[0.01, 0.01, 0.8, 4]} p={[0, -0.4, 0]} mat={m.gold} />
            <mesh position={[0, -0.85, 0]} material={m.gold} castShadow>
              <sphereGeometry args={[0.38, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

function Megaphone({ p, r, s = 1 }: { p: [number, number, number]; r?: [number, number, number]; s?: number }) {
  const m = M()
  return (
    <group position={p} rotation={r} scale={s}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.4]} material={m.cream} castShadow>
        <cylinderGeometry args={[0.55, 0.18, 1.1, 20, 1, true]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.25]} material={m.terracotta} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.4, 14]} />
      </mesh>
      <Box a={[0.14, 0.5, 0.14]} p={[0, -0.35, -0.1]} mat={m.gold} />
    </group>
  )
}

function Mic({ p }: { p: [number, number, number] }) {
  const m = M()
  return (
    <group position={p}>
      <Cyl a={[0.15, 0.18, 0.05]} p={[0, 0.02, 0]} mat={m.dark} />
      <Cyl a={[0.025, 0.025, 0.45, 6]} p={[0, 0.25, 0]} mat={m.dark} />
      <mesh position={[0, 0.55, 0]} material={m.brass} castShadow>
        <capsuleGeometry args={[0.09, 0.15, 4, 10]} />
      </mesh>
    </group>
  )
}

function Bubble({ p, color, s = 1 }: { p: [number, number, number]; color: THREE.Material; s?: number }) {
  const m = M()
  return (
    <Bob position={p} amp={0.12} speed={1.2 + s}>
      <group scale={s}>
        <mesh material={color} castShadow>
          <capsuleGeometry args={[0.45, 0.6, 6, 16]} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} material={color} castShadow scale={[1, 1, 0.6]}>
          <capsuleGeometry args={[0.45, 0.5, 6, 16]} />
        </mesh>
        <mesh position={[-0.35, -0.5, 0]} rotation={[0, 0, 0.6]} material={color}>
          <coneGeometry args={[0.18, 0.4, 8]} />
        </mesh>
        {[-0.3, 0, 0.3].map((x) => (
          <mesh key={x} position={[x, 0, 0.32]} material={m.wood}>
            <sphereGeometry args={[0.07, 8, 6]} />
          </mesh>
        ))}
      </group>
    </Bob>
  )
}

function Gear({ p, r = 1, teeth = 12, speed = 0.6, rot }: { p: [number, number, number]; r?: number; teeth?: number; speed?: number; rot?: [number, number, number] }) {
  const m = M()
  return (
    <group position={p} rotation={rot}>
      <Spin speed={speed} axis="z">
        <mesh material={m.gold} castShadow>
          <cylinderGeometry args={[r, r, 0.3, 32]} />
          <group />
        </mesh>
        {Array.from({ length: teeth }, (_, i) => {
          const a = (i / teeth) * Math.PI * 2
          return <Box key={i} a={[0.32 * r, 0.3, 0.3]} p={[Math.cos(a) * r, 0, Math.sin(a) * r]} r={[0, -a, 0]} mat={m.gold} />
        })}
        <Cyl a={[r * 0.35, r * 0.35, 0.34]} p={[0, 0, 0]} mat={m.woodDark} />
      </Spin>
    </group>
  )
}

function Coin({ p, d = 0 }: { p: [number, number, number]; d?: number }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = (clock.elapsedTime * 0.6 + d) % 1
    ref.current.position.y = p[1] - t * 2.4
    ref.current.rotation.y = clock.elapsedTime * 3 + d * 10
    ;(ref.current.material as THREE.Material).opacity = 1
  })
  return (
    <mesh ref={ref} position={p} rotation={[Math.PI / 2, 0, 0]} material={M().gold} castShadow>
      <cylinderGeometry args={[0.22, 0.22, 0.05, 18]} />
    </mesh>
  )
}

function Arch({ w = 2.4, h = 3, mat, depth = 0.5, p = [0, 0, 0], r }: { w?: number; h?: number; mat: THREE.Material; depth?: number; p?: [number, number, number]; r?: [number, number, number] }) {
  const geo = useMemo(() => {
    const s = new THREE.Shape()
    const t = 0.35
    s.moveTo(-w / 2 - t, 0)
    s.lineTo(-w / 2, 0)
    s.lineTo(-w / 2, h - w / 2)
    s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true)
    s.lineTo(w / 2, 0)
    s.lineTo(w / 2 + t, 0)
    s.lineTo(w / 2 + t, h - w / 2)
    s.absarc(0, h - w / 2, w / 2 + t, 0, Math.PI, false)
    s.lineTo(-w / 2 - t, 0)
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 18 })
    g.translate(0, 0, -depth / 2)
    const uv = g.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.5, uv.getY(i) / 2.5)
    return g
  }, [w, h, depth])
  return <mesh geometry={geo} material={mat} position={p} rotation={r} castShadow receiveShadow />
}

function Figure({ p, color }: { p: [number, number, number]; color: THREE.Material }) {
  const m = M()
  return (
    <group position={p}>
      <Cyl a={[0.32, 0.38, 0.3]} p={[0, 0.15, 0]} mat={m.stoneDark} />
      <mesh position={[0, 0.9, 0]} material={color} castShadow>
        <capsuleGeometry args={[0.28, 0.6, 4, 12]} />
      </mesh>
      <mesh position={[0, 1.55, 0]} material={m.cream} castShadow>
        <sphereGeometry args={[0.24, 16, 12]} />
      </mesh>
    </group>
  )
}

function Lamp({ p, s = 1 }: { p: [number, number, number]; s?: number }) {
  const m = M()
  return (
    <group position={p} scale={s}>
      <Cyl a={[0.25, 0.32, 0.12]} p={[0, 0.06, 0]} mat={m.gold} />
      <Cyl a={[0.04, 0.04, 0.9, 6]} p={[0, 0.5, 0]} mat={m.gold} />
      <mesh position={[0, 1.15, 0]} material={m.lampGlow}>
        <sphereGeometry args={[0.32, 20, 14]} />
      </mesh>
      <mesh position={[0, 1.15, 0]} material={m.glass}>
        <sphereGeometry args={[0.4, 20, 14]} />
      </mesh>
    </group>
  )
}

// ------------------------------------------------------------------
// The 21 vignettes
// ------------------------------------------------------------------
const L: Record<number, () => JSX.Element> = {
  1: () => {
    const m = M()
    return (
      <group>
        <Easel p={[-0.6, 0, 0]} r={[0, 0.25, 0]} tex={blueprintTex()} />
        <group position={[1.3, 0, 0.4]}>
          <Cyl a={[0.5, 0.5, 0.9]} p={[0, 0.45, 0]} mat={m.clayPot} />
          {[0, 1, 2].map((i) => (
            <Cyl key={i} a={[0.09, 0.09, 1.4, 8]} p={[-0.18 + i * 0.18, 1.2, (i - 1) * 0.1]} r={[0, 0, (i - 1) * 0.12]} mat={m.cream} />
          ))}
        </group>
        <Spin position={[0.6, 0.35, 1.3]} speed={0.4}>
          <Cyl a={[0.45, 0.45, 0.12, 24]} p={[0, 0, 0]} mat={m.gold} />
          <Box a={[0.08, 0.06, 0.7]} p={[0, 0.09, 0]} mat={m.terracotta} />
        </Spin>
      </group>
    )
  },
  2: () => {
    const m = M()
    return (
      <group>
        <Figure p={[-1.2, 0, -0.3]} color={m.terracotta} />
        <Figure p={[0, 0, -0.6]} color={m.green} />
        <Figure p={[1.2, 0, -0.3]} color={m.mustard} />
        {[0, 1, 2, 3, 4].map((i) => (
          <Arch key={i} w={0.6} h={0.9 + i * 0.12} depth={0.2} mat={i === 1 ? m.terracotta : m.stone} p={[-1.6 + i * 0.8, 0, 1.2]} />
        ))}
      </group>
    )
  },
  3: () => {
    const m = M()
    return (
      <group>
        <Cyl a={[0.9, 1.1, 2.6, 16]} p={[0, 1.3, -0.3]} mat={m.stone} />
        <mesh position={[0, 2.6, -0.3]} material={m.green} castShadow>
          <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <Spin position={[0, 3.1, -0.3]} speed={0.3}>
          <Cyl a={[0.16, 0.24, 2, 12]} p={[0, 0.2, 0.7]} r={[1.1, 0, 0]} mat={m.gold} />
        </Spin>
        <Arch w={0.8} h={1.4} depth={0.3} mat={m.terracotta} p={[0, 0, 0.75]} />
      </group>
    )
  },
  4: () => {
    const m = M()
    return (
      <group>
        <Cyl a={[1, 1.15, 0.6, 24]} p={[0, 0.3, 0]} mat={m.green} />
        <Cyl a={[0.8, 0.9, 0.5, 24]} p={[0, 0.85, 0]} mat={m.stone} />
        <Bob position={[0, 1.8, 0]} amp={0.12}>
          <Spin speed={0.6}>
            <mesh material={m.gold} castShadow>
              <torusGeometry args={[0.45, 0.08, 10, 24]} />
            </mesh>
            {Array.from({ length: 5 }, (_, i) => {
              const a = (i / 5) * Math.PI * 2
              return (
                <mesh key={i} position={[Math.cos(a) * 0.45, 0.25, Math.sin(a) * 0.45]} material={m.gold} castShadow>
                  <coneGeometry args={[0.1, 0.4, 6]} />
                </mesh>
              )
            })}
          </Spin>
        </Bob>
        <Box a={[3.2, 0.06, 0.06]} p={[0, 0.06, 1.4]} mat={m.gold} />
        <Box a={[0.06, 0.06, 2.4]} p={[0, 0.06, 1.4]} mat={m.gold} />
      </group>
    )
  },
  5: () => {
    const m = M()
    return (
      <group>
        <Scale p={[-0.8, 0, 0]} />
        {[0, 1, 2, 3].map((i) => (
          <Box key={i} a={[0.8, 0.35 + i * 0.35, 0.8]} p={[0.7 + i * 0.45, (0.35 + i * 0.35) / 2, 0.6 - i * 0.35]} mat={i % 2 ? m.green : m.stone} />
        ))}
      </group>
    )
  },
  6: () => {
    const m = M()
    return (
      <group>
        <Arch w={1.8} h={2.8} mat={m.green} p={[0.9, 0, -0.4]} />
        <group position={[-1.1, 0, 0.3]}>
          <Easel p={[0, 0, 0]} r={[0, 0.4, 0]} tex={emblemTexture('brain', '#F7F6EE', '#364532')} />
        </group>
        {[m.green, m.mustard, m.terracotta, m.cream].map((mat, i) => (
          <mesh key={i} position={[0.1 + i * 0.35, 0.18, 1.3]} material={mat} castShadow>
            <sphereGeometry args={[0.17, 12, 8]} />
          </mesh>
        ))}
      </group>
    )
  },
  7: () => {
    const m = M()
    const board = useMemo(() => new THREE.MeshStandardMaterial({ map: boardTex() }), [])
    const lever = useRef<THREE.Group>(null)
    useFrame(({ clock }) => {
      if (lever.current) lever.current.rotation.x = -0.5 + Math.sin(clock.elapsedTime) * 0.35
    })
    return (
      <group>
        <Box a={[2.6, 2, 0.14]} p={[-0.3, 1.6, -0.6]} mat={m.wood} />
        <mesh position={[-0.3, 1.6, -0.52]} material={board}>
          <planeGeometry args={[2.4, 1.8]} />
        </mesh>
        <Box a={[0.12, 0.7, 0.12]} p={[-1.4, 0.35, -0.6]} mat={m.wood} />
        <Box a={[0.12, 0.7, 0.12]} p={[0.8, 0.35, -0.6]} mat={m.wood} />
        <group position={[1.4, 0, 0.6]}>
          <Box a={[0.8, 0.5, 0.6]} p={[0, 0.25, 0]} mat={m.green} />
          <group ref={lever} position={[0, 0.5, 0]}>
            <Cyl a={[0.05, 0.05, 1.2, 8]} p={[0, 0.6, 0]} mat={m.gold} />
            <mesh position={[0, 1.25, 0]} material={m.terracotta} castShadow>
              <sphereGeometry args={[0.15, 12, 8]} />
            </mesh>
          </group>
        </group>
      </group>
    )
  },
  8: () => {
    const m = M()
    return (
      <group>
        <Box a={[3.4, 0.3, 2]} p={[0, 0.15, -0.2]} mat={m.stone} />
        {[-1.3, -0.45, 0.45, 1.3].map((x) => (
          <group key={x}>
            <Cyl a={[0.2, 0.24, 2.4, 12]} p={[x, 1.5, 0.4]} mat={m.cream} />
            <Box a={[0.55, 0.15, 0.55]} p={[x, 2.75, 0.4]} mat={m.stone} />
          </group>
        ))}
        <Box a={[3.4, 0.3, 1.6]} p={[0, 2.95, 0]} mat={m.stone} />
        <mesh position={[0, 3.45, 0]} rotation={[0, Math.PI / 4, 0]} material={m.terracotta} castShadow scale={[1, 0.4, 1]}>
          <coneGeometry args={[2.3, 1.6, 4]} />
        </mesh>
        <Box a={[1.4, 1.2, 0.1]} p={[0, 1.4, -0.9]} mat={m.green} />
      </group>
    )
  },
  9: () => {
    const m = M()
    return (
      <group>
        <Cyl a={[1.3, 1.45, 0.5, 24]} p={[0, 0.25, 0]} mat={m.stone} />
        <mesh position={[0, 0.5, 0]} material={m.glass}>
          <sphereGeometry args={[1.2, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <Lamp p={[0, 0.5, 0]} s={1.1} />
        <Bob position={[0, 2.6, 0]} amp={0.2}>
          <mesh material={M().lampGlow}>
            <octahedronGeometry args={[0.22]} />
          </mesh>
        </Bob>
      </group>
    )
  },
  10: () => {
    const m = M()
    return (
      <group>
        <Arch w={2} h={3} mat={m.terracotta} p={[0, 0, -0.3]} />
        <Bob position={[0, 2.1, 0.4]} amp={0.15}>
          <group rotation={[0, 0, Math.PI]}>
            <mesh material={m.terracotta} castShadow>
              <torusGeometry args={[0.55, 0.2, 12, 24, Math.PI]} />
            </mesh>
            <Cyl a={[0.2, 0.2, 0.35, 12]} p={[0.55, -0.12, 0]} mat={m.cream} />
            <Cyl a={[0.2, 0.2, 0.35, 12]} p={[-0.55, -0.12, 0]} mat={m.cream} />
          </group>
        </Bob>
        <Screen kind="play" p={[1.6, 1, 0.6]} r={[0, -0.5, 0]} w={1} h={0.65} />
      </group>
    )
  },
  11: () => {
    const m = M()
    return (
      <group>
        <Box a={[3.4, 0.5, 2]} p={[0, 0.25, -0.2]} mat={m.wood} />
        <Arch w={2.6} h={3.2} mat={m.green} p={[0, 0.5, -0.9]} depth={0.4} />
        <Box a={[1.2, 2.4, 0.08]} p={[-0.7, 1.7, -0.95]} mat={m.terracotta} />
        <Box a={[1.2, 2.4, 0.08]} p={[0.7, 1.7, -0.95]} mat={m.terracotta} />
        {[0.4, 0.7, 1.05, 1.5].map((h, i) => (
          <Box key={i} a={[0.35, h, 0.35]} p={[-0.9 + i * 0.6, 0.5 + h / 2, 0.4]} mat={m.gold} />
        ))}
      </group>
    )
  },
  12: () => {
    const m = M()
    return (
      <group>
        <group position={[-0.6, 0, 0.2]}>
          {[0, 1, 2].map((i) => (
            <Box key={i} a={[0.05, 1.5, 0.05]} p={[Math.sin((i / 3) * Math.PI * 2) * 0.3, 0.72, Math.cos((i / 3) * Math.PI * 2) * 0.3]} r={[Math.cos((i / 3) * Math.PI * 2) * 0.2, 0, -Math.sin((i / 3) * Math.PI * 2) * 0.2]} mat={m.dark} />
          ))}
          <Box a={[0.6, 0.4, 0.8]} p={[0, 1.6, 0]} mat={m.dark} />
          <Cyl a={[0.16, 0.16, 0.4, 14]} p={[0, 1.6, 0.55]} r={[Math.PI / 2, 0, 0]} mat={m.dark} />
        </group>
        <group position={[1.1, 0, -0.3]}>
          <Box a={[0.05, 2, 0.05]} p={[0, 1, 0]} mat={m.dark} />
          <mesh position={[0, 2.1, 0.1]} rotation={[0.2, -0.5, 0]} material={m.lampGlow}>
            <planeGeometry args={[0.9, 0.9]} />
          </mesh>
          <Box a={[1, 1, 0.08]} p={[0, 2.1, 0.04]} r={[0.2, -0.5, 0]} mat={m.dark} />
        </group>
      </group>
    )
  },
  13: () => {
    const m = M()
    const top = useRef<THREE.Group>(null)
    useFrame(({ clock }) => {
      if (top.current) top.current.rotation.z = Math.max(0, Math.sin(clock.elapsedTime * 2)) * 0.5
    })
    const bars = useRef<THREE.Group>(null)
    useFrame(({ clock }) => {
      bars.current?.children.forEach((c, i) => {
        c.scale.y = 0.4 + Math.abs(Math.sin(clock.elapsedTime * 2 + i * 0.6)) * 1.2
      })
    })
    return (
      <group>
        <group position={[-0.5, 0.8, 0]} rotation={[0, 0.2, 0]}>
          <Box a={[1.6, 1, 0.12]} p={[0, 0, 0]} mat={m.dark} />
          <group ref={top} position={[-0.8, 0.55, 0]}>
            <Box a={[1.6, 0.22, 0.12]} p={[0.8, 0.05, 0]} mat={m.cream} />
          </group>
        </group>
        <Box a={[0.5, 0.3, 0.5]} p={[-0.5, 0.15, 0]} mat={m.wood} />
        <group ref={bars} position={[1.2, 0, 0.3]}>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[-0.1 + (i - 2) * 0.25, 0.5, i * 0.05]} material={i % 2 ? m.gold : m.terracotta} castShadow>
              <boxGeometry args={[0.16, 1, 0.16]} />
            </mesh>
          ))}
        </group>
      </group>
    )
  },
  14: () => {
    const m = M()
    return (
      <group>
        <Cyl a={[0.9, 0.9, 0.08, 24]} p={[0, 0.9, 0]} mat={m.wood} />
        <Cyl a={[0.1, 0.2, 0.9, 8]} p={[0, 0.45, 0]} mat={m.woodDark} />
        <Mic p={[-0.4, 0.94, 0]} />
        <Mic p={[0.4, 0.94, 0]} />
        {[-1.4, 1.4].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <Box a={[0.8, 0.5, 0.8]} p={[0, 0.25, 0]} mat={m.terracotta} />
            <Box a={[0.8, 0.8, 0.2]} p={[x > 0 ? 0.3 : -0.3, 0.75, 0]} r={[0, Math.PI / 2, 0]} mat={m.terracotta} />
          </group>
        ))}
        <Bubble p={[-1, 2.4, -0.4]} color={m.cream} s={0.8} />
        <Bubble p={[0.6, 2.9, -0.6]} color={m.mustard} s={0.7} />
        <Bubble p={[1.5, 2.2, -0.2]} color={m.green} s={0.6} />
      </group>
    )
  },
  15: () => {
    const m = M()
    return (
      <group>
        {[0.6, 1.1, 1.7, 2.5, 3.3].map((h, i) => (
          <Box key={i} a={[0.45, h, 0.45]} p={[-1.3 + i * 0.55, h / 2, 0]} mat={m.gold} />
        ))}
        <group position={[1.6, 0, -0.6]}>
          <Cyl a={[0.06, 0.06, 1.6, 8]} p={[0, 0.8, 0]} mat={m.dark} />
          <Spin position={[0, 1.7, 0]} speed={0.5}>
            <mesh rotation={[-0.8, 0, 0]} material={m.cream} castShadow>
              <sphereGeometry args={[0.6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 3]} />
            </mesh>
          </Spin>
        </group>
      </group>
    )
  },
  16: () => {
    const m = M()
    return (
      <group>
        <Cyl a={[0.9, 1, 0.2, 24]} p={[0, 0.1, 0]} mat={m.gold} />
        <Cyl a={[0.08, 0.08, 1.6, 8]} p={[0, 1, 0]} mat={m.gold} />
        <mesh position={[0, 2.4, 0]} material={m.gold} castShadow>
          <cylinderGeometry args={[1.1, 0.15, 1.3, 32, 1, true]} />
        </mesh>
        {[0, 0.33, 0.66].map((d) => (
          <Coin key={d} p={[0, 4.4, 0]} d={d} />
        ))}
        {[0, 1, 2, 3, 4].map((i) => (
          <Cyl key={i} a={[0.25, 0.25, 0.06, 16]} p={[0.6, 0.25 + i * 0.06, 0.6]} mat={m.gold} />
        ))}
      </group>
    )
  },
  17: () => {
    const m = M()
    return (
      <group>
        <Box a={[2, 0.1, 1.1]} p={[0, 0.95, 0]} mat={m.wood} />
        <Box a={[1.8, 0.9, 0.9]} p={[0, 0.45, 0]} mat={m.woodDark} />
        <Cyl a={[0.05, 0.05, 2.6, 8]} p={[1.4, 1.3, -0.4]} mat={m.woodDark} />
        <mesh position={[1.4, 2.7, -0.4]} material={m.terracotta} castShadow>
          <coneGeometry args={[1.4, 0.7, 12, 1, true]} />
        </mesh>
        <Box a={[0.5, 0.06, 0.35]} p={[-0.3, 1.04, 0.1]} mat={m.cream} />
        <Cyl a={[0.08, 0.08, 0.25, 8]} p={[0.3, 1.1, 0.2]} mat={m.green} />
        <Arch w={1.4} h={2.4} mat={m.green} p={[-1.4, 0, -0.6]} />
      </group>
    )
  },
  18: () => {
    const m = M()
    return (
      <group>
        {[-1, 1].map((k) => (
          <group key={k} position={[k * 1.1, 0, -0.2]}>
            <Box a={[0.12, 1.4, 0.12]} p={[0, 0.7, 0]} mat={m.woodDark} />
            <Screen kind={k < 0 ? 'ad' : 'bars'} p={[0, 2, 0]} w={1.5} h={1} />
          </group>
        ))}
        <Megaphone p={[0, 1.1, 0.8]} r={[0.3, 0, 0]} s={1.1} />
        <Box a={[0.4, 0.8, 0.4]} p={[0, 0.4, 0.8]} mat={m.stone} />
      </group>
    )
  },
  19: () => {
    const m = M()
    const heart = useMemo(() => {
      const s = new THREE.Shape()
      s.moveTo(0, -0.5)
      s.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.35)
      s.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5)
      return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 4, curveSegments: 18 })
    }, [])
    return (
      <group>
        <Bob position={[0, 2, 0]} amp={0.15}>
          <Spin speed={0.5}>
            <mesh geometry={heart} material={m.terracotta} position={[0, 0, -0.17]} castShadow />
          </Spin>
        </Bob>
        {[[-1, 0.3, 0.6], [-1.3, 0.25, -0.3], [1.1, 0.35, 0.4], [-1.05, 0.85, 0.55]].map((b, i) => (
          <group key={i} position={[b[0], b[1], b[2]]}>
            <Box a={[0.6, 0.6 + (i % 2) * 0.1, 0.6]} p={[0, 0, 0]} mat={i % 2 ? m.cream : m.terracotta} />
            <Box a={[0.62, 0.62, 0.1]} p={[0, 0, 0]} mat={m.gold} />
          </group>
        ))}
        <Cyl a={[0.7, 0.8, 0.8, 20]} p={[0, 0.4, 0]} mat={m.stone} />
      </group>
    )
  },
  20: () => {
    const m = M()
    const card = useMemo(() => new THREE.MeshStandardMaterial({ map: screenTex('bars') }), [])
    return (
      <group>
        <Gear p={[-0.6, 1.6, -0.4]} r={0.8} speed={0.5} />
        <Gear p={[0.62, 1.05, -0.35]} r={0.5} teeth={9} speed={-0.8} />
        <Gear p={[0.55, 2.3, -0.45]} r={0.38} teeth={8} speed={-1.05} />
        <group position={[1.4, 0, 0.6]} rotation={[0, -0.5, 0]}>
          <Box a={[0.1, 1.1, 0.1]} p={[0, 0.55, 0]} mat={m.woodDark} />
          <Box a={[1, 0.7, 0.06]} p={[0, 1.35, 0]} r={[-0.3, 0, 0]} mat={m.wood} />
          <mesh position={[0, 1.36, 0.04]} rotation={[-0.3, 0, 0]} material={card}>
            <planeGeometry args={[0.9, 0.6]} />
          </mesh>
        </group>
      </group>
    )
  },
  21: () => {
    const m = M()
    const crystal = useMemo(
      () =>
        new THREE.MeshPhysicalMaterial({
          color: '#F4D58A',
          emissive: '#D5A95E',
          emissiveIntensity: 1.6,
          roughness: 0.1,
          metalness: 0.1,
          transmission: 0.3,
          thickness: 0.5,
          flatShading: true,
        }),
      [],
    )
    return (
      <group>
        <Cyl a={[1.1, 1.3, 0.5, 6]} p={[0, 0.25, 0]} mat={m.green} />
        <Cyl a={[0.8, 0.95, 0.3, 6]} p={[0, 0.65, 0]} mat={m.gold} />
        <Bob position={[0, 2.1, 0]} amp={0.18} speed={1.1}>
          <Spin speed={0.7}>
            <mesh material={crystal} scale={[0.75, 1.3, 0.75]}>
              <octahedronGeometry args={[0.7, 0]} />
            </mesh>
          </Spin>
          <Spin speed={-0.9} axis="z">
            <mesh material={m.gold} rotation={[Math.PI / 2.4, 0, 0]}>
              <torusGeometry args={[1.15, 0.04, 8, 48]} />
            </mesh>
          </Spin>
          <Spin speed={0.6} axis="x">
            <mesh material={m.gold} rotation={[0, Math.PI / 3, 0]}>
              <torusGeometry args={[1.3, 0.035, 8, 48]} />
            </mesh>
          </Spin>
        </Bob>
      </group>
    )
  },
}

export function Landmark({ id }: { id: number }) {
  const C = L[id]
  return C ? <C /> : null
}
