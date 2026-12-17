import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, extend, useFrame, useLoader, useThree } from '@react-three/fiber'
import { Color, MathUtils, Object3D, Plane, SRGBColorSpace, TextureLoader, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three-stdlib'

extend({ RoundedBoxGeometry })

const root = document.documentElement
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches
const HAS_GL = (() => { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) })()

/* ---------- shared hooks ---------- */
function useLight() {
  const [l, setL] = useState(root.classList.contains('light'))
  useEffect(() => {
    const mo = new MutationObserver(() => setL(root.classList.contains('light')))
    mo.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => mo.disconnect()
  }, [])
  return l
}
function useOnScreen(el) {            // pauses rendering when scrolled away
  const [on, set] = useState(true)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => set(e.isIntersecting))
    io.observe(el); return () => io.disconnect()
  }, [el])
  return on
}
function usePointer() {
  const p = useRef([0, 0])
  useEffect(() => {
    const mv = e => { p.current = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1] }
    addEventListener('pointermove', mv)
    return () => removeEventListener('pointermove', mv)
  }, [])
  return p
}
function Fit({ span }) {              // keeps the ortho scene filling the width
  const { camera, size } = useThree()
  useEffect(() => { camera.zoom = size.width / span; camera.lookAt(0, 0, 0); camera.updateProjectionMatrix() }, [size.width])
  return null
}

/* ---------- 1. GitHub contribution skyline ---------- */
function Bars({ days, weeks, tip, host }) {
  const mesh = useRef(), t = useRef(0), cols = useRef([]), hov = useRef(-1)
  const light = useLight()
  const dummy = useMemo(() => new Object3D(), [])
  const hiCol = useMemo(() => new Color(light ? '#0b3d36' : '#ffffff'), [light])

  useLayoutEffect(() => {
    const base = new Color(light ? '#c4ccd6' : '#2b323b'), hi = new Color('#34d399')
    cols.current = days.map(d => new Color().lerpColors(base, hi, (d.level || 0) / 4))
    cols.current.forEach((c, i) => mesh.current.setColorAt(i, c))
    mesh.current.instanceColor.needsUpdate = true
  }, [days, light])

  const place = e => {
    const r = host.getBoundingClientRect()
    tip.current.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top + 14}px)`
  }
  const hover = (raw, e) => {                       // hover highlight + tooltip
    const id = raw >= 0 && days[raw]?.date ? raw : -1, m = mesh.current, prev = hov.current
    if (prev === id) { if (id >= 0) place(e); return }
    if (prev >= 0) m.setColorAt(prev, cols.current[prev])
    hov.current = id
    if (id >= 0) m.setColorAt(id, hiCol)
    m.instanceColor.needsUpdate = true
    if (id < 0) { tip.current.style.opacity = 0; return }
    const d = days[id]
    tip.current.textContent = `${new Date(d.date + 'T00:00:00Z').toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' })} · ${d.count} contribution${d.count === 1 ? '' : 's'}`
    tip.current.style.opacity = 1
    place(e)
  }

  useFrame((_, dt) => {                              // grow-in
    if (t.current >= 1) return
    t.current = Math.min(1, t.current + dt * (RM ? 50 : 0.7))
    const k = 1 - (1 - t.current) ** 3
    days.forEach((d, i) => {
      const h = (0.12 + Math.min(d.count || 0, 12) * 0.45) * k + 0.02
      dummy.position.set((Math.floor(i / 7) - weeks / 2) * 1.1, h / 2, ((i % 7) - 3) * 1.1)
      dummy.scale.set(0.9, h, 0.9)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[null, null, days.length]}
      onPointerMove={e => { e.stopPropagation(); hover(e.instanceId, e) }}
      onPointerOut={() => hover(-1)}>
      <boxGeometry />
      <meshStandardMaterial toneMapped={false} roughness={0.6} />
    </instancedMesh>
  )
}

/* scroll position inside the tall track drives the camera */
function Rig({ track, weeks, info, hud }) {
  const { camera } = useThree()
  const ptr = usePointer(), p = useRef(0), look = useMemo(() => new Vector3(), [])
  const sm = (a, b, x) => { const u = MathUtils.clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u) }
  const half = (weeks * 1.1) / 2

  useFrame((_, dt) => {
    const r = (track || document.body).getBoundingClientRect()
    const raw = MathUtils.clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1)
    p.current = RM ? raw : MathUtils.damp(p.current, raw, 4, dt)
    const q = p.current
    const dive = sm(0, 0.15, q) - sm(0.9, 1, q)              // 0 = overview, 1 = street level
    const x = MathUtils.lerp(-half + 4, half - 4, sm(0.12, 0.92, q))
    camera.position.set(MathUtils.lerp(-12, x, dive), MathUtils.lerp(28, 3.4, dive), MathUtils.lerp(44, 8, dive))
    look.set(MathUtils.lerp(0, x + 9, dive) + ptr.current[0] * 2, MathUtils.lerp(0, 1.6, dive) - ptr.current[1], 0)
    camera.lookAt(look)

    const wk = MathUtils.clamp(Math.floor(x / 1.1 + weeks / 2), 0, weeks - 1)
    const text = dive < 0.3 ? `Past year · ${info.all} contributions` : info.weeks[wk]
    if (hud.current && hud.current.dataset.k !== text) { hud.current.dataset.k = text; hud.current.textContent = text }
  })
  return null
}

function Skyline({ host }) {
  const [days, setDays] = useState(null), on = useOnScreen(host)
  const tip = useRef(), hud = useRef(), track = host.parentElement
  useEffect(() => {
    const flat = () => Array.from({ length: 371 }, () => ({ count: 0, level: 0 }))
    fetch('https://github-contributions-api.jogruber.de/v4/AnitraRoy?y=last')
      .then(r => r.json())
      .then(j => {
        const list = j.contributions.slice(-365)
        const pad = new Date(list[0].date + 'T00:00:00Z').getUTCDay()
        setDays([...Array(pad).fill({ count: 0, level: 0 }), ...list])
      })
      .catch(() => setDays(flat()))
  }, [])
  const weeks = days ? Math.ceil(days.length / 7) : 0
  const info = useMemo(() => {
    if (!days) return null
    const month = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    const tot = {}
    days.forEach(d => { if (d.date) tot[d.date.slice(0, 7)] = (tot[d.date.slice(0, 7)] || 0) + d.count })
    return {
      all: days.reduce((s, d) => s + (d.count || 0), 0),
      weeks: Array.from({ length: weeks }, (_, w) => {
        const d = days.slice(w * 7, w * 7 + 7).find(x => x.date)
        return d ? `${month(d.date)} · ${tot[d.date.slice(0, 7)]} contributions` : ''
      }),
    }
  }, [days, weeks])

  if (!days) return null
  return (
    <>
      <Canvas camera={{ fov: 40, near: 0.1, far: 300, position: [-12, 28, 44] }} dpr={[1, 2]} frameloop={on ? 'always' : 'never'}>
        <ambientLight intensity={0.9} />
        <directionalLight position={[10, 20, 8]} intensity={1.3} />
        <Bars key={days.length} days={days} weeks={weeks} tip={tip} host={host} />
        <Rig track={track} weeks={weeks} info={info} hud={hud} />
      </Canvas>
      <div className="gh-hud" ref={hud} />
      <div className="gh-tip" ref={tip} />
    </>
  )
}

/* ---------- 2. Project drawer: tilting device card ---------- */
function Slab({ src, host, bg, accent }) {
  const tex = useLoader(TextureLoader, src)
  const g = useRef(), light = useRef(), ptr = useRef([0, 0])
  const W = 3.2, H = 2
  const asp = tex.image.width / tex.image.height
  const sw = Math.min(W - 0.3, (H - 0.3) * asp), sh = sw / asp
  useMemo(() => { tex.colorSpace = SRGBColorSpace }, [tex])

  useEffect(() => {
    host.classList.add('is-3d')
    const mv = e => {
      const r = host.getBoundingClientRect()
      ptr.current = [
        MathUtils.clamp((e.clientX - (r.left + r.width / 2)) / r.width * 2, -1, 1),
        MathUtils.clamp((e.clientY - (r.top + r.height / 2)) / r.height * 2, -1, 1),
      ]
    }
    addEventListener('pointermove', mv)
    return () => removeEventListener('pointermove', mv)
  }, [host])

  useFrame(({ clock }, dt) => {
    const [px, py] = RM ? [0, 0] : ptr.current
    g.current.rotation.y = MathUtils.damp(g.current.rotation.y, px * 0.4, 5, dt)
    g.current.rotation.x = MathUtils.damp(g.current.rotation.x, py * 0.3, 5, dt)
    g.current.position.y = RM ? 0 : Math.sin(clock.elapsedTime * 0.8) * 0.04
    light.current.position.set(px * 3, -py * 2, 2.5)
  })
  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[2, 3, 4]} intensity={1.2} />
      <pointLight ref={light} color={accent} intensity={14} distance={9} />
      <group ref={g}>
        <mesh>
          <roundedBoxGeometry args={[W, H, 0.1, 4, 0.09]} />
          <meshStandardMaterial color="#16191e" metalness={0.4} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.0505]}>
          <planeGeometry args={[sw, sh]} />
          <meshBasicMaterial color={bg} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, 0.051]}>
          <planeGeometry args={[sw, sh]} />
          <meshBasicMaterial map={tex} transparent toneMapped={false} />
        </mesh>
      </group>
    </>
  )
}

function Cover({ host, src, bg, accent }) {
  const on = useOnScreen(host)
  return (
    <Canvas camera={{ position: [0, 0, 4.4], fov: 35 }} dpr={[1, 2]} frameloop={on ? 'always' : 'never'}>
      <Suspense fallback={null}>
        <Slab key={src} src={src} host={host} bg={bg} accent={accent} />
      </Suspense>
    </Canvas>
  )
}

const covers = new WeakMap()
window.Extras = {
  drawerCover(host, src) {
    if (!HAS_GL || !host) return
    let r = covers.get(host)
    if (!r) {
      const el = document.createElement('div'); el.className = 'drawer-3d'; host.appendChild(el)
      r = createRoot(el); covers.set(host, r)
    }
    const cs = getComputedStyle(host)
    const accent = `rgb(${cs.getPropertyValue('--accent').trim() || '120,120,120'})`
    r.render(<Cover host={host} src={src} bg={cs.backgroundColor} accent={accent} />)
  },
}

/* ---------- 3. Skills point cloud ---------- */
const NODES = ['Python', 'SQL', 'Java', 'Excel', 'R', 'Gurobi']
const SIZE  = [22, 18, 17, 16, 15, 18]
const EDGES = [[0,1],[0,2],[0,5],[1,3],[1,5],[2,4],[3,4],[4,5],[2,5]]
const colorOf = label => {            // reuse each pill's own colour
  const p = [...document.querySelectorAll('.skill-pill')].find(p => p.textContent.trim() === label)
  return `rgb(${(p?.style.getPropertyValue('--pill-color') || '150,150,150').trim()})`
}

function Cloud({ labels, host }) {
  const g = useRef(), nodes = useRef([]), geo = useRef()
  const light = useLight()
  const { camera, size } = useThree()
  const v = useMemo(() => new Vector3(), [])
  const tmp = useMemo(() => new Vector3(), [])
  const home = useMemo(() => NODES.map((_, i) => {
    const y = 1 - (i / (NODES.length - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996
    return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(2.1)
  }), [])
  const sim  = useMemo(() => home.map(h => ({ h, p: h.clone(), v: new Vector3(), s: 1, hover: false })), [home])
  const F    = useMemo(() => home.map(() => new Vector3()), [home])
  const rest = useMemo(() => EDGES.map(([a, b]) => home[a].distanceTo(home[b])), [home])
  const lineArr = useMemo(() => {
    const a = new Float32Array(EDGES.length * 6)
    EDGES.forEach(([i, j], k) => { home[i].toArray(a, k * 6); home[j].toArray(a, k * 6 + 3) })
    return a
  }, [home])
  const dust = useMemo(() => Float32Array.from({ length: 160 * 3 }, () => (Math.random() - 0.5) * 8), [])
  const drag = useRef({ i: -1, t: 0, plane: new Plane() })
  const spin = useRef({ vy: RM ? 0 : 0.15, vx: 0, grab: false, lx: 0, ly: 0 })

  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30), d = drag.current, sp = spin.current

    /* spring physics: edges keep their length, every node is pulled back home */
    F.forEach(f => f.set(0, 0, 0))
    EDGES.forEach(([a, b], k) => {
      tmp.subVectors(sim[b].p, sim[a].p)
      const len = tmp.length() || 1e-3
      tmp.multiplyScalar(((len - rest[k]) * 18) / len)
      F[a].add(tmp); F[b].sub(tmp)
    })
    sim.forEach((s, i) => {
      if (d.i !== i) {                                   // the dragged node follows the pointer instead
        F[i].addScaledVector(tmp.subVectors(s.h, s.p), 6).addScaledVector(s.v, -3.5)
        s.v.addScaledVector(F[i], dt)
        s.p.addScaledVector(s.v, dt)
      }
      s.s = MathUtils.damp(s.s, s.hover || d.i === i ? 1.35 : 1, 10, dt)
      const m = nodes.current[i]
      if (m) { m.parent.position.copy(s.p); m.parent.scale.setScalar(s.s) }
    })
    EDGES.forEach(([a, b], k) => { sim[a].p.toArray(lineArr, k * 6); sim[b].p.toArray(lineArr, k * 6 + 3) })
    geo.current.attributes.position.needsUpdate = true

    /* spin with inertia, easing back to the idle drift */
    if (!sp.grab) {
      sp.vy += ((RM ? 0 : 0.15) - sp.vy) * (1 - Math.exp(-1.5 * dt))
      sp.vx += (0 - sp.vx) * (1 - Math.exp(-3 * dt))
      g.current.rotation.y += sp.vy * dt
      g.current.rotation.x = MathUtils.clamp(MathUtils.damp(g.current.rotation.x, 0, 0.8, dt) + sp.vx * dt, -1.2, 1.2)
    }

    /* pin the HTML labels to the nodes */
    nodes.current.forEach((m, i) => {
      const el = labels.current[i]; if (!m || !el) return
      m.getWorldPosition(v)
      const depth = (v.z / 2.1) * 0.5 + 0.5
      v.project(camera)
      el.style.transform = `translate(${(v.x * 0.5 + 0.5) * size.width}px, ${(-v.y * 0.5 + 0.5) * size.height}px) translate(-50%, -170%)`
      el.style.opacity = 0.25 + 0.75 * depth
    })
  })

  /* node drag: move on a plane facing the camera, fling on release */
  const down = (e, i) => {
    e.stopPropagation(); e.target.setPointerCapture(e.pointerId)
    camera.getWorldDirection(tmp); nodes.current[i].getWorldPosition(v)
    drag.current.plane.setFromNormalAndCoplanarPoint(tmp, v)
    drag.current.i = i; drag.current.t = performance.now()
    host.classList.add('touched')
  }
  const move = (e, i) => {
    const d = drag.current; if (d.i !== i || !e.ray.intersectPlane(d.plane, v)) return
    g.current.worldToLocal(v); if (v.length() > 3.6) v.setLength(3.6)
    const now = performance.now(), s = sim[i]
    s.v.subVectors(v, s.p).divideScalar(Math.max((now - d.t) / 1000, 0.008)).clampLength(0, 12)
    s.p.copy(v); d.t = now
  }
  const release = e => { e.target.releasePointerCapture?.(e.pointerId); drag.current.i = -1 }

  const fg = light ? '#1b2027' : '#e9edf0'
  return (
    <>
      {/* invisible backdrop: dragging empty space spins the cloud */}
      <mesh position={[0, 0, -3]}
        onPointerDown={e => { const sp = spin.current; sp.grab = true; sp.lx = e.clientX; sp.ly = e.clientY
          e.target.setPointerCapture(e.pointerId); host.classList.add('touched') }}
        onPointerMove={e => { const sp = spin.current; if (!sp.grab) return
          const mx = e.clientX - sp.lx, my = e.clientY - sp.ly; sp.lx = e.clientX; sp.ly = e.clientY
          g.current.rotation.y += mx * 0.008
          g.current.rotation.x = MathUtils.clamp(g.current.rotation.x + my * 0.008, -1.2, 1.2)
          sp.vy = MathUtils.clamp(mx * 0.48, -6, 6); sp.vx = MathUtils.clamp(my * 0.48, -6, 6) }}
        onPointerUp={e => { spin.current.grab = false; e.target.releasePointerCapture?.(e.pointerId) }}
        onLostPointerCapture={() => { spin.current.grab = false }}>
        <planeGeometry args={[60, 60]} />
        <meshBasicMaterial visible={false} />
      </mesh>

      <group ref={g}>
        <lineSegments>
          <bufferGeometry ref={geo}><bufferAttribute attach="attributes-position" args={[lineArr, 3]} /></bufferGeometry>
          <lineBasicMaterial color={fg} transparent opacity={0.28} />
        </lineSegments>
        <points>
          <bufferGeometry><bufferAttribute attach="attributes-position" args={[dust, 3]} /></bufferGeometry>
          <pointsMaterial color={fg} size={0.035} sizeAttenuation transparent opacity={0.45} depthWrite={false} />
        </points>
        {home.map((p, i) => (
          <group key={i} position={p}>
            <mesh ref={el => (nodes.current[i] = el)}>
              <sphereGeometry args={[0.09 + SIZE[i] * 0.005, 24, 24]} />
              <meshBasicMaterial color={colorOf(NODES[i])} toneMapped={false} />
            </mesh>
            {/* the halo is also the (bigger) grab target */}
            <mesh onPointerDown={e => down(e, i)} onPointerMove={e => move(e, i)}
                  onPointerUp={release} onLostPointerCapture={release}
                  onPointerOver={() => (sim[i].hover = true)} onPointerOut={() => (sim[i].hover = false)}>
              <sphereGeometry args={[0.2 + SIZE[i] * 0.006, 24, 24]} />
              <meshBasicMaterial color={colorOf(NODES[i])} transparent opacity={0.14} depthWrite={false} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
    </>
  )
}

function Skills({ host }) {
  const on = useOnScreen(host), labels = useRef([])
  return (
    <>
      <Canvas camera={{ position: [0, 0, 7.5], fov: 40 }} dpr={[1, 2]} frameloop={on ? 'always' : 'never'}>
        <Cloud labels={labels} host={host} />
      </Canvas>
      {NODES.map((n, i) => <span key={n} className="sk-label" ref={el => (labels.current[i] = el)}>{n}</span>)}
      <span className="sk-hint">drag a node · spin the cloud</span>
    </>
  )
}

/* ---------- mount ---------- */
const mount = (id, C) => {
  const el = document.getElementById(id)
  if (el && HAS_GL && !el.dataset.on) { el.dataset.on = '1'; createRoot(el).render(<C host={el} />) }
}
mount('gh-skyline', Skyline)
mount('skills-3d', Skills)