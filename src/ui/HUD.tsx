import { useEffect, useMemo, useRef, useState } from 'react'
import { STATIONS, CITY_META, STAR_REWARD, type CityId } from '../data/stations'
import {
  BUILD_TIERS, HQ, HQ_BRIDGES, PLACEMENTS, SELL_CENTER, SELL_RINGS, SPREAD_CENTER, SPREAD_HUB_R,
  SPREAD_SAT_R, SPREAD_SATS, TRAVEL_CAM_YAW, TRAVEL_POINTS, placementOf, type V3,
} from '../data/layout'
import { heroState, input, nextStationId, useGame } from '../store'
import { sfx } from '../audio'

const cityOf = (id: number) => STATIONS[id - 1].city

// ------------------------------------------------------------------
// Top bar
// ------------------------------------------------------------------
function TopBar() {
  const visited = useGame((s) => s.visited)
  const stars = useGame((s) => s.stars)
  const mode = useGame((s) => s.cameraMode)
  const muted = useGame((s) => s.muted)
  const setMode = useGame((s) => s.setCameraMode)
  const toggleMute = useGame((s) => s.toggleMute)
  const setMap = useGame((s) => s.setMapOpen)
  const travel = useGame((s) => s.travelTo)
  const pct = (visited.length / STATIONS.length) * 100
  const pills: [keyof typeof TRAVEL_POINTS, string, string][] = [
    ['hq', 'مقر القيادة', '#7A5A38'],
    ['build', 'ابني', CITY_META.build.color],
    ['spread', 'انتشر', CITY_META.spread.color],
    ['sell', 'بيع', CITY_META.sell.color],
  ]
  return (
    <header className="topbar glass">
      <div className="brand">
        <div className="brand-mark" aria-hidden>
          <span>THE</span>
          <b>BRAND</b>
          <b>
            BRAIN<i>.</i>
          </b>
        </div>
        <div className="brand-text">
          <h1>عالم براند برين</h1>
          <small>فوق السحاب</small>
        </div>
      </div>
      <nav className="pills" aria-label="انتقال سريع">
        {pills.map(([k, label, col]) => (
          <button
            key={k}
            id={`travel-${k}`}
            className="pill"
            style={{ ['--c' as string]: col }}
            onClick={() => {
              sfx.shimmer()
              travel(TRAVEL_POINTS[k], TRAVEL_CAM_YAW[k])
            }}
          >
            <span className="dot" />
            {label}
          </button>
        ))}
      </nav>
      <div className="progress" title="تقدّمك">
        <div className="progress-row">
          <span>
            <b>{visited.length}</b> / 21 محطة
          </span>
          <span className="stars">⭐ {stars}</span>
        </div>
        <div className="bar">
          <div style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="tools">
        <div className="seg" role="group" aria-label="وضع الكاميرا">
          <button id="cam-hero" className={mode === 'hero' ? 'on' : ''} onClick={() => setMode('hero')}>
            البطل
          </button>
          <button id="cam-sky" className={mode === 'sky' ? 'on' : ''} onClick={() => setMode('sky')}>
            من فوق السحاب
          </button>
        </div>
        <button id="open-map" className="icon-btn" onClick={() => setMap(true)} title="خريطة المحطات (M)">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" />
            <path d="M9 4v14M15 6v14" />
          </svg>
        </button>
        <button id="toggle-audio" className="icon-btn" onClick={toggleMute} title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}>
          {muted ? (
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5 6 9H3v6h3l5 4V5Z" />
              <path d="m22 9-6 6M16 9l6 6" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5 6 9H3v6h3l5 4V5Z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
            </svg>
          )}
        </button>
      </div>
    </header>
  )
}

// ------------------------------------------------------------------
// Guidance compass to next unvisited station
// ------------------------------------------------------------------
function Guide() {
  const visited = useGame((s) => s.visited)
  const next = nextStationId(visited)
  const arrow = useRef<HTMLDivElement>(null)
  const dist = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (next === null) return
    const p = placementOf(next).pos
    let raf = 0
    const tick = () => {
      const dx = p[0] - heroState.pos.x
      const dz = p[2] - heroState.pos.z
      const ang = Math.atan2(dx, dz) // world yaw of target
      const camFwd = Math.atan2(-Math.sin(input.camYaw), -Math.cos(input.camYaw))
      const rel = ang - camFwd
      if (arrow.current) arrow.current.style.transform = `rotate(${-rel}rad)`
      if (dist.current) dist.current.textContent = `${Math.round(Math.hypot(dx, dz))} م`
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [next])
  if (next === null) return null
  const st = STATIONS[next - 1]
  return (
    <div className="guide glass" style={{ ['--c' as string]: CITY_META[st.city].color }}>
      <div className="guide-arrow" ref={arrow}>
        <svg viewBox="0 0 24 24" width="22" height="22">
          <path d="M12 2 19 20 12 16 5 20Z" fill="currentColor" />
        </svg>
      </div>
      <div className="guide-text">
        <small>المحطة الجاية</small>
        <b>{st.title}</b>
      </div>
      <span className="guide-dist" ref={dist} />
    </div>
  )
}

// ------------------------------------------------------------------
// Proximity prompt
// ------------------------------------------------------------------
function Prompt() {
  const near = useGame((s) => s.nearStation)
  const active = useGame((s) => s.activeStation)
  const visited = useGame((s) => (near !== null ? s.visited.includes(near) : false))
  const open = useGame((s) => s.openStation)
  if (near === null || active !== null) return null
  const st = STATIONS[near - 1]
  return (
    <button
      id="enter-station"
      className="prompt glass"
      style={{ ['--c' as string]: CITY_META[st.city].color }}
      onClick={() => {
        sfx.open()
        open(near)
      }}
    >
      <kbd>E</kbd>
      <span>
        ادخل: <b>{st.title}</b>
      </span>
      {visited && <em>✓ مختومة</em>}
    </button>
  )
}

// ------------------------------------------------------------------
// Station modal with quiz
// ------------------------------------------------------------------
function shuffle<T>(a: T[], seed: number) {
  const r = [...a]
  let s = seed * 9301 + 49297
  for (let i = r.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280
    const j = Math.floor((s / 233280) * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

function StationModal() {
  const id = useGame((s) => s.activeStation)
  const visitedList = useGame((s) => s.visited)
  const close = useGame((s) => s.closeStation)
  const complete = useGame((s) => s.completeStation)
  const travel = useGame((s) => s.travelTo)
  const [picked, setPicked] = useState<number | null>(null)
  const [wrong, setWrong] = useState<number[]>([])
  const nonce = useMemo(() => Math.floor(Math.random() * 1000), [id])
  useEffect(() => {
    setPicked(null)
    setWrong([])
  }, [id])
  const firstBtn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (id !== null) setTimeout(() => firstBtn.current?.focus(), 50)
  }, [id])
  if (id === null) return null
  const st = STATIONS[id - 1]
  const meta = CITY_META[st.city]
  const already = visitedList.includes(id)
  const opts = shuffle(st.options.map((t, i) => ({ t, correct: i === 0 })), id + nonce)
  const solved = already || (picked !== null && opts[picked]?.correct)
  const nextId = nextStationId(visitedList.includes(id) ? visitedList : [...visitedList, ...(solved ? [id] : [])])

  const choose = (i: number) => {
    if (solved) return
    if (opts[i].correct) {
      setPicked(i)
      sfx.stamp()
      complete(id)
    } else {
      sfx.wrong()
      setWrong((w) => [...w, i])
    }
  }

  return (
    <div className="modal-wrap" role="dialog" aria-modal="true" aria-labelledby="station-title">
      <div className="modal glass" style={{ ['--c' as string]: meta.color }}>
        <div className="modal-head">
          <span className="chip">
            {meta.name} · مسار {meta.track}
          </span>
          <button id="close-station" className="icon-btn" onClick={close} aria-label="إغلاق">
            ✕
          </button>
        </div>
        <h2 id="station-title">{st.title}</h2>
        <p className="landmark">🏛 {st.landmark}</p>
        <div className="concept">
          <small>الفكرة الأساسية</small>
          <p>{st.concept}</p>
        </div>
        <div className="quiz">
          <small>تحدّي الختم الذهبي</small>
          <h3>{st.question}</h3>
          <div className="opts">
            {opts.map((o, i) => {
              const isWrong = wrong.includes(i)
              const isRight = solved && o.correct
              return (
                <button
                  key={i}
                  id={`opt-${i}`}
                  ref={i === 0 ? firstBtn : undefined}
                  className={`opt ${isWrong ? 'wrong' : ''} ${isRight ? 'right' : ''}`}
                  disabled={isWrong || (solved && !o.correct)}
                  onClick={() => choose(i)}
                >
                  <span className="opt-key">{['أ', 'ب', 'ج'][i]}</span>
                  {o.t}
                </button>
              )
            })}
          </div>
          {wrong.length > 0 && !solved && <p className="hint">قرّب… فكّر تاني في الفكرة الأساسية فوق وجرّب اختيار تاني.</p>}
        </div>
        {solved && (
          <div className="stamp-row">
            <div className="stamp" aria-hidden>
              <span>★</span>
            </div>
            <div>
              <b>{already && picked === null ? 'المحطة دي مختومة بالفعل' : `أحسنت! كسبت الختم الذهبي +${STAR_REWARD} ⭐`}</b>
              <small>{nextId ? `المحطة الجاية: ${STATIONS[nextId - 1].title}` : 'خلّصت كل المحطات!'}</small>
            </div>
          </div>
        )}
        <div className="modal-actions">
          {nextId && (
            <button
              id="go-next"
              className="btn primary"
              onClick={() => {
                sfx.shimmer()
                const p = placementOf(nextId)
                const back: V3 = [p.pos[0] + Math.sin(p.yaw) * 4.2, p.pos[1] + 1, p.pos[2] + Math.cos(p.yaw) * 4.2]
                travel(back)
                input.camYaw = p.yaw
              }}
            >
              انقلني للمحطة الجاية ←
            </button>
          )}
          <button className="btn ghost" onClick={close}>
            كمّل استكشاف
          </button>
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------
// Interactive sky map
// ------------------------------------------------------------------
const MAP = { minX: -92, maxX: 92, minZ: -72, maxZ: 98 }
const mx = (x: number) => x - MAP.minX
const mz = (z: number) => z - MAP.minZ

function SkyMap() {
  const open = useGame((s) => s.mapOpen)
  const setOpen = useGame((s) => s.setMapOpen)
  const visited = useGame((s) => s.visited)
  const travel = useGame((s) => s.travelTo)
  const [hover, setHover] = useState<number | null>(null)
  const heroDot = useRef<SVGCircleElement>(null)
  useEffect(() => {
    if (!open) return
    let raf = 0
    const tick = () => {
      heroDot.current?.setAttribute('cx', String(mx(heroState.pos.x)))
      heroDot.current?.setAttribute('cy', String(mz(heroState.pos.z)))
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [open])
  if (!open) return null
  const next = nextStationId(visited)
  const W = MAP.maxX - MAP.minX
  const H = MAP.maxZ - MAP.minZ
  const go = (id: number) => {
    const p = placementOf(id)
    sfx.shimmer()
    travel([p.pos[0] + Math.sin(p.yaw) * 4.2, p.pos[1] + 1, p.pos[2] + Math.cos(p.yaw) * 4.2])
    input.camYaw = p.yaw
  }
  const hs = hover ? STATIONS[hover - 1] : null
  return (
    <div className="modal-wrap" onClick={() => setOpen(false)}>
      <div className="map glass" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>خريطة العالم — 21 محطة</h2>
          <button id="close-map" className="icon-btn" onClick={() => setOpen(false)} aria-label="إغلاق">
            ✕
          </button>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="map-svg">
          <defs>
            <radialGradient id="cloud" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#FBF3E7" />
              <stop offset="100%" stopColor="#E9D7C0" />
            </radialGradient>
          </defs>
          <rect width={W} height={H} rx="6" fill="url(#cloud)" />
          {HQ_BRIDGES.map((b) => (
            <line key={b.city} x1={mx(b.from[0])} y1={mz(b.from[2])} x2={mx(b.to[0])} y2={mz(b.to[2])} stroke="#C9B18D" strokeWidth="4" strokeLinecap="round" />
          ))}
          {SPREAD_SATS.map((s, i) => (
            <line key={i} x1={mx(SPREAD_CENTER[0])} y1={mz(SPREAD_CENTER[2])} x2={mx(s[0])} y2={mz(s[2])} stroke="#C9B18D" strokeWidth="3" />
          ))}
          <circle cx={mx(0)} cy={mz(0)} r={HQ.radius} fill="#E6D3B3" stroke="#7A5A38" strokeWidth="1" />
          {BUILD_TIERS.map((t, i) => (
            <circle key={i} cx={mx(t.center[0])} cy={mz(t.center[2])} r={t.r} fill={i % 2 ? '#d9c6a5' : '#E6D3B3'} stroke="#364532" strokeWidth={i === 0 ? 1.2 : 0.4} />
          ))}
          <circle cx={mx(SPREAD_CENTER[0])} cy={mz(SPREAD_CENTER[2])} r={SPREAD_HUB_R} fill="#E6D3B3" stroke="#D5A95E" strokeWidth="1.2" />
          {SPREAD_SATS.map((s, i) => (
            <circle key={i} cx={mx(s[0])} cy={mz(s[2])} r={SPREAD_SAT_R} fill="#E6D3B3" stroke="#D5A95E" strokeWidth="0.8" />
          ))}
          {SELL_RINGS.map((r, i) => (
            <circle key={i} cx={mx(SELL_CENTER[0])} cy={mz(SELL_CENTER[2])} r={r.outer} fill={i % 2 ? '#d9c6a5' : '#E6D3B3'} stroke="#9C6139" strokeWidth={i === 0 ? 1.2 : 0.4} />
          ))}
          <circle cx={mx(SELL_CENTER[0])} cy={mz(SELL_CENTER[2])} r={8} fill="#C98A5E" />
          {(
            [
              ['مقر القيادة', 0, 0, '#7A5A38'],
              ['مدينة الأساس', -58, -70, '#364532'],
              ['مدينة البث', 58, -70, '#9a7330'],
              ['مدينة الحصاد', 0, 97, '#9C6139'],
            ] as [string, number, number, string][]
          ).map(([t, x, z, c]) => (
            <text key={t} x={mx(x)} y={mz(z) + (t === 'مقر القيادة' ? 1 : 0)} textAnchor="middle" fontSize="6" fontWeight="800" fill={c} fontFamily="Cairo" dominantBaseline="middle">
              {t}
            </text>
          ))}
          {PLACEMENTS.map((p) => {
            const done = visited.includes(p.id)
            const col = CITY_META[cityOf(p.id) as CityId].color
            return (
              <g
                key={p.id}
                className="map-station"
                transform={`translate(${mx(p.pos[0])} ${mz(p.pos[2])})`}
                onMouseEnter={() => setHover(p.id)}
                onMouseLeave={() => setHover(null)}
                onClick={() => go(p.id)}
                role="button"
                aria-label={STATIONS[p.id - 1].title}
              >
                {p.id === next && <circle r="6.5" fill="none" stroke="#D5A95E" strokeWidth="1.2" className="pulse" />}
                <circle r="4.3" fill={done ? '#D5A95E' : '#F7F6EE'} stroke={col} strokeWidth="1.3" />
                <text textAnchor="middle" dominantBaseline="central" fontSize="4.2" fontWeight="800" fill={done ? '#fff' : col} fontFamily="Cairo">
                  {done ? '★' : p.id}
                </text>
              </g>
            )
          })}
          <circle ref={heroDot} r="2.6" fill="#C8643E" stroke="#fff" strokeWidth="1" />
        </svg>
        <p className="map-foot">{hs ? `${hs.title} — ${hs.landmark}` : 'دوس على أي محطة عشان تتنقل لها فوراً'}</p>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------
// Intro & victory
// ------------------------------------------------------------------
function Intro() {
  const started = useGame((s) => s.started)
  const start = useGame((s) => s.start)
  const visited = useGame((s) => s.visited)
  const reset = useGame((s) => s.reset)
  if (started) return null
  return (
    <div className="modal-wrap intro-wrap">
      <div className="intro glass">
        <div className="brand-mark big" aria-hidden>
          <span>THE</span>
          <b>BRAND</b>
          <b>
            BRAIN<i>.</i>
          </b>
        </div>
        <h2>عالم براند برين فوق السحاب</h2>
        <p>
          ابدأ من <b>مقر القيادة</b> واعبر الكباري لـ3 مدن طايرة: <b style={{ color: '#364532' }}>ابني</b>، <b style={{ color: '#9a7330' }}>انتشر</b>،{' '}
          <b style={{ color: '#9C6139' }}>بيع</b>. في كل محطة فكرة أساسية وتحدّي — جاوب صح واكسب الختم الذهبي.
        </p>
        <ul className="keys">
          <li>
            <kbd>W A S D</kbd> حركة
          </li>
          <li>
            <kbd>Shift</kbd> جري
          </li>
          <li>
            <kbd>Space</kbd> نط
          </li>
          <li>
            <kbd>E</kbd> ادخل المحطة
          </li>
          <li>
            <kbd>اسحب</kbd> لف الكاميرا
          </li>
          <li>
            <kbd>M</kbd> الخريطة
          </li>
        </ul>
        <div className="modal-actions">
          <button
            id="start-game"
            className="btn primary"
            onClick={() => {
              sfx.unlock()
              sfx.shimmer()
              start()
            }}
          >
            {visited.length ? `كمّل رحلتك (${visited.length}/21)` : 'ابدأ الرحلة'}
          </button>
          {visited.length > 0 && (
            <button id="reset-progress" className="btn ghost" onClick={reset}>
              ابدأ من جديد
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Victory() {
  const visited = useGame((s) => s.visited)
  const seen = useGame((s) => s.victorySeen)
  const dismiss = useGame((s) => s.dismissVictory)
  const stars = useGame((s) => s.stars)
  const reset = useGame((s) => s.reset)
  const done = visited.length >= STATIONS.length
  useEffect(() => {
    if (done && !seen) sfx.victory()
  }, [done, seen])
  if (!done || seen) return null
  return (
    <div className="modal-wrap">
      <div className="confetti" aria-hidden>
        {Array.from({ length: 40 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 10) * 0.18}s`, background: ['#D5A95E', '#364532', '#9C6139', '#F7F6EE'][i % 4] }} />
        ))}
      </div>
      <div className="intro glass">
        <div className="stamp big" aria-hidden>
          <span>★</span>
        </div>
        <h2>مبروك! ختمت الـ21 محطة</h2>
        <p>
          بنيت الأساس، وانتشرت، وبعت. جمعت <b>⭐ {stars}</b> نقطة — دلوقتي عندك خريطة Brand Brain كاملة.
        </p>
        <div className="modal-actions">
          <button className="btn primary" onClick={dismiss}>
            كمّل استكشاف العالم
          </button>
          <button className="btn ghost" onClick={reset}>
            ابدأ من جديد
          </button>
        </div>
      </div>
    </div>
  )
}

export function HUD() {
  const started = useGame((s) => s.started)
  return (
    <div className="hud">
      {started && <TopBar />}
      {started && <Guide />}
      {started && <Prompt />}
      <StationModal />
      <SkyMap />
      <Intro />
      <Victory />
    </div>
  )
}
