import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ShaderGradientCanvas, ShaderGradient } from '@shadergradient/react'

const root = document.documentElement
// Design yours at shadergradient.co/customize and paste its URL here
const url = (a, b, c) => `https://www.shadergradient.co/customize?animate=on&cDistance=3.6&cPolarAngle=90&color1=%23${a}&color2=%23${b}&color3=%23${c}&grain=on&lightType=3d&shader=defaults&type=plane&uFrequency=5.5&uSpeed=0.15&uStrength=2`
const LIGHT = url('eff2f5', 'd6dde8', 'efe6ee')
const DARK = url('070b16', '10303a', '1b1233')

// helpers: read/write the three colours inside your existing LIGHT / DARK urls
const GET = u => [1, 2, 3].map(n => u.match(new RegExp(`color${n}=%23(\\w{6})`))[1])
const SET = (u, cols) => cols.reduce((s, h, i) => s.replace(new RegExp(`color${i + 1}=%23\\w{6}`), `color${i + 1}=%23${h}`), u)
const rgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16))
const hex = c => c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
const MIX = { light: [0.18, 0.35, 0.28], dark: [0.22, 0.45, 0.35] }  // how far each colour moves toward the accent (0 to 1)
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches

function App() {
  const isLight = () => root.classList.contains('light')
  const base = l => GET(l ? LIGHT : DARK).map(rgb)
  const [light, setLight] = useState(isLight())
  const cur = useRef(null)
  if (!cur.current) cur.current = base(isLight())
  const [cols, setCols] = useState(() => cur.current.map(hex))
  const accent = useRef(null), raf = useRef(0)

  const target = () => {
    const b = base(isLight()), a = accent.current
    if (!a) return b
    const m = MIX[isLight() ? 'light' : 'dark']
    return b.map((c, i) => c.map((v, k) => v + (a[k] - v) * m[i]))
  }
  const ease = snap => {                 // snap = jump straight to target, no easing
    cancelAnimationFrame(raf.current)
    const step = () => {
      const t = target()
      cur.current = snap ? t : cur.current.map((c, i) => c.map((v, k) => v + (t[i][k] - v) * 0.09))
      setCols(cur.current.map(hex))
      const done = cur.current.every((c, i) => c.every((v, k) => Math.abs(v - t[i][k]) < 0.5))
      if (!snap && !done) raf.current = requestAnimationFrame(step)
    }
    step()
  }

  useEffect(() => {
    // theme toggle: swap palettes instantly
    let was = isLight()
    const mo = new MutationObserver(() => {
      if (isLight() === was) return
      was = isLight(); setLight(was); ease(true)
    })
    mo.observe(root, { attributes: true, attributeFilter: ['class'] })

    // project hover: read the card's --accent ("r,g,b") and ease toward it
    const accentOf = el => {
      const card = el?.closest?.('.project-card'); if (!card) return null
      const p = getComputedStyle(card).getPropertyValue('--accent').trim().split(',').map(Number)
      return p.length === 3 && p.every(n => !isNaN(n)) ? p : null
    }
    let key = '', timer
    const over = e => {
      if (e.pointerType && e.pointerType !== 'mouse') return
      const a = accentOf(e.target), k = a ? a.join() : ''
      if (k === key) return
      key = k
      clearTimeout(timer)
      timer = setTimeout(() => { accent.current = a; ease(RM) }, a ? 60 : 140)  // small delay stops flicker between cards
    }
    document.addEventListener('pointerover', over)
    return () => { mo.disconnect(); document.removeEventListener('pointerover', over); cancelAnimationFrame(raf.current); clearTimeout(timer) }
  }, [])

  return (
    <ShaderGradientCanvas style={{ position: 'absolute', inset: 0 }} pixelDensity={1} fov={45}>
      <ShaderGradient key={light ? 'light' : 'dark'} control="query" urlString={SET(light ? LIGHT : DARK, cols)} />
    </ShaderGradientCanvas>
  )
}

const el = document.createElement('div'); el.id = 'sg-bg'
document.body.prepend(el)
createRoot(el).render(<App />)