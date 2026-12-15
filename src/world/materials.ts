import * as THREE from 'three'
import { PALETTE } from '../data/layout'

/** Deterministic PRNG so procedural textures are stable between reloads. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvas(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  draw(g, size)
  return c
}

function tex(c: HTMLCanvasElement, repeat: number, srgb = true) {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat, repeat)
  t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

function speckle(g: CanvasRenderingContext2D, s: number, r: () => number, n: number, alpha: number, light: boolean) {
  for (let i = 0; i < n; i++) {
    const v = light ? 255 : 0
    g.fillStyle = `rgba(${v},${v},${v},${r() * alpha})`
    const w = 1 + r() * 3
    g.fillRect(r() * s, r() * s, w, w)
  }
}

/** Cut-stone masonry: running-bond blocks with mortar, color variation and bump. */
function masonry(base: string, seed: number, rows = 8) {
  const r = rng(seed)
  const S = 512
  const col = canvas(S, (g, s) => {
    g.fillStyle = '#b9a588'
    g.fillRect(0, 0, s, s)
    const h = s / rows
    for (let y = 0; y < rows; y++) {
      let x = y % 2 ? -h * 0.8 : 0
      while (x < s) {
        const w = h * (1.3 + r() * 1.1)
        const c = new THREE.Color(base)
        c.offsetHSL((r() - 0.5) * 0.02, (r() - 0.5) * 0.08, (r() - 0.5) * 0.09)
        g.fillStyle = `#${c.getHexString()}`
        g.beginPath()
        g.roundRect(x + 3, y * h + 3, w - 6, h - 6, 6)
        g.fill()
        x += w
      }
    }
    speckle(g, s, r, 9000, 0.12, false)
    speckle(g, s, r, 5000, 0.12, true)
  })
  const bump = canvas(S, (g, s) => {
    g.fillStyle = '#000'
    g.fillRect(0, 0, s, s)
    const h = s / rows
    const rr = rng(seed)
    for (let y = 0; y < rows; y++) {
      let x = y % 2 ? -h * 0.8 : 0
      while (x < s) {
        const w = h * (1.3 + rr() * 1.1)
        rr(); rr(); rr()
        const grd = g.createLinearGradient(0, y * h, 0, y * h + h)
        grd.addColorStop(0, '#d8d8d8')
        grd.addColorStop(1, '#9a9a9a')
        g.fillStyle = grd
        g.beginPath()
        g.roundRect(x + 3, y * h + 3, w - 6, h - 6, 6)
        g.fill()
        x += w
      }
    }
    speckle(g, s, rr, 12000, 0.35, false)
  })
  return { col, bump }
}

/** Plaster / terracotta render with soft mottling. */
function plaster(base: string, seed: number) {
  const r = rng(seed)
  return canvas(256, (g, s) => {
    g.fillStyle = base
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 160; i++) {
      const c = new THREE.Color(base)
      c.offsetHSL(0, 0, (r() - 0.5) * 0.08)
      const grd = g.createRadialGradient(r() * s, r() * s, 0, r() * s, r() * s, 10 + r() * 40)
      grd.addColorStop(0, `#${c.getHexString()}55`)
      grd.addColorStop(1, `#${c.getHexString()}00`)
      g.fillStyle = grd
      g.fillRect(0, 0, s, s)
    }
    speckle(g, s, r, 3000, 0.08, false)
  })
}

function woodGrain(base: string, seed: number) {
  const r = rng(seed)
  return canvas(256, (g, s) => {
    g.fillStyle = base
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 70; i++) {
      const y = r() * s
      g.strokeStyle = `rgba(40,22,8,${0.05 + r() * 0.15})`
      g.lineWidth = 1 + r() * 2.5
      g.beginPath()
      g.moveTo(0, y)
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 3)
      g.stroke()
    }
  })
}

function rockTex(seed: number) {
  const r = rng(seed)
  return canvas(256, (g, s) => {
    g.fillStyle = PALETTE.rock
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 400; i++) {
      const c = new THREE.Color(PALETTE.rock)
      c.offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.1, (r() - 0.5) * 0.22)
      g.fillStyle = `#${c.getHexString()}`
      g.beginPath()
      const x = r() * s
      const y = r() * s
      g.ellipse(x, y, 4 + r() * 22, 2 + r() * 8, r() * 0.4, 0, Math.PI * 2)
      g.fill()
    }
    speckle(g, s, r, 4000, 0.2, false)
  })
}

function tiles(seed: number) {
  const r = rng(seed)
  return canvas(512, (g, s) => {
    g.fillStyle = '#c7b293'
    g.fillRect(0, 0, s, s)
    const n = 10
    const w = s / n
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const c = new THREE.Color(PALETTE.stone)
        c.offsetHSL((r() - 0.5) * 0.02, (r() - 0.5) * 0.06, (r() - 0.5) * 0.08)
        g.fillStyle = `#${c.getHexString()}`
        g.beginPath()
        g.roundRect(x * w + 2.5, y * w + 2.5, w - 5, w - 5, 5)
        g.fill()
      }
    speckle(g, s, r, 8000, 0.1, false)
  })
}

function stripes(a: string, b: string) {
  return canvas(256, (g, s) => {
    const n = 8
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? b : a
      g.fillRect((i * s) / n, 0, s / n, s)
    }
  })
}

let cache: ReturnType<typeof makeMaterials> | null = null

function makeMaterials() {
  const stoneM = masonry(PALETTE.stone, 11)
  const darkM = masonry(PALETTE.stoneDark, 23, 6)
  const stoneMap = tex(stoneM.col, 1)
  const stoneBump = tex(stoneM.bump, 1, false)
  const tile = tex(tiles(5), 1)

  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)

  return {
    stone: std({ map: stoneMap, bumpMap: stoneBump, bumpScale: 2.2, roughness: 0.92, color: '#ffffff' }),
    stoneDark: std({ map: tex(darkM.col, 1), bumpMap: tex(darkM.bump, 1, false), bumpScale: 2.5, roughness: 0.95 }),
    tiles: std({ map: tile, roughness: 0.85 }),
    cream: std({ map: tex(plaster(PALETTE.cream, 3), 1), roughness: 0.9 }),
    terracotta: std({ map: tex(plaster('#B0663A', 7), 1), roughness: 0.88 }),
    terracottaDark: std({ map: tex(plaster('#8E4E2C', 8), 1), roughness: 0.9 }),
    green: std({ map: tex(plaster(PALETTE.green, 9), 1), roughness: 0.82 }),
    mustard: std({ map: tex(plaster(PALETTE.gold, 13), 1), roughness: 0.7 }),
    wood: std({ map: tex(woodGrain(PALETTE.wood, 4), 1), roughness: 0.75 }),
    woodDark: std({ map: tex(woodGrain('#5a3e22', 6), 1), roughness: 0.8 }),
    gold: std({ color: '#E2B35C', metalness: 1, roughness: 0.28 }),
    brass: std({ color: '#B98B45', metalness: 0.9, roughness: 0.4 }),
    rock: std({ map: tex(rockTex(17), 1), roughness: 1, flatShading: true }),
    grass: std({ color: '#6f8a3e', roughness: 1, flatShading: true }),
    foliage: std({ color: '#4f6d2f', roughness: 1, flatShading: true }),
    glass: std({ color: '#ffd9a0', emissive: '#ffb45e', emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.1 }),
    lampGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf7a').multiplyScalar(3.2), toneMapped: false }),
    white: std({ color: '#f4efe6', roughness: 0.6 }),
    dark: std({ color: '#2b2622', roughness: 0.5, metalness: 0.3 }),
    awning: std({ map: tex(stripes('#F2E7D5', '#C8643E'), 1), roughness: 0.85, side: THREE.DoubleSide }),
    water: std({ color: '#7fc3d0', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.85 }),
    clayPot: std({ map: tex(plaster('#A8562F', 21), 1), roughness: 0.85 }),
  }
}

export type Mats = ReturnType<typeof makeMaterials>

export function mats(): Mats {
  if (!cache) cache = makeMaterials()
  return cache
}

/** Planar UV world-scale helper: scale a geometry's UVs so textures tile at ~1 tile / `unit` meters. */
export function scaleUV(geo: THREE.BufferGeometry, su: number, sv = su) {
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv)
  uv.needsUpdate = true
  return geo
}
