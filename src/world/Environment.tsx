import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Cloud, Clouds, Environment, Lightformer } from '@react-three/drei'
import { mats, rng } from './materials'
import { heroState } from '../store'

/** Golden-hour gradient sky dome with a soft sun disc. */
export function SkyDome() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          zenith: { value: new THREE.Color('#6B9AC4') },
          mid: { value: new THREE.Color('#BCC6CC') },
          horizon: { value: new THREE.Color('#F5DEC4') },
          below: { value: new THREE.Color('#EBD6BF') },
          sunDir: { value: new THREE.Vector3(-0.55, 0.32, -0.75).normalize() },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vDir; uniform vec3 zenith, mid, horizon, below, sunDir;
          void main(){
            float h = vDir.y;
            vec3 c = h > 0.0
              ? mix(mix(horizon, mid, smoothstep(0.0, 0.22, h)), zenith, smoothstep(0.18, 0.75, h))
              : mix(horizon, below, smoothstep(0.0, -0.25, h));
            float s = max(dot(normalize(vDir), sunDir), 0.0);
            c += vec3(1.0, 0.82, 0.55) * (pow(s, 6.0) * 0.35 + pow(s, 64.0) * 0.6);
            c += vec3(1.0,0.97,0.9) * smoothstep(0.9993, 0.9998, s) * 2.0;
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    [],
  )
  const ref = useRef<THREE.Mesh>(null)
  const { camera } = useThree()
  useFrame(() => ref.current?.position.copy(camera.position))
  return (
    <mesh ref={ref} material={mat} frustumCulled={false} renderOrder={-1}>
      <sphereGeometry args={[900, 32, 16]} />
    </mesh>
  )
}

/** Sun light with a shadow frustum that follows the hero (keeps shadows crisp & cheap). */
export function Lighting() {
  const sun = useRef<THREE.DirectionalLight>(null)
  const target = useMemo(() => new THREE.Object3D(), [])
  const offset = useMemo(() => new THREE.Vector3(-55, 70, -75), [])
  useFrame(() => {
    const l = sun.current
    if (!l) return
    const p = heroState.pos
    // snap to texel grid to avoid shimmering
    const snap = 0.5
    const x = Math.round(p.x / snap) * snap
    const z = Math.round(p.z / snap) * snap
    target.position.set(x, p.y, z)
    l.position.set(x + offset.x, p.y + offset.y, z + offset.z)
    target.updateMatrixWorld()
  })
  return (
    <>
      <hemisphereLight args={['#FFF1DC', '#B8875E', 0.95]} />
      <ambientLight intensity={0.18} color="#ffe2c0" />
      <directionalLight
        ref={sun}
        target={target}
        color="#FFE4B5"
        intensity={3.1}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-camera-near={10}
        shadow-camera-far={220}
      />
      <primitive object={target} />
      {/* warm bounce from the cloud sea */}
      <directionalLight position={[40, -30, 60]} intensity={0.35} color="#F3C9A0" />
      {/* procedural golden-hour IBL for gold/brass reflections (no external HDR download) */}
      <Environment resolution={256} frames={1} environmentIntensity={0.62}>
        {/* soft blue-warm zenith sky */}
        <Lightformer form="ring" intensity={1.8} color="#8FB8D8" position={[0, 12, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[24, 24, 1]} />
        {/* bright golden sun disc matching directional light */}
        <Lightformer form="circle" intensity={6} color="#FFF0C8" position={[-14, 10, -18]} scale={9} target={[0, 0, 0]} />
        {/* warm golden-hour horizon bands */}
        <Lightformer form="rect" intensity={2.6} color="#F6D9B2" position={[0, 2, -20]} scale={[40, 10, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#F5DEC4" position={[0, 2, 20]} scale={[40, 10, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#F3D6B0" position={[20, 2, 0]} scale={[40, 10, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.4} color="#F7DFBE" position={[-20, 2, 0]} scale={[40, 10, 1]} target={[0, 0, 0]} />
        {/* warm stone/terracotta ground bounce */}
        <Lightformer form="rect" intensity={1.6} color="#C99666" position={[0, -10, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[36, 36, 1]} />
      </Environment>
    </>
  )
}

/** Sea of clouds under the archipelago + drifting high clouds. */
export function CloudSea({ low = false }: { low?: boolean }) {
  const puffs = useMemo(() => {
    const r = rng(42)
    const n = low ? 14 : 26
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + r() * 0.3
      const d = 30 + r() * 150
      return {
        pos: [Math.cos(a) * d, -34 - r() * 14, Math.sin(a) * d] as [number, number, number],
        seed: i,
        scale: 1 + r() * 0.8,
      }
    })
  }, [low])
  const high = useMemo(() => {
    const r = rng(7)
    return Array.from({ length: low ? 4 : 8 }, (_, i) => ({
      pos: [(r() - 0.5) * 400, 45 + r() * 40, (r() - 0.5) * 400] as [number, number, number],
      seed: 100 + i,
    }))
  }, [low])
  const group = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.004
  })
  return (
    <group ref={group}>
      <Clouds material={THREE.MeshBasicMaterial} limit={low ? 220 : 420} frustumCulled={false}>
        {puffs.map((p) => (
          <Cloud
            key={p.seed}
            seed={p.seed}
            position={p.pos}
            bounds={[34 * p.scale, 6, 34 * p.scale]}
            segments={low ? 8 : 14}
            volume={26 * p.scale}
            smallestVolume={0.5}
            color="#FFF8EE"
            fade={120}
            growth={6}
            speed={0.05}
            opacity={0.92}
          />
        ))}
        {high.map((p) => (
          <Cloud key={p.seed} seed={p.seed} position={p.pos} bounds={[30, 4, 14]} segments={10} volume={14} color="#FFFBF4" opacity={0.85} speed={0.04} fade={200} />
        ))}
      </Clouds>
      {/* flat haze plane to fill gaps under the cloud puffs */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -46, 0]}>
        <circleGeometry args={[700, 48]} />
        <meshBasicMaterial color="#F1DDC6" fog />
      </mesh>
    </group>
  )
}

/** Distant mini floating islands with tiny buildings (background parallax, like the boards). */
export function DistantIslands() {
  const m = mats()
  const items = useMemo(() => {
    const r = rng(99)
    return Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2 + r() * 0.25
      const d = 150 + r() * 120
      return {
        pos: [Math.cos(a) * d, -6 + r() * 30, Math.sin(a) * d] as [number, number, number],
        s: 3 + r() * 5,
        houses: Array.from({ length: 2 + Math.floor(r() * 4) }, () => ({
          x: (r() - 0.5) * 1.1,
          z: (r() - 0.5) * 1.1,
          h: 0.3 + r() * 0.7,
          w: 0.25 + r() * 0.3,
          c: r(),
        })),
      }
    })
  }, [])
  const cone = useMemo(() => new THREE.ConeGeometry(1, 1.6, 9, 3).rotateX(Math.PI).translate(0, -0.8, 0), [])
  return (
    <group>
      {items.map((it, i) => (
        <group key={i} position={it.pos} scale={it.s}>
          <mesh geometry={cone} material={m.rock} />
          <mesh material={m.stone} position={[0, 0.05, 0]}>
            <cylinderGeometry args={[1, 1, 0.12, 12]} />
          </mesh>
          {it.houses.map((h, j) => (
            <mesh key={j} position={[h.x, 0.1 + h.h / 2, h.z]} material={h.c > 0.6 ? m.terracotta : h.c > 0.3 ? m.cream : m.stoneDark}>
              <boxGeometry args={[h.w, h.h, h.w]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}
