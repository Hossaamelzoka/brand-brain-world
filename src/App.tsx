import * as THREE from 'three'
import { Suspense, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import { AdaptiveDpr, Preload } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, SMAA, HueSaturation, BrightnessContrast } from '@react-three/postprocessing'
import { SkyDome, Lighting, CloudSea, DistantIslands } from './world/Environment'
import { World } from './world/World'
import { Stations } from './world/Stations'
import { Hero, CameraRig } from './player/Hero'
import { TouchControls, useKeyboard } from './player/controls'
import { HUD } from './ui/HUD'
import { useGame } from './store'

const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)
const lowPower = isTouch || (typeof navigator !== 'undefined' && (navigator.hardwareConcurrency ?? 8) <= 4)
const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function Loader() {
  return (
    <div className="loader">
      <div className="brand-mark big" aria-hidden>
        <span>THE</span>
        <b>BRAND</b>
        <b>
          BRAIN<i>.</i>
        </b>
      </div>
      <p>بنجهّز العالم فوق السحاب…</p>
    </div>
  )
}

export default function App() {
  useKeyboard()
  const started = useGame((s) => s.started)
  const overlayOpen = useGame((s) => s.activeStation !== null || s.mapOpen || s.cameraMode === 'sky')
  const fog = useMemo(() => new THREE.Fog('#EEDBC5', 90, 380), [])
  return (
    <>
      <Suspense fallback={<Loader />}>
        <Canvas
          shadows={{ type: THREE.PCFSoftShadowMap }}
          dpr={[1, lowPower ? 1.25 : 1.5]}
          camera={{ fov: 52, near: 0.3, far: 1200, position: [0, 9, 22] }}
          gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
          onCreated={({ scene }) => {
            scene.fog = fog
            scene.background = new THREE.Color('#EEDBC5')
          }}
        >
          <AdaptiveDpr pixelated={false} />
          <SkyDome />
          <Lighting />
          <CloudSea low={lowPower} />
          <DistantIslands />
          <Physics gravity={[0, -26, 0]} timeStep="vary">
            <World />
            <Stations />
            <Hero />
          </Physics>
          <CameraRig />
          <EffectComposer multisampling={0}>
            <SMAA />
            <Bloom intensity={reducedMotion ? 0.45 : 0.7} luminanceThreshold={1.0} luminanceSmoothing={0.25} mipmapBlur radius={0.7} />
            <HueSaturation saturation={0.06} />
            <BrightnessContrast contrast={0.06} />
            <Vignette offset={0.3} darkness={0.42} />
          </EffectComposer>
          <Preload all />
        </Canvas>
      </Suspense>
      <HUD />
      {isTouch && started && !overlayOpen && <TouchControls />}
    </>
  )
}
