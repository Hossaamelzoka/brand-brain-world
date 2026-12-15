import { useEffect, useRef } from 'react'
import { input, useGame } from '../store'
import { sfx } from '../audio'

/** Keyboard bindings: WASD/arrows, Shift sprint, Space jump, E/Enter enter station, M map, C camera. */
export function useKeyboard() {
  useEffect(() => {
    const keys = new Set<string>()
    const sync = () => {
      const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
      const r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
      input.forward = f
      input.right = r
      input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight')
    }
    const down = (e: KeyboardEvent) => {
      const g = useGame.getState()
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (g.activeStation !== null || g.mapOpen) {
        if (e.code === 'Escape') {
          g.closeStation()
          g.setMapOpen(false)
        }
        return
      }
      if (!g.started) return
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
      keys.add(e.code)
      sync()
      if (e.code === 'Space' && !e.repeat) input.jump = true
      if ((e.code === 'KeyE' || e.code === 'Enter') && g.nearStation !== null) {
        sfx.open()
        g.openStation(g.nearStation)
        keys.clear()
        sync()
      }
      if (e.code === 'KeyM') g.setMapOpen(true)
      if (e.code === 'KeyC') g.setCameraMode(g.cameraMode === 'hero' ? 'sky' : 'hero')
    }
    const up = (e: KeyboardEvent) => {
      keys.delete(e.code)
      sync()
    }
    const blur = () => {
      keys.clear()
      sync()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [])
}

/** Virtual joystick for touch devices (bottom-left), plus jump / enter buttons. */
export function TouchControls() {
  const base = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const near = useGame((s) => s.nearStation)
  const openStation = useGame((s) => s.openStation)

  useEffect(() => {
    const el = base.current
    if (!el) return
    let id = -1
    let cx = 0
    let cy = 0
    const R = 48
    const setKnob = (x: number, y: number) => {
      if (knob.current) knob.current.style.transform = `translate(${x}px, ${y}px)`
    }
    const start = (e: PointerEvent) => {
      e.stopPropagation()
      id = e.pointerId
      const r = el.getBoundingClientRect()
      cx = r.left + r.width / 2
      cy = r.top + r.height / 2
      el.setPointerCapture(id)
      move(e)
    }
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      let dx = e.clientX - cx
      let dy = e.clientY - cy
      const l = Math.hypot(dx, dy)
      if (l > R) {
        dx = (dx / l) * R
        dy = (dy / l) * R
      }
      setKnob(dx, dy)
      input.right = dx / R
      input.forward = -dy / R
      input.sprint = l > R * 1.2
    }
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      id = -1
      setKnob(0, 0)
      input.right = 0
      input.forward = 0
      input.sprint = false
    }
    el.addEventListener('pointerdown', start)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', end)
    el.addEventListener('pointercancel', end)
    return () => {
      el.removeEventListener('pointerdown', start)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', end)
      el.removeEventListener('pointercancel', end)
    }
  }, [])

  return (
    <div className="touch-layer" aria-hidden>
      <div className="joy" ref={base}>
        <div className="joy-knob" ref={knob} />
      </div>
      <div className="touch-buttons">
        <button
          id="touch-jump"
          className="tbtn"
          onPointerDown={(e) => {
            e.stopPropagation()
            input.jump = true
          }}
        >
          ⤒
        </button>
        <button
          id="touch-enter"
          className={`tbtn tbtn-enter ${near !== null ? 'on' : ''}`}
          disabled={near === null}
          onPointerDown={(e) => {
            e.stopPropagation()
            if (near !== null) {
              sfx.open()
              openStation(near)
            }
          }}
        >
          ادخل
        </button>
      </div>
    </div>
  )
}
