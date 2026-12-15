import { create } from 'zustand'
import { Vector3 } from 'three'
import { STAR_REWARD, STATIONS } from './data/stations'
import type { V3 } from './data/layout'

const KEY = 'brand-brain-sky-world:v1'

interface Saved {
  visited: number[]
  stars: number
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw) as Saved
      if (Array.isArray(s.visited)) return { visited: s.visited, stars: s.stars ?? 0 }
    }
  } catch {
    /* ignore */
  }
  return { visited: [], stars: 0 }
}

function save(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* ignore */
  }
}

export type CameraMode = 'hero' | 'sky'

interface GameState {
  visited: number[]
  stars: number
  nearStation: number | null
  activeStation: number | null
  cameraMode: CameraMode
  muted: boolean
  mapOpen: boolean
  started: boolean
  victorySeen: boolean
  teleport: { pos: V3; camYaw?: number; nonce: number } | null
  setNear: (id: number | null) => void
  openStation: (id: number) => void
  closeStation: () => void
  completeStation: (id: number) => void
  setCameraMode: (m: CameraMode) => void
  toggleMute: () => void
  setMapOpen: (v: boolean) => void
  start: () => void
  travelTo: (pos: V3, camYaw?: number) => void
  dismissVictory: () => void
  reset: () => void
}

const initial = load()

export const useGame = create<GameState>((set, get) => ({
  visited: initial.visited,
  stars: initial.stars,
  nearStation: null,
  activeStation: null,
  cameraMode: 'hero',
  muted: false,
  mapOpen: false,
  started: false,
  victorySeen: initial.visited.length >= STATIONS.length,
  teleport: null,
  setNear: (id) => get().nearStation !== id && set({ nearStation: id }),
  openStation: (id) => set({ activeStation: id, mapOpen: false }),
  closeStation: () => set({ activeStation: null }),
  completeStation: (id) => {
    const { visited, stars } = get()
    if (visited.includes(id)) return
    const next = { visited: [...visited, id], stars: stars + STAR_REWARD }
    save(next)
    set(next)
  },
  setCameraMode: (m) => set({ cameraMode: m }),
  toggleMute: () => set({ muted: !get().muted }),
  setMapOpen: (v) => set({ mapOpen: v }),
  start: () => set({ started: true }),
  travelTo: (pos, camYaw) => set({ teleport: { pos, camYaw, nonce: Math.random() }, mapOpen: false, activeStation: null }),
  dismissVictory: () => set({ victorySeen: true }),
  reset: () => {
    save({ visited: [], stars: 0 })
    set({ visited: [], stars: 0, victorySeen: false, activeStation: null })
  },
}))

/** Next unvisited station in curriculum order. */
export const nextStationId = (visited: number[]) => STATIONS.find((s) => !visited.includes(s.id))?.id ?? null

/** Mutable, non-reactive hero state (read every frame by camera / beacons / map). */
export const heroState = {
  pos: new Vector3(0, 1, 6),
  yaw: 0,
  speed: 0,
  grounded: true,
}

/** Shared input state written by keyboard + touch controls. */
export const input = {
  forward: 0,
  right: 0,
  sprint: false,
  jump: false,
  camYaw: 0, // camera azimuth around hero (0 = camera south of hero, looking north at the arch)
  camPitch: 0.42,
  camDist: 11,
  skyYaw: 0.35,
  skyPitch: 0.72,
  skyDist: 175,
  skyTargetX: 0,
  skyTargetZ: -2,
}
