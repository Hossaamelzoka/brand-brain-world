import * as THREE from 'three'
import { Suspense, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { CylinderCollider } from '@react-three/rapier'
import { PLACEMENTS, type Placement } from '../data/layout'
import { STATIONS, CITY_META } from '../data/stations'
import { heroState, nextStationId, useGame } from '../store'
import { mats } from './materials'
import { Landmark } from './Landmarks'

// Any ./assets/models/station-<id>.glb (or <id>.glb) dropped into the project replaces the fallback vignette.
const modelUrls = import.meta.glob('/assets/models/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
function modelFor(id: number): string | null {
  for (const [path, url] of Object.entries(modelUrls)) {
    const name = path.split('/').pop()!.replace('.glb', '')
    if (name === `station-${id}` || name === String(id)) return url
  }
  return null
}

function GlbModel({ url }: { url: string }) {
  const { scene } = useGLTF(url, true)
  const obj = useMemo(() => {
    const s = scene.clone(true)
    // normalise: fit into ~4m footprint, pivot on the ground
    const box = new THREE.Box3().setFromObject(s)
    const size = box.getSize(new THREE.Vector3())
    const k = 4 / Math.max(size.x, size.z, 0.001)
    s.scale.setScalar(k)
    const b2 = new THREE.Box3().setFromObject(s)
    const c = b2.getCenter(new THREE.Vector3())
    s.position.set(-c.x, -b2.min.y, -c.z)
    s.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    return s
  }, [scene])
  return <primitive object={obj} />
}

const numberTex = new Map<string, THREE.CanvasTexture>()
function badgeTexture(n: number, color: string, done: boolean) {
  const key = `${n}-${color}-${done}`
  if (numberTex.has(key)) return numberTex.get(key)!
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.beginPath()
  g.arc(64, 64, 58, 0, Math.PI * 2)
  g.fillStyle = done ? '#D5A95E' : '#F7F6EE'
  g.fill()
  g.lineWidth = 8
  g.strokeStyle = done ? '#F7F6EE' : color
  g.stroke()
  g.fillStyle = done ? '#ffffff' : color === '#D5A95E' ? '#7A5A38' : color
  g.font = '800 62px Cairo, Tajawal, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(done ? '★' : String(n), 64, 70)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  numberTex.set(key, t)
  return t
}

const beamMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color('#ffd27a') } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
  fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uColor;
    void main(){ float a = (1.0 - vUv.y) * 0.55; a *= 0.75 + 0.25*sin(vUv.y*30.0 - uTime*4.0); gl_FragColor = vec4(uColor*1.6, a); }`,
})

function StationNode({ p }: { p: Placement }) {
  const st = STATIONS[p.id - 1]
  const color = CITY_META[st.city].color
  const m = mats()
  const visited = useGame((s) => s.visited.includes(p.id))
  const isNext = useGame((s) => nextStationId(s.visited) === p.id)
  const isNear = useGame((s) => s.nearStation === p.id)
  const url = modelFor(p.id)
  const inlay = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.7 }), [color])
  const badgeMat = useMemo(
    () => new THREE.SpriteMaterial({ map: badgeTexture(p.id, color, visited), depthWrite: false, toneMapped: false }),
    [p.id, color, visited],
  )
  const ring = useRef<THREE.Mesh>(null)
  const badge = useRef<THREE.Sprite>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (ring.current) {
      ring.current.rotation.z = t * 0.6
      const s = isNear ? 1.08 + Math.sin(t * 6) * 0.03 : 1
      ring.current.scale.setScalar(s)
    }
    if (badge.current) badge.current.position.y = 5.4 + Math.sin(t * 1.6 + p.id) * 0.15
  })

  return (
    <group position={p.pos} rotation={[0, p.yaw, 0]}>
      {/* plinth */}
      <mesh material={m.stone} position={[0, 0.17, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[2.3, 2.45, 0.34, 40]} />
      </mesh>
      <mesh material={inlay} position={[0, 0.345, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[1.75, 2.05, 48]} />
      </mesh>
      <mesh ref={ring} material={visited ? m.gold : m.brass} position={[0, 0.36, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.18, 0.05, 6, 64]} />
      </mesh>
      <CylinderCollider args={[0.17, 2.35]} position={[0, 0.17, 0]} />
      <group position={[0, 0.34, -0.2]}>
        {url ? (
          <Suspense fallback={<Landmark id={p.id} />}>
            <GlbModel url={url} />
          </Suspense>
        ) : (
          <Landmark id={p.id} />
        )}
      </group>
      <sprite ref={badge} material={badgeMat} position={[0, 5.4, 0]} scale={[1.15, 1.15, 1]} />
      {(isNext || isNear) && !visited && (
        <mesh material={beamMat} position={[0, 9, 0]}>
          <cylinderGeometry args={[0.55, 1.6, 18, 20, 1, true]} />
        </mesh>
      )}
      {visited && (
        <mesh material={m.gold} position={[1.75, 0.5, 1.4]} rotation={[-Math.PI / 2.6, 0, 0]} castShadow>
          <cylinderGeometry args={[0.38, 0.38, 0.08, 24]} />
        </mesh>
      )}
    </group>
  )
}

/** Checks hero proximity to every station each frame (cheap: 21 distance checks). */
function Proximity() {
  const setNear = useGame((s) => s.setNear)
  useFrame((_, dt) => {
    beamMat.uniforms.uTime.value += dt
    const h = heroState.pos
    let best: number | null = null
    let bestD = 4.6 * 4.6
    for (const p of PLACEMENTS) {
      const dx = p.pos[0] - h.x
      const dz = p.pos[2] - h.z
      const dy = Math.abs(p.pos[1] - h.y)
      const d = dx * dx + dz * dz
      if (dy < 3.5 && d < bestD) {
        best = p.id
        bestD = d
      }
    }
    setNear(best)
  })
  return null
}

export function Stations() {
  return (
    <group>
      {PLACEMENTS.map((p) => (
        <StationNode key={p.id} p={p} />
      ))}
      <Proximity />
    </group>
  )
}
