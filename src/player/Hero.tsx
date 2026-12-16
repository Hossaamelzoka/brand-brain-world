import * as THREE from 'three'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CapsuleCollider, RigidBody, useRapier, type RapierRigidBody, type RapierCollider } from '@react-three/rapier'
import type { KinematicCharacterController } from '@dimforge/rapier3d-compat'
import { heroState, input, useGame } from '../store'
import { SPAWN, placementOf, type V3 } from '../data/layout'
import { mats } from '../world/materials'
import { sfx } from '../audio'

const WALK = 6
const SPRINT = 10.5
const JUMP = 9.5
const GRAVITY = 26

/** Crisp canvas texture for the "THE BRAND BRAIN." logo patch on the backpack. */
function makeBrandLogoTex() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 192
  const g = c.getContext('2d')!
  g.fillStyle = '#FFFFFF'
  g.beginPath()
  g.roundRect(4, 4, 248, 184, 24)
  g.fill()
  g.strokeStyle = 'rgba(54, 69, 50, 0.22)'
  g.lineWidth = 6
  g.stroke()
  g.fillStyle = '#364532'
  g.textAlign = 'left'
  g.textBaseline = 'top'
  g.font = '800 24px Cairo, system-ui, sans-serif'
  g.fillText('THE', 22, 18)
  g.font = '900 56px Cairo, system-ui, sans-serif'
  g.fillText('BRAND', 20, 44)
  g.fillText('BRAIN', 20, 102)
  g.fillStyle = '#9C6139'
  g.beginPath()
  g.arc(216, 146, 10, 0, Math.PI * 2)
  g.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Stylised Brand Brain explorer: black short-sleeve tee, black pants, white sneakers, and branded backpack. */
function HeroModel({ phase }: { phase: React.MutableRefObject<number> }) {
  const m = mats()
  const legL = useRef<THREE.Group>(null)
  const legR = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const outfit = useMemo(
    () => ({
      skin: new THREE.MeshStandardMaterial({ color: '#E8B996', roughness: 0.72 }),
      shirt: new THREE.MeshStandardMaterial({ color: '#1F2024', roughness: 0.86 }),
      pants: new THREE.MeshStandardMaterial({ color: '#16171A', roughness: 0.92 }),
      sneaker: new THREE.MeshStandardMaterial({ color: '#F7F7F5', roughness: 0.48 }),
      sole: new THREE.MeshStandardMaterial({ color: '#DEDCD5', roughness: 0.75 }),
      pack: new THREE.MeshStandardMaterial({ color: '#2B3728', roughness: 0.8 }),
      strap: new THREE.MeshStandardMaterial({ color: '#1A2118', roughness: 0.85 }),
      logo: new THREE.MeshStandardMaterial({ map: makeBrandLogoTex(), roughness: 0.45 }),
    }),
    [],
  )
  useFrame(() => {
    const s = Math.min(heroState.speed / SPRINT, 1)
    const sw = Math.sin(phase.current) * 0.9 * s
    if (legL.current) legL.current.rotation.x = sw
    if (legR.current) legR.current.rotation.x = -sw
    if (armL.current) armL.current.rotation.x = -sw * 0.8
    if (armR.current) armR.current.rotation.x = sw * 0.8
    if (body.current) body.current.position.y = Math.abs(Math.cos(phase.current)) * 0.07 * s + (heroState.grounded ? 0 : 0.05)
  })
  return (
    <group ref={body}>
      {/* legs (black pants) + white sneakers */}
      {[[-0.16, legL], [0.16, legR]].map(([x, ref]) => (
        <group key={x as number} ref={ref as React.RefObject<THREE.Group>} position={[x as number, 0.72, 0]}>
          <mesh material={outfit.pants} position={[0, -0.3, 0]} castShadow>
            <capsuleGeometry args={[0.115, 0.4, 4, 10]} />
          </mesh>
          {/* white sneaker upper */}
          <mesh material={outfit.sneaker} position={[0, -0.61, 0.04]} castShadow>
            <boxGeometry args={[0.21, 0.11, 0.3]} />
          </mesh>
          {/* rounded white toe cap */}
          <mesh material={outfit.sneaker} position={[0, -0.625, 0.19]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 0.06, 12]} />
          </mesh>
          {/* sneaker sole */}
          <mesh material={outfit.sole} position={[0, -0.675, 0.055]} castShadow>
            <boxGeometry args={[0.22, 0.04, 0.34]} />
          </mesh>
        </group>
      ))}

      {/* waist / pants top */}
      <mesh material={outfit.pants} position={[0, 0.8, 0]} castShadow>
        <cylinderGeometry args={[0.31, 0.3, 0.16, 16]} />
      </mesh>

      {/* torso (black short-sleeve t-shirt) */}
      <mesh material={outfit.shirt} position={[0, 1.14, 0]} castShadow>
        <capsuleGeometry args={[0.3, 0.38, 6, 16]} />
      </mesh>
      {/* t-shirt hem */}
      <mesh material={outfit.shirt} position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.315, 0.325, 0.1, 16]} />
      </mesh>
      {/* crew-neck collar + neck */}
      <mesh material={outfit.shirt} position={[0, 1.44, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.16, 0.035, 8, 18]} />
      </mesh>
      <mesh material={outfit.skin} position={[0, 1.5, 0]}>
        <cylinderGeometry args={[0.11, 0.12, 0.14, 12]} />
      </mesh>

      {/* backpack with Brand Brain logo on the back */}
      <group position={[0, 1.16, -0.35]}>
        {/* main pack body */}
        <mesh material={outfit.pack} castShadow receiveShadow>
          <boxGeometry args={[0.48, 0.54, 0.24]} />
        </mesh>
        {/* rounded top flap */}
        <mesh material={outfit.pack} position={[0, 0.26, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.12, 0.12, 0.48, 14]} />
        </mesh>
        {/* lower front pocket */}
        <mesh material={outfit.pack} position={[0, -0.14, -0.13]} castShadow>
          <boxGeometry args={[0.42, 0.2, 0.08]} />
        </mesh>
        {/* gold zipper trim */}
        <mesh material={m.gold} position={[0, -0.04, -0.175]}>
          <boxGeometry args={[0.38, 0.02, 0.015]} />
        </mesh>
        {/* Brand Brain logo patch (facing -Z toward the camera) */}
        <mesh material={outfit.logo} position={[0, 0.11, -0.128]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.38, 0.285]} />
        </mesh>
        {/* top handle */}
        <mesh material={outfit.strap} position={[0, 0.37, 0]}>
          <torusGeometry args={[0.07, 0.018, 6, 14, Math.PI]} />
        </mesh>
      </group>
      {/* backpack shoulder straps wrapping front-to-back over the shoulders */}
      {[-0.2, 0.2].map((x) => (
        <mesh key={x} material={outfit.strap} position={[x, 1.18, -0.04]} rotation={[0, Math.PI / 2, 0]} scale={[0.92, 1.05, 1]}>
          <torusGeometry args={[0.27, 0.03, 6, 20]} />
        </mesh>
      ))}

      {/* arms: black short sleeves + bare forearms */}
      {[[-0.4, armL], [0.4, armR]].map(([x, ref]) => (
        <group key={x as number} ref={ref as React.RefObject<THREE.Group>} position={[x as number, 1.32, 0]}>
          {/* short black sleeve */}
          <mesh material={outfit.shirt} position={[0, -0.07, 0]} castShadow>
            <capsuleGeometry args={[0.105, 0.14, 4, 10]} />
          </mesh>
          {/* bare forearm */}
          <mesh material={outfit.skin} position={[0, -0.32, 0]} castShadow>
            <capsuleGeometry args={[0.082, 0.24, 4, 8]} />
          </mesh>
          {/* hand */}
          <mesh material={outfit.skin} position={[0, -0.5, 0]}>
            <sphereGeometry args={[0.088, 10, 8]} />
          </mesh>
        </group>
      ))}

      {/* head */}
      <mesh material={outfit.skin} position={[0, 1.78, 0]} castShadow>
        <sphereGeometry args={[0.27, 20, 16]} />
      </mesh>
      {[-0.09, 0.09].map((x) => (
        <mesh key={x} material={m.dark} position={[x, 1.8, 0.24]}>
          <sphereGeometry args={[0.035, 8, 6]} />
        </mesh>
      ))}
      {/* cap */}
      <mesh material={m.green} position={[0, 1.94, 0]} castShadow>
        <sphereGeometry args={[0.285, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh material={m.green} position={[0, 1.94, 0.2]} rotation={[0.15, 0, 0]}>
        <boxGeometry args={[0.36, 0.04, 0.28]} />
      </mesh>
      <mesh material={m.gold} position={[0, 2.08, 0.18]}>
        <sphereGeometry args={[0.05, 8, 6]} />
      </mesh>
    </group>
  )
}

/** Floating companion orb "BB" that follows the hero and points to the next station. */
function Companion() {
  const ref = useRef<THREE.Group>(null)
  const m = mats()
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFD98A').multiplyScalar(2.4), toneMapped: false }), [])
  const target = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }, dt) => {
    const g = ref.current
    if (!g) return
    const t = clock.elapsedTime
    const side = new THREE.Vector3(Math.cos(heroState.yaw), 0, -Math.sin(heroState.yaw))
    target.copy(heroState.pos).addScaledVector(side, 0.9).add(new THREE.Vector3(0, 2.3 + Math.sin(t * 2) * 0.15, 0))
    g.position.lerp(target, 1 - Math.exp(-dt * 5))
    g.rotation.y += dt * 1.5
  })
  return (
    <group ref={ref} position={[SPAWN[0] + 1, SPAWN[1] + 2, SPAWN[2]]}>
      <mesh material={glow}>
        <sphereGeometry args={[0.16, 16, 12]} />
      </mesh>
      <mesh material={m.gold}>
        <torusGeometry args={[0.28, 0.025, 6, 30]} />
      </mesh>
      <mesh material={m.gold} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.24, 0.02, 6, 30]} />
      </mesh>
    </group>
  )
}

export function Hero() {
  const body = useRef<RapierRigidBody>(null)
  const collider = useRef<RapierCollider>(null)
  const visual = useRef<THREE.Group>(null)
  const { world } = useRapier()
  const ctrl = useRef<KinematicCharacterController | null>(null)
  const vy = useRef(0)
  const phase = useRef(0)
  const lastStep = useRef(0)
  const wasGrounded = useRef(true)
  const safe = useRef(new THREE.Vector3(...SPAWN))
  const safePrev = useRef(new THREE.Vector3(...SPAWN))
  const coyote = useRef(0)
  const teleport = useGame((s) => s.teleport)
  const busy = useGame((s) => s.activeStation !== null || s.mapOpen || !s.started)

  useEffect(() => {
    const c = world.createCharacterController(0.06)
    c.setUp({ x: 0, y: 1, z: 0 })
    c.setMaxSlopeClimbAngle((50 * Math.PI) / 180)
    c.setMinSlopeSlideAngle((60 * Math.PI) / 180)
    c.enableAutostep(0.55, 0.25, true)
    c.enableSnapToGround(0.5)
    c.setApplyImpulsesToDynamicBodies(false)
    ctrl.current = c
    return () => {
      world.removeCharacterController(c)
      ctrl.current = null
    }
  }, [world])

  const place = (p: V3 | THREE.Vector3) => {
    const v = Array.isArray(p) ? new THREE.Vector3(...p) : p
    body.current?.setNextKinematicTranslation(v)
    body.current?.setTranslation(v, true)
    heroState.pos.copy(v)
    vy.current = 0
  }

  useEffect(() => {
    if (teleport) {
      place(teleport.pos)
      safe.current.set(...teleport.pos)
      safePrev.current.set(...teleport.pos)
      if (teleport.camYaw !== undefined) {
        input.camYaw = teleport.camYaw
        heroState.yaw = teleport.camYaw + Math.PI
        if (visual.current) visual.current.rotation.y = heroState.yaw
      }
    }
  }, [teleport])

  const tmp = useMemo(() => ({ dir: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3() }), [])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30)
    const rb = body.current
    const col = collider.current
    const c = ctrl.current
    if (!rb || !col || !c) return

    // camera-relative movement
    const yaw = input.camYaw
    tmp.fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw))
    tmp.right.set(-tmp.fwd.z, 0, tmp.fwd.x)
    tmp.dir.set(0, 0, 0)
    if (!busy) {
      tmp.dir.addScaledVector(tmp.fwd, input.forward).addScaledVector(tmp.right, input.right)
    }
    const len = tmp.dir.length()
    if (len > 1) tmp.dir.divideScalar(len)
    const speed = (input.sprint ? SPRINT : WALK) * Math.min(1, len)

    const grounded = c.computedGrounded()
    if (grounded) coyote.current = 0.12
    else coyote.current -= dt
    if (input.jump && coyote.current > 0 && !busy) {
      vy.current = JUMP
      coyote.current = 0
      sfx.jump()
    }
    input.jump = false
    vy.current = grounded && vy.current < 0 ? -2 : vy.current - GRAVITY * dt

    const desired = { x: tmp.dir.x * speed * dt, y: vy.current * dt, z: tmp.dir.z * speed * dt }
    c.computeColliderMovement(col, desired)
    const mv = c.computedMovement()
    const p = rb.translation()
    const next = { x: p.x + mv.x, y: p.y + mv.y, z: p.z + mv.z }
    rb.setNextKinematicTranslation(next)
    if (mv.y > desired.y + 1e-4 && vy.current > 0 && Math.abs(mv.y) < 1e-4) vy.current = 0 // bonk head

    heroState.pos.set(next.x, next.y, next.z)
    heroState.grounded = c.computedGrounded()
    const actual = Math.hypot(mv.x, mv.z) / dt
    heroState.speed = THREE.MathUtils.lerp(heroState.speed, actual, 0.3)

    if (len > 0.05 && !busy) {
      const targetYaw = Math.atan2(tmp.dir.x, tmp.dir.z)
      let d = targetYaw - heroState.yaw
      d = Math.atan2(Math.sin(d), Math.cos(d))
      heroState.yaw += d * (1 - Math.exp(-dt * 14))
    }
    if (visual.current) visual.current.rotation.y = heroState.yaw

    // footsteps + landing
    phase.current += dt * heroState.speed * 1.55
    if (heroState.grounded && heroState.speed > 1 && phase.current - lastStep.current > Math.PI) {
      lastStep.current = phase.current
      sfx.step()
    }
    if (heroState.grounded && !wasGrounded.current && vy.current < -6) sfx.land()
    wasGrounded.current = heroState.grounded

    // remember buffered safe ground (away from the immediate cliff edge) and auto-respawn if fallen
    if (heroState.grounded && next.y > -6) {
      const d2 = (next.x - safe.current.x) ** 2 + (next.z - safe.current.z) ** 2
      if (d2 > 2.25) {
        safePrev.current.copy(safe.current)
        safe.current.set(next.x, next.y + 0.6, next.z)
      }
    }
    if (next.y < -22) {
      const target = safePrev.current.clone()
      safe.current.copy(target)
      place(target)
    }
  })

  return (
    <>
      <RigidBody ref={body} type="kinematicPosition" colliders={false} position={SPAWN} enabledRotations={[false, false, false]}>
        <CapsuleCollider ref={collider} args={[0.55, 0.38]} position={[0, 0.93, 0]} />
        <group ref={visual}>
          <HeroModel phase={phase} />
        </group>
      </RigidBody>
      <Companion />
    </>
  )
}

/** Third-person orbit camera + "above the clouds" overview mode (orbit/pan/wide zoom) + station focus. */
export function CameraRig() {
  const { camera, gl } = useThree()
  const mode = useGame((s) => s.cameraMode)
  const active = useGame((s) => s.activeStation)
  const teleport = useGame((s) => s.teleport)
  const snapNext = useRef(false)
  const look = useMemo(() => new THREE.Vector3(), [])
  const want = useMemo(() => new THREE.Vector3(), [])
  const lookWant = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    if (teleport) snapNext.current = true
  }, [teleport])

  // Frame the whole 4-island archipelago when entering Sky mode
  useEffect(() => {
    if (mode === 'sky') {
      input.skyTargetX = 0
      input.skyTargetZ = -2
      input.skyDist = 175
      input.skyPitch = 0.72
    }
  }, [mode])

  useEffect(() => {
    const el = gl.domElement
    const ptrs = new Map<number, { x: number; y: number; button: number }>()
    let prevPinchDist = 0
    let prevMidX = 0
    let prevMidY = 0

    const panSky = (dx: number, dy: number) => {
      const scale = input.skyDist * 0.0022
      const sy = Math.sin(input.skyYaw)
      const cy = Math.cos(input.skyYaw)
      // screen right = (cy, -sy), screen up/forward = (-sy, -cy)
      input.skyTargetX = THREE.MathUtils.clamp(input.skyTargetX - (dx * cy + dy * sy) * scale, -110, 110)
      input.skyTargetZ = THREE.MathUtils.clamp(input.skyTargetZ - (-dx * sy + dy * cy) * scale, -110, 110)
    }

    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement) !== el) return
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button })
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()]
        prevPinchDist = Math.hypot(b.x - a.x, b.y - a.y)
        prevMidX = (a.x + b.x) / 2
        prevMidY = (a.y + b.y) / 2
      }
    }

    const move = (e: PointerEvent) => {
      const cur = ptrs.get(e.pointerId)
      if (!cur) return
      const dx = e.clientX - cur.x
      const dy = e.clientY - cur.y
      cur.x = e.clientX
      cur.y = e.clientY

      const isSky = useGame.getState().cameraMode === 'sky'

      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()]
        const dist = Math.hypot(b.x - a.x, b.y - a.y)
        const midX = (a.x + b.x) / 2
        const midY = (a.y + b.y) / 2
        if (prevPinchDist > 0) {
          const delta = prevPinchDist - dist
          if (isSky) {
            input.skyDist = THREE.MathUtils.clamp(input.skyDist + delta * 0.65, 45, 280)
            panSky(midX - prevMidX, midY - prevMidY)
          } else {
            input.camDist = THREE.MathUtils.clamp(input.camDist + delta * 0.055, 4.5, 30)
          }
        }
        prevPinchDist = dist
        prevMidX = midX
        prevMidY = midY
        return
      }

      if (ptrs.size === 1) {
        if (isSky) {
          // right-click or shift+drag pans in sky overview; left/touch drag orbits freely
          if (cur.button === 2 || e.shiftKey) {
            panSky(dx, dy)
          } else {
            const k = e.pointerType === 'touch' ? 0.0055 : 0.0045
            input.skyYaw -= dx * k
            input.skyPitch = THREE.MathUtils.clamp(input.skyPitch + dy * k, 0.22, 1.45)
          }
        } else {
          const k = e.pointerType === 'touch' ? 0.006 : 0.005
          input.camYaw -= dx * k
          input.camPitch = THREE.MathUtils.clamp(input.camPitch + dy * k, 0.05, 1.25)
        }
      }
    }

    const up = (e: PointerEvent) => {
      ptrs.delete(e.pointerId)
      if (ptrs.size < 2) prevPinchDist = 0
    }

    const wheel = (e: WheelEvent) => {
      const isSky = useGame.getState().cameraMode === 'sky'
      if (isSky) {
        input.skyDist = THREE.MathUtils.clamp(input.skyDist + e.deltaY * 0.14, 45, 280)
      } else {
        input.camDist = THREE.MathUtils.clamp(input.camDist + e.deltaY * 0.012, 4.5, 30)
      }
      e.preventDefault()
    }

    const ctxMenu = (e: MouseEvent) => {
      if (useGame.getState().cameraMode === 'sky') e.preventDefault()
    }

    el.addEventListener('pointerdown', down)
    el.addEventListener('contextmenu', ctxMenu)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('contextmenu', ctxMenu)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', wheel)
    }
  }, [gl])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    const h = heroState.pos
    if (active !== null) {
      // cinematic focus on the station landmark
      const p = placementOf(active)
      const fx = Math.sin(p.yaw)
      const fz = Math.cos(p.yaw)
      want.set(p.pos[0] + fx * 7.5 + fz * 2.5, p.pos[1] + 3.6, p.pos[2] + fz * 7.5 - fx * 2.5)
      lookWant.set(p.pos[0], p.pos[1] + 1.8, p.pos[2])
    } else if (mode === 'sky') {
      const cp = Math.cos(input.skyPitch)
      want.set(
        input.skyTargetX + Math.sin(input.skyYaw) * cp * input.skyDist,
        4 + Math.sin(input.skyPitch) * input.skyDist,
        input.skyTargetZ + Math.cos(input.skyYaw) * cp * input.skyDist,
      )
      lookWant.set(input.skyTargetX, 2, input.skyTargetZ)
    } else {
      const cp = Math.cos(input.camPitch)
      want.set(
        h.x + Math.sin(input.camYaw) * cp * input.camDist,
        h.y + 1.6 + Math.sin(input.camPitch) * input.camDist,
        h.z + Math.cos(input.camYaw) * cp * input.camDist,
      )
      lookWant.set(h.x, h.y + 1.6, h.z)
    }
    if (snapNext.current) {
      camera.position.copy(want)
      look.copy(lookWant)
      snapNext.current = false
    } else {
      const k = 1 - Math.exp(-dt * (active !== null ? 3 : mode === 'sky' ? 5 : 9))
      camera.position.lerp(want, k)
      look.lerp(lookWant, k)
    }
    camera.lookAt(look)
  })
  return null
}
