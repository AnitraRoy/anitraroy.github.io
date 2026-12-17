import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useFrame, useLoader } from '@react-three/fiber'
import { Mesh, TextureLoader, SRGBColorSpace } from 'three'

const R = 0.89
const ANG = (38 * Math.PI) / 180   // how far up/down the right half the outer thumbnails sit
const SF = 0.3                     // thumbnail size relative to the big photo
const GAP = 0.04                   // space between the big photo's edge and the thumbnails
const PEEK = 0.12                  // how much of each tucked thumbnail pokes out past the big photo's edge
const noop = () => {}

function Disc({ tex, slot, fan, live, id }) {
  const g = useRef(), m = useRef(), rm = useRef()
  const s = useRef(slot), f = useRef(0)
  useFrame((_, dt) => {
    s.current += (slot - s.current) * (1 - Math.exp(-6 * dt))
    f.current += ((fan ? 1 : 0) - f.current) * (1 - Math.exp(-7 * dt))
    const v = s.current, k = f.current
    const t = Math.min(v, 1)
    const th = (2 - Math.max(v, 1)) * ANG
    const tucked = R * (1 - SF) + PEEK
    const out = R * (1 + SF) + GAP
    const d = (tucked + (out - tucked) * k) * t
    const x = d * Math.cos(th), y = d * Math.sin(th), sc = 1 - (1 - SF) * t

    g.current.position.set(x, y, -0.2 * t)
    g.current.scale.setScalar(sc)
    g.current.renderOrder = 10 - Math.round(v)
    m.current.opacity = 1
    rm.current.opacity = 0.35
    live.current[id] = { id, x, y, s: sc, v }       // used for click detection
  })
  return (
    <group ref={g}>
      <mesh>
        <circleGeometry args={[R, 64]} />
        <meshBasicMaterial ref={m} map={tex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh>
        <ringGeometry args={[R - 0.006, R, 64]} />
        <meshBasicMaterial ref={rm} color="#8a8f98" transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Stack({ urls, order, fan, live }) {
  const texs = useLoader(TextureLoader, urls)
  useMemo(() => texs.forEach(t => {
    t.colorSpace = SRGBColorSpace
    const a = t.image.width / t.image.height
    if (a > 1) { t.repeat.set(1 / a, 1); t.offset.set((1 - 1 / a) / 2, 0) }
    else { t.repeat.set(1, a); t.offset.set(0, (1 - a) / 2) }
  }), [texs])

  const g = useRef(), ptr = useRef([0, 0])
  useEffect(() => {
    document.querySelector('.hero-carousel')?.classList.add('is-3d')
    document.documentElement.classList.remove('hero3d-pending')
    const mv = e => { ptr.current = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1] }
    addEventListener('pointermove', mv)
    return () => removeEventListener('pointermove', mv)
  }, [])
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-4 * dt)
    g.current.rotation.y += (ptr.current[0] * 0.35 - g.current.rotation.y) * k
    g.current.rotation.x += (ptr.current[1] * 0.25 - g.current.rotation.x) * k
  })
  return (
    <group ref={g}>
      {texs.map((t, i) => (
          <Disc key={i} tex={t} slot={order.indexOf(i)} fan={fan} live={live} id={i} />
      ))}
    </group>
  )
}

function App({ urls, getRect }) {
  const [order, setOrder] = useState(urls.map((_, i) => i))
  const [fan, setFan] = useState(false)
  const [visible, setVisible] = useState(true)
  const fanRef = useRef(false), host = useRef()
  const live = useRef({})
  const next = () => setOrder(o => [...o.slice(1), o[0]])
  const pick = i => setOrder(o => {
    const k = o.indexOf(i)
    return k === 0 ? [...o.slice(1), o[0]] : [...o.slice(k), ...o.slice(0, k)]
  })
  const setFanBoth = v => { if (v !== fanRef.current) { fanRef.current = v; setFan(v) } }

  useEffect(() => {                         // fixed hover zone around the photo stack
    const mv = e => {
      const r = getRect(); if (!r) return
      const on = fanRef.current, pad = on ? 28 : r.width * 0.09   // slivers count as hoverable
      const right = r.right + (on ? r.width * 0.5 : 0) + pad
      const top = r.top - (on ? r.height * 0.4 : 0) - pad
      const bottom = r.bottom + (on ? r.height * 0.4 : 0) + pad
      setFanBoth(e.clientX >= r.left - pad && e.clientX <= right &&
                 e.clientY >= top && e.clientY <= bottom)
    }
    const leave = () => setFanBoth(false)
    addEventListener('pointermove', mv)
    document.documentElement.addEventListener('mouseleave', leave)
    return () => { removeEventListener('pointermove', mv); document.documentElement.removeEventListener('mouseleave', leave) }
  }, [])

  useEffect(() => {                         // click = whichever disc the cursor is inside
    const click = e => {
      if (e.target.closest('a, button, input')) return
      const r = getRect(); if (!r) return
      const u = (2 * R) / r.width            // pixels -> scene units
      const px = (e.clientX - (r.left + r.width / 2)) * u
      const py = -(e.clientY - (r.top + r.height / 2)) * u
      let best = null
      for (const d of Object.values(live.current))
        if (Math.hypot(px - d.x, py - d.y) <= R * d.s * 1.08 && (!best || d.v < best.v)) best = d
      if (best) pick(best.id)
    }
    addEventListener('click', click)
    return () => removeEventListener('click', click)
  }, [])

  useEffect(() => {                         // autoplay, paused while fanned
    if (fan) return
    const t = setInterval(next, 4500)
    return () => clearInterval(t)
  }, [fan])
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    io.observe(host.current)
    return () => io.disconnect()
  }, [])

  return (
    <div ref={host} role="button" tabIndex={0}
         aria-label="Photos of Anitra. Press to see the next one"
         onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), next())}
         style={{ width: '100%', height: '100%', pointerEvents: 'none' }}>
      <Canvas camera={{ position: [0, 0, 5], fov: 30 }} dpr={[1, 2]}
              gl={{ alpha: true, antialias: true }}
              eventSource={document.body} eventPrefix="client"
              frameloop={visible ? 'always' : 'never'}>
        <Suspense fallback={null}>
          <Stack urls={urls} order={order} fan={fan} live={live} />
        </Suspense>
      </Canvas>
    </div>
  )
}

function start() {
  const c = document.createElement('canvas')
  if (!(c.getContext('webgl2') || c.getContext('webgl'))) return
  const host = document.querySelector('.hero-carousel')
  if (!host) return
  const urls = [...host.querySelectorAll('.carousel-image')].map(i => i.currentSrc || i.src)
  const el = document.createElement('div'); el.id = 'hero-3d'; host.appendChild(el)

  const deck = () => host.querySelector('.carousel')   // size everything from the photo deck itself
  const place = () => {
    const d = deck(); if (!d) return
    const cr = d.getBoundingClientRect(), hr = host.getBoundingClientRect()
    const W = cr.width, H = cr.height, ch = H * 1.5, cw = W * 3.2
    el.style.left = cr.left - hr.left + W / 2 - cw / 2 + 'px'
    el.style.top = cr.top - hr.top + H / 2 - ch / 2 + 'px'
    el.style.width = cw + 'px'
    el.style.height = ch + 'px'
  }
  place()
  new ResizeObserver(place).observe(host)
  addEventListener('resize', place)
  createRoot(el).render(<App urls={urls} getRect={() => deck()?.getBoundingClientRect()} />)
}
document.readyState === 'loading' ? addEventListener('DOMContentLoaded', start) : start()