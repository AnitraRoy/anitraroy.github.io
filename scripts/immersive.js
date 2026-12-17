(function () {
  'use strict';

  const FX = {
    wide:    true,
    rails:   true,
    hero:    true,
    marquee: true,
    pinned:  true,
    streaks: false,
    mesh:    false,
  };

  // Text and links used by the features above. Edit freely.
  const CONFIG = {
    links: [
      ['GitHub',   'https://github.com/AnitraRoy'],
      ['LinkedIn', 'https://linkedin.com/in/AnitraRoy'],
    ],
    marquee: [
      'Industrial Engineering', 'Data Science', 'AI / ML', 'Full-Stack', 'Data Engineering', 'Optimization'
    ],
  };

  // Neon streak look. Tweak freely.
  const STREAKS = {
    color:     [168, 178, 198], // colour when no focus area is selected (silver, like the original wallpaper)
    idle:      0.55,            // brightness with no filter (0 to 1)
    active:    1.0,             // brightness once a focus area is picked
    width:     0.07,            // ribbon thickness (fraction of the shorter screen side)
    parallax:  14,              // pixels the ribbons drift with your mouse
    centerDim: 0.5,             // 0 = fully hidden behind the page content, 1 = no dimming
    glass:     true,            // frosted panel behind the content column so text stays readable

    // Light flowing through the ribbons (the ribbons themselves stay put)
    flow:        true,
    flowSpeed:   100,            // how fast the light travels, in pixels per second
    flowLength:  0.25,          // length of each streak of light (fraction of the longer screen side)
    flowSpacing: 1.1,           // distance between streaks on one ribbon (fraction of the longer screen side)
    pulseDim:    0.95,          // how much the bright one-off pulses fade while crossing behind your text (0 = not at all)
  };

  const root = document.documentElement;
  Object.keys(FX).forEach(k => FX[k] && root.classList.add('fx-' + k));

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clean = location.pathname.replace(/index\.html$/, '').replace(/\/+$/, '') || '/';
  const page = clean === '/' ? 'home' : clean.split('/')[1];
  root.classList.add('page-' + page);

  try {
    if (sessionStorage.getItem('seen')) root.classList.add('seen');
    sessionStorage.setItem('seen', '1');
  } catch (e) {}

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (FX.hero && page === 'home')        initHero();
    if (FX.marquee && page === 'home')     initMarquee();
    if (FX.pinned)                         initPinned();
                                           initFilterGlider();
    if (FX.rails)                          initRails();
    if (FX.streaks)                        initStreaks();
    else if (FX.mesh)                      initMesh();
    else {
      const wash = el('div', 'bg-wash');
      wash.setAttribute('aria-hidden', 'true');
      document.body.appendChild(wash);
      let base = null, hover = null;   // filter / open project, and hovered card
      const paint = () => {
        const rgb = base || hover;

        if (rgb) wash.style.backgroundColor = 'rgb(' + rgb.join(',') + ')';
        wash.classList.toggle('on', !!rgb);
      };
      bindTintSources(rgb => { base = rgb; hover = null; paint(); });

      /* preview a project's colour while the mouse is over its card
      document.addEventListener('pointerover', e => {
        if (e.pointerType !== 'mouse' || document.querySelector('.drawer-overlay.open')) return;
        const card = e.target.closest('.project-card');
        hover = card ? toRGB(card.style.getPropertyValue('--accent')) : null;
        paint();
      }, { passive: true });*/
      document.documentElement.addEventListener('pointerleave', () => { hover = null; paint(); });
    }
  });

  /* ---------------- Hero ---------------- */
  function initHero() {
    const hero = document.querySelector('.hero-section');
    if (!hero) return;

    const meta = el('div', 'hero-meta',
      '<span>Toronto, ON</span><span class="hero-meta-sep"></span><time id="hero-clock"></time>');
    hero.appendChild(meta);
    const clock = meta.querySelector('#hero-clock');
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', hour: 'numeric', minute: '2-digit' });
    const tick = () => { clock.textContent = fmt.format(new Date()); };
    tick(); setInterval(tick, 15000);

    if (reduced) return;
    let ticking = false;
    const update = () => {
      ticking = false;
      const p = clamp(window.scrollY / (window.innerHeight * 0.8), 0, 1);
      hero.style.setProperty('--hero-p', p.toFixed(3));
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ---------------- Marquee ---------------- */
  function initMarquee() {
    const hero = document.querySelector('.hero-section');
    if (!hero) return;
    const group = () => CONFIG.marquee
      .map(t => '<span class="fx-marquee-item">' + t + '</span><span class="fx-marquee-dot" aria-hidden="true"></span>')
      .join('');
    const strip = el('div', 'marquee-strip',
      '<div class="fx-marquee-track" aria-hidden="true">' +
        '<div class="fx-marquee-group">' + group() + '</div>' +
        '<div class="fx-marquee-group">' + group() + '</div>' +
      '</div>');
    strip.setAttribute('role', 'presentation');
    hero.after(strip);

    // JS-driven scroll so the strip can also be dragged
    const track = strip.querySelector('.fx-marquee-track');
    const firstGroup = track.firstElementChild;
    let x = 0, vel = 0, dragging = false, hovering = false;
    let lastX = 0, lastT = 0, prev = performance.now();

    const tick = now => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const w = firstGroup.offsetWidth;              // one full loop
      if (!dragging && w) {
        const auto = (hovering || reduced) ? 0 : -w / 48;   // same pace as the old 48s animation
        vel += (auto - vel) * Math.min(1, dt * 3);          // momentum eases back to the auto pace
        x += vel * dt;
      }
      if (w) x = ((x % w) - w) % w;                  // wrap seamlessly
      track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    strip.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hovering = true; });
    strip.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hovering = false; });

    strip.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = true;
      vel = 0;
      lastX = e.clientX;
      lastT = e.timeStamp;
      strip.setPointerCapture(e.pointerId);
    });
    strip.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dtm = Math.max(1, e.timeStamp - lastT);
      x += dx;
      vel = vel * 0.8 + (dx / dtm * 1000) * 0.2;     // smoothed release speed in px/s
      lastX = e.clientX;
      lastT = e.timeStamp;
    });
    const release = e => {
      if (!dragging) return;
      dragging = false;
      if (e.timeStamp - lastT > 80) vel = 0;         // held still before letting go: no fling
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => strip.addEventListener(t, release));
  }

    /* ---------------- Projects: sliding filter highlight ---------------- */
  function initFilterGlider() {
    const box = document.getElementById('project-filters');
    if (!box) return;

    const glider = el('span', 'filter-glider');
    glider.setAttribute('aria-hidden', 'true');
    box.prepend(glider);

    const place = instant => {
      const btn = box.querySelector('.filter-btn.active');
      if (!btn) return;
      if (instant) glider.classList.add('instant');
      box.style.setProperty('--gx', btn.offsetLeft + 'px');
      box.style.setProperty('--gw', btn.offsetWidth + 'px');
      box.style.setProperty('--g', btn.style.getPropertyValue('--pill-color').trim() || '168,178,198');
      glider.classList.add('ready');
      if (instant) requestAnimationFrame(() => requestAnimationFrame(() => glider.classList.remove('instant')));
    };

    // follow the active button, however it got activated
    new MutationObserver(muts => {
      if (muts.some(m => m.target !== glider)) place(false);
    }).observe(box, { subtree: true, attributes: true, attributeFilter: ['class'] });

    place(true);
    window.addEventListener('resize', () => place(true));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => place(true));
    if ('ResizeObserver' in window) new ResizeObserver(() => place(true)).observe(box);
  }

  /* ---------------- Pinned entries (Background) ---------------- */
  function initPinned() {
    document.querySelectorAll('.entry-list .entry-row').forEach(row => {
      const logo = row.querySelector(':scope > .entry-logo');
      const body = row.querySelector(':scope > .entry-body');
      if (!logo || !body) return;
      const top = body.querySelector(':scope > .entry-top');
      const meta = body.querySelector(':scope > .entry-meta');
      const role = body.querySelector(':scope > .entry-role'); // education rows use a plain role line
      const aside = el('div', 'entry-aside');
      aside.appendChild(logo);
      if (top) aside.appendChild(top);
      if (meta) aside.appendChild(meta);
      else if (role) aside.appendChild(role);
      row.insertBefore(aside, body);
      row.classList.add('is-pinned');
    });
  }

  /* ---------------- Side rails ---------------- */
  function initRails() {
    const wrap = document.querySelector('.wrap');
    const sections = Array.from(document.querySelectorAll('main > section[id]'));
    if (!wrap || !sections.length) return;

    const labelOf = s => {
      const l = s.querySelector('.section-label');
      return (l ? l.textContent : s.id === 'home' ? 'Home' : s.id).trim();
    };

    // Left: section index
    const left = el('nav', 'rail rail-left');
    left.setAttribute('aria-label', 'Page sections');
    const list = el('ol', 'rail-index');
    const items = sections.map((s, i) => {
      const li = el('li');
      const a = el('a', 'rail-link',
        '<b>' + String(i + 1).padStart(2, '0') + '</b><span>' + labelOf(s) + '</span>');
      a.href = '#' + s.id;
      li.appendChild(a);
      list.appendChild(li);
      return a;
    });
    const track = el('div', 'rail-track', '<i></i>');
    left.append(list, track);

    // Projects page: the focus-area filters live here too
    const pageFilters = document.getElementById('project-filters');
    if (pageFilters) {
      const box = el('div', 'rail-filters', '<p class="rail-eyebrow">Focus</p>');
      const mirrors = [];
      pageFilters.querySelectorAll('.filter-btn').forEach(btn => {
        const rgb = btn.style.getPropertyValue('--pill-color').trim();
        const m = el('button', 'rail-filter', '<span>' + btn.textContent.trim() + '</span><i aria-hidden="true"></i>');
        m.type = 'button';
        if (rgb) m.style.setProperty('--c', rgb);
        m.addEventListener('click', () => btn.click());
        box.appendChild(m);
        mirrors.push([btn, m]);
      });
      const syncFilters = () => mirrors.forEach(([b, m]) => m.classList.toggle('active', b.classList.contains('active')));
      pageFilters.addEventListener('click', () => setTimeout(syncFilters, 0));
      syncFilters();
      left.insertBefore(box, track);
    }

    document.body.append(left);

    let on = false;
    function layout() {
      const r = wrap.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const room = Math.floor(r.left);
      on = room >= 150;
      const w = Math.min(190, room - 36);
      left.style.width = w + 'px';
      left.style.right = (vw - r.left + 14) + 'px';
      sync();
    }

    function sync() {
      const y = window.scrollY;
      const vh = window.innerHeight;
      const heroMode = page === 'home' && root.classList.contains('fx-hero');
      const visible = on && (!heroMode || y > vh * 0.45);
      left.classList.toggle('on', visible);

      // step aside while the full-width marquee strip passes behind a rail
      const strip = document.querySelector('.marquee-strip');
      [left].forEach(rail => {
        let behind = false;
        if (strip && visible) {
          const a = strip.getBoundingClientRect(), b = rail.getBoundingClientRect();
          behind = a.bottom > b.top - 10 && a.top < b.bottom + 10;
        }
        rail.classList.toggle('behind', behind);
      });

      const focus = left.querySelector('.rail-filters');
      if (focus) focus.style.display = document.getElementById('projects').getBoundingClientRect().top < vh * 0.5 ? '' : 'none';

      // active section
      let active = 0;
      sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= vh * 0.35) active = i; });
      items.forEach((a, i) => a.classList.toggle('active', i === active));

      const max = document.documentElement.scrollHeight - vh;
      const p = max > 0 ? clamp(y / max, 0, 1) : 0;
      track.firstChild.style.transform = 'scaleY(' + p.toFixed(4) + ')';
    }

    let ticking = false;
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; sync(); }); }
    }, { passive: true });
    window.addEventListener('resize', layout);
    window.addEventListener('load', layout);
    layout();
  }

  /* ---------------- Mesh background ---------------- */
  function initMesh() {
    const canvas = document.getElementById('bg-mesh');
    const orig = window.getMeshTriColor;
    if (!canvas || typeof orig !== 'function') return;

    const state = {
      tint: null,        // [r,g,b] we're easing toward (null = none)
      cur: [120, 120, 120],
      amt: 0,            // current tint strength 0..1
      scroll: 0,         // page scroll progress 0..1
    };
    const DRIFT_DARK  = [139, 92, 246];   // violet at the bottom of the page
    const DRIFT_LIGHT = [200, 70, 110];   // rose

    const parse = s => {
      const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(s);
      return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null;
    };
    const mix = (a, b, t) => a + (b - a) * t;

    window.getMeshTriColor = function (mx, my) {
      const base = orig(mx, my);
      const c = parse(base);
      if (!c) return base;
      let [r, g, b, a] = c;

      // 1) slow drift toward a second colour as you move down the page
      const drift = state.scroll * 0.4;
      if (drift > 0.001) {
        const d = root.classList.contains('light') ? DRIFT_LIGHT : DRIFT_DARK;
        r = mix(r, d[0], drift); g = mix(g, d[1], drift); b = mix(b, d[2], drift);
      }
      // 2) focus-area tint (project filters / quick-view panel): replaces the base colour outright
      if (state.amt > 0.001) {
        r = mix(r, state.cur[0], state.amt);
        g = mix(g, state.cur[1], state.amt);
        b = mix(b, state.cur[2], state.amt);
        a = a + 0.22 * state.amt;
      }
      return 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + a.toFixed(3) + ')';
    };

    // soft colour wash from two corners, painted after the mesh itself
    const origDraw = window.drawMesh;
    if (typeof origDraw === 'function') {
      window.drawMesh = function () {
        origDraw();
        if (state.amt < 0.01 || typeof meshCtx === 'undefined' || !meshCtx) return;
        const W = window.innerWidth, H = window.innerHeight;
        const light = root.classList.contains('light');
        const alpha = (light ? 0.26 : 0.40) * state.amt;
        const c = state.cur.map(Math.round).join(',');
        const R = Math.max(W, H) * 1.0;
        [[0.12, 0.18], [0.9, 0.9], [0.5, 0.5]].forEach(([fx, fy]) => {
          const g = meshCtx.createRadialGradient(W * fx, H * fy, 0, W * fx, H * fy, R);
          g.addColorStop(0, 'rgba(' + c + ',' + alpha.toFixed(3) + ')');
          g.addColorStop(1, 'rgba(' + c + ',0)');
          meshCtx.fillStyle = g;
          meshCtx.fillRect(0, 0, W, H);
        });
      };
    }

    const redraw = () => {
      if (typeof drawMesh === 'function' && typeof meshRunning !== 'undefined' && !meshRunning) drawMesh();
    };

    // scroll: drift + parallax
    if (!reduced) {
      let ticking = false;
      const onScroll = () => {
        ticking = false;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        state.scroll = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
        const cap = window.innerHeight * 0.025;
        canvas.style.setProperty('--mesh-shift', (-clamp(window.scrollY * 0.03, 0, cap)).toFixed(1) + 'px');
        redraw();
      };
      window.addEventListener('scroll', () => {
        if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
      }, { passive: true });
      onScroll();
    }

    // ease tint in/out
    let raf = 0;
    function ease() {
      const target = state.tint ? 1 : 0;
      if (state.tint) state.cur = state.cur.map((v, i) => mix(v, state.tint[i], 0.18));
      state.amt = mix(state.amt, target, 0.12);
      redraw();
      if (Math.abs(state.amt - target) > 0.01) raf = requestAnimationFrame(ease);
      else { state.amt = target; redraw(); raf = 0; }
    }
    const lift = rgb => rgb.map(v => Math.min(255, v + (255 - v) * 0.22));
    function setTint(rgb) {
      if (rgb) rgb = lift(rgb);
      if (rgb) {
        if (!state.tint) state.cur = rgb.slice();
        state.tint = rgb;
      } else {
        state.tint = null;
      }
      if (reduced) { state.amt = rgb ? 1 : 0; state.cur = rgb || state.cur; redraw(); return; }
      if (!raf) raf = requestAnimationFrame(ease);
    }

    bindTintSources(setTint);
  }

  /* ---------------- Shared: where the tint colour comes from ---------------- */
  const toRGB = str => {
    const p = String(str || '').split(',').map(n => parseFloat(n));
    return p.length === 3 && p.every(n => !isNaN(n)) ? p : null;
  };

  function bindTintSources(setTint) {
    // project filters
    const filters = document.getElementById('project-filters');
    const fromFilter = () => {
      const btn = filters && filters.querySelector('.filter-btn.active');
      const f = btn && btn.dataset.filter;
      return f && f !== 'all' ? toRGB(btn.style.getPropertyValue('--pill-color')) : null;
    };
    if (filters) filters.addEventListener('click', () => setTimeout(() => setTint(fromFilter()), 0));

    // quick-view panel (tints to the open project's accent)
    const overlay = document.querySelector('.drawer-overlay');
    const drawer = overlay && overlay.querySelector('.drawer');
    if (overlay && drawer) {
      const check = () => {
        if (overlay.hidden || !overlay.classList.contains('open')) setTint(fromFilter());
        else setTint(toRGB(drawer.style.getPropertyValue('--accent')));
      };
      new MutationObserver(check).observe(overlay, { attributes: true, attributeFilter: ['class', 'hidden'] });
      new MutationObserver(check).observe(drawer, { attributes: true, attributeFilter: ['style'] });
    }
  }

  /* ---------------- Neon streaks ---------------- */
  function initStreaks() {
    // retire the old triangle mesh completely (hide it and stop its loop)
    const oldCanvas = document.getElementById('bg-mesh');
    if (oldCanvas) oldCanvas.style.display = 'none';
    window.tickMesh = function () {};
    window.drawMesh = function () {};

    // Ribbon layout: [u, v] where u runs along the longer screen side and v along the shorter one.
    // Corners are rounded automatically; points outside 0..1 run off-screen.
    // reverse: the light travels the other way along this bundle.
    // The bends sit in the side margins, where the page content does not cover them: each side has a
    // ribbon bundle running down the margin, ducking in behind the content and back out again.
    const SCENE = [
      {
        lanes: 2,
        pts: [
          [0.07, -0.10],
          [0.07, 0.45],
          [0.32, 0.45],
          [0.32, 0.89],
          [0.07, 0.89],
          [0.07, 1.10]
        ]
      },
      {
        lanes: 2,
        pts: [
          [0.93, 1.10],
          [0.93, 0.55],
          [0.68, 0.55],
          [0.68, 0.11],
          [0.93, 0.11],
          [0.93, -0.10]
        ]
      }
    ];
    // each lane flows a little differently, so the light never moves in lockstep
    const LANE_FEEL = [
      { spd: 1.00, len: 1.00, per: 1.00, phase: 0.00 },
      { spd: 0.82, len: 0.72, per: 1.18, phase: 0.45 },
      { spd: 1.18, len: 1.25, per: 0.92, phase: 0.70 },
      { spd: 0.94, len: 0.85, per: 1.08, phase: 0.20 },
    ];

    const wrapEl = el('div', 'streaks');
    wrapEl.setAttribute('aria-hidden', 'true');
    const breath = el('div', 'streaks-breath');
    wrapEl.appendChild(breath);
    wrapEl.style.setProperty('--center-dim', STREAKS.centerDim);
    if (page === 'home') {
      const heroDim = 0.8, readDim = STREAKS.centerDim;
      let dimTick = false;
      const fadeDim = () => {
        dimTick = false;
        const t = clamp(window.scrollY / (window.innerHeight * 0.6), 0, 1);
        wrapEl.style.setProperty('--center-dim', (heroDim + (readDim - heroDim) * t).toFixed(3));
      };
      window.addEventListener('scroll', () => {
        if (!dimTick) { dimTick = true; requestAnimationFrame(fadeDim); }
      }, { passive: true });
      fadeDim();
    }
    document.body.insertBefore(wrapEl, document.body.firstChild);

    if (STREAKS.glass) {
      const glass = el('div', 'page-glass');
      glass.setAttribute('aria-hidden', 'true');
      document.body.insertBefore(glass, wrapEl.nextSibling);
    }

    const flowCanvas = el('canvas', 'streak-flow');
    breath.appendChild(flowCanvas);

    let current = { rgb: STREAKS.color.slice(), strength: STREAKS.idle };
    let geo = null;
    let lastDims = null;

    const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const rgba = (c, a) => 'rgba(' + c.map(Math.round).join(',') + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
    const mod = (x, m) => ((x % m) + m) % m;

    function dims() {
      const W = window.innerWidth, H = window.innerHeight;
      const S = Math.min(W, H), L = Math.max(W, H);
      return { W, H, landscape: W >= H, S, L };
    }

    // Trace one lane of a ribbon (centre line shifted sideways by `off` px) with rounded corners.
    // `target` is a canvas context or a Path2D.
    function trace(target, pts, off, R) {
      const n = pts.length, U = [], N = [];
      for (let i = 0; i < n - 1; i++) {
        const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1];
        const len = Math.hypot(dx, dy) || 1;
        U.push([dx / len, dy / len]);
        N.push([-dy / len, dx / len]);
      }
      const P = pts.map((p, i) => {
        let ox = 0, oy = 0;
        if (i > 0)     { ox += N[i - 1][0]; oy += N[i - 1][1]; }
        if (i < n - 1) { ox += N[i][0];     oy += N[i][1]; }
        return [p[0] + ox * off, p[1] + oy * off];
      });
      if (target.beginPath) target.beginPath();
      target.moveTo(P[0][0], P[0][1]);
      for (let i = 1; i < n - 1; i++) {
        const cross = U[i - 1][0] * U[i][1] - U[i - 1][1] * U[i][0];
        const r = Math.max(6, R - Math.sign(cross) * off);
        target.arcTo(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], r);
      }
      target.lineTo(P[n - 1][0], P[n - 1][1]);
    }

    // Geometry for the current window size, shared by the static ribbons and the flowing light.
    // Walk a lane (straights + quarter-circle corners) and record points with their distance along it,
    // so light can be placed "N pixels along the ribbon" and the nearest point to the cursor found.
    function sampleLane(pts, off, R) {
      const n = pts.length, U = [], N = [];
      for (let i = 0; i < n - 1; i++) {
        const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1];
        const len = Math.hypot(dx, dy) || 1;
        U.push([dx / len, dy / len]);
        N.push([-dy / len, dx / len]);
      }
      const P = pts.map((p, i) => {
        let ox = 0, oy = 0;
        if (i > 0)     { ox += N[i - 1][0]; oy += N[i - 1][1]; }
        if (i < n - 1) { ox += N[i][0];     oy += N[i][1]; }
        return [p[0] + ox * off, p[1] + oy * off];
      });
      const out = [];
      let s = 0, pos = P[0].slice();
      out.push({ x: pos[0], y: pos[1], s: 0 });
      const straight = to => {
        const dist = Math.hypot(to[0] - pos[0], to[1] - pos[1]);
        const steps = Math.max(1, Math.ceil(dist / 10));
        for (let k = 1; k <= steps; k++) {
          const t = k / steps;
          out.push({ x: pos[0] + (to[0] - pos[0]) * t, y: pos[1] + (to[1] - pos[1]) * t, s: s + dist * t });
        }
        s += dist; pos = to.slice();
      };
      for (let i = 1; i < n - 1; i++) {
        const cross = U[i - 1][0] * U[i][1] - U[i - 1][1] * U[i][0];
        const r = Math.max(6, R - Math.sign(cross) * off);
        const u1 = U[i - 1], u2 = U[i];
        const T1 = [P[i][0] - u1[0] * r, P[i][1] - u1[1] * r];
        straight(T1);
        const O = [T1[0] + u2[0] * r, T1[1] + u2[1] * r];
        const steps = Math.max(4, Math.ceil(r * Math.PI / 2 / 8));
        const arc = r * Math.PI / 2;
        for (let k = 1; k <= steps; k++) {
          const th = k / steps * Math.PI / 2;
          out.push({
            x: O[0] + r * (-u2[0] * Math.cos(th) + u1[0] * Math.sin(th)),
            y: O[1] + r * (-u2[1] * Math.cos(th) + u1[1] * Math.sin(th)),
            s: s + arc * k / steps,
          });
        }
        s += arc;
        pos = [P[i][0] + u2[0] * r, P[i][1] + u2[1] * r];
      }
      straight(P[n - 1]);
      return { samples: out, length: s };
    }

    function buildGeo() {
      const d = dims();
      const w = STREAKS.width * d.S;
      const R = 0.17 * d.S;
      const gap = w * 1.65;
      const lanes = [];
      SCENE.forEach(b => {
        const pts = b.pts.map(([u, v]) => d.landscape ? [u * d.W, v * d.H] : [v * d.W, u * d.H]);
        for (let k = 0; k < b.lanes; k++) {
          const off = (k - (b.lanes - 1) / 2) * gap;
          const path = new Path2D();
          trace(path, pts, off, R);
          const sm = sampleLane(pts, off, R);
          lanes.push({
            pts,
            off,
            path,
            samples: sm.samples,
            length: sm.length,
            feel: LANE_FEEL[lanes.length % LANE_FEEL.length]
          });
        }
      });
      return { d, w, R, lanes };
    }

    /* ---- static ribbons ---- */
    function renderBase(canvas, rgb, strength) {
      const { d, w, R, lanes } = geo;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(d.W * dpr);
      canvas.height = Math.round(d.H * dpr);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, d.W, d.H);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const light = root.classList.contains('light');
      const I = strength;
      const white = [255, 255, 255];
      const core = mixc(rgb, white, light ? 0.45 : 0.25);
      const bright = mixc(rgb, white, 0.82);

      const pass = (width, color, blur, glow, dx, dy) => {
        ctx.save();
        ctx.translate(dx || 0, dy || 0);
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.shadowBlur = (blur || 0) * dpr;
        ctx.shadowColor = glow || 'transparent';
        lanes.forEach(l => { trace(ctx, l.pts, l.off, R); ctx.stroke(); });
        ctx.restore();
      };
      if (light) {
        pass(w * 1.5,  rgba(rgb, 0.10 * I), w * 1.4, rgba(rgb, 0.40 * I));
        pass(w,        rgba(mixc(rgb, [0, 0, 0], 0.25), 0.50 * I), 0);
        pass(w * 0.74, rgba(rgb, 0.65 * I), w * 0.25, rgba(rgb, 0.5 * I));
        pass(w * 0.34, rgba(core, 0.85 * I), w * 0.3, rgba(rgb, 0.7 * I), -w * 0.10, -w * 0.12);
        pass(w * 0.10, rgba(white, 0.85 * I), w * 0.12, rgba(white, 0.6 * I), -w * 0.16, -w * 0.18);
      } else {
        pass(w * 1.6,  rgba(rgb, 0.10 * I), w * 1.6, rgba(rgb, 0.60 * I));
        pass(w,        rgba(mixc(rgb, [0, 0, 0], 0.84), 0.92 * I + 0.05), 0);
        pass(w * 0.74, rgba(mixc(rgb, [0, 0, 0], 0.55), 0.85 * I), w * 0.25, rgba(rgb, 0.45 * I));
        pass(w * 0.34, rgba(core, 0.95 * I), w * 0.3, rgba(rgb, 0.85 * I), -w * 0.10, -w * 0.12);
        pass(w * 0.10, rgba(bright, 0.80 * I), w * 0.12, rgba(bright, 0.7 * I), -w * 0.16, -w * 0.18);
      }
    }

    // One canvas per colour, kept (hidden) so switching back is instant.
    const bases = new Map();
    let activeBase = null;
    const keyOf = (rgb, strength) =>
      rgb.map(Math.round).join(',') + '|' + strength + '|' + (root.classList.contains('light') ? 'L' : 'D');
    function baseFor(rgb, strength) {
      const k = keyOf(rgb, strength);
      let c = bases.get(k);
      if (!c) {
        c = el('canvas', 'streak-base');
        renderBase(c, rgb, strength);
        breath.insertBefore(c, flowCanvas);
        bases.set(k, c);
      }
      return c;
    }
    function clearBases() { bases.forEach(c => c.remove()); bases.clear(); activeBase = null; }

    function show(rgb, strength, instant) {
      current = { rgb: rgb.slice(), strength };
      const c = baseFor(rgb, strength);
      if (instant || reduced) bases.forEach(b => b.classList.add('instant'));
      bases.forEach(b => b.classList.toggle('on', b === c));
      activeBase = c;
      if (instant || reduced) requestAnimationFrame(() => bases.forEach(b => b.classList.remove('instant')));
      wrapEl.classList.add('ready');
    }

    /* ---- light flowing through the ribbons ---- */
    let fctx = null;
    let flowClock = 0;
    let lastFrame = 0;
    let frozen = false;
    let flowRGB = STREAKS.color.slice();
    let flowI = STREAKS.idle;

    let pcv = null, pctx = null;        // pulses are drawn on their own layer, so they can be dimmed behind text
    let colL = 0, colR = 0;             // the content column, in canvas pixels

    function measureColumn() {
      const g = document.querySelector('.page-glass') || document.querySelector('.wrap');
      if (!g || !geo) { colL = colR = 0; return; }
      const r = g.getBoundingClientRect();
      colL = toCanvasPoint(r.left, 0)[0];
      colR = toCanvasPoint(r.right, 0)[0];
    }

    function sizeFlow() {
      const d = geo.d;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      flowCanvas.width = Math.round(d.W * dpr);
      flowCanvas.height = Math.round(d.H * dpr);
      fctx = flowCanvas.getContext('2d');
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pcv = document.createElement('canvas');          // pulses are soft light, so this layer runs at lower resolution
      const ps = 0.6;
      pcv.width = Math.round(flowCanvas.width * ps); pcv.height = Math.round(flowCanvas.height * ps);
      pctx = pcv.getContext('2d');
      pctx.setTransform(dpr * ps, 0, 0, dpr * ps, 0, 0);
      measureColumn();
    }

    // Each streak of light is a tapered comet: a few overlapping dashes that share a leading edge.
    const COMET = [
      { f: 1.00, w: 0.95, a: 0.10 },
      { f: 0.66, w: 0.55, a: 0.20 },
      { f: 0.38, w: 0.30, a: 0.50 },
      { f: 0.16, w: 0.13, a: 0.95 },
    ];

    /* ---- one-off pulses: colour "pours", card hovers, page-transition surges ---- */
    const pulses = [];
    let scrollVel = 0;        // how fast (and which way) the page is scrolling, px per second
    let hoverRGB = null;      // colour of the project card under the cursor

    function toCanvasPoint(px, py) {
      const r = breath.getBoundingClientRect();
      return [(px - r.left) / r.width * geo.d.W, (py - r.top) / r.height * geo.d.H];
    }
    function nearest(ln, x, y) {
      let best = null, bd = Infinity;
      for (let i = 0; i < ln.samples.length; i++) {
        const q = ln.samples[i], dd = (q.x - x) * (q.x - x) + (q.y - y) * (q.y - y);
        if (dd < bd) { bd = dd; best = q; }
      }
      return { s: best.s, dist: Math.sqrt(bd) };
    }
    function addPulse(p) {
      p.age = 0;
      const reach = p.dir > 0 ? p.ln.length - p.s : p.s;
      p.maxAge = (reach + p.len * 1.5) / p.v + 0.15;
      if (pulses.length >= 40) pulses.shift();
      pulses.push(p);
    }
    // Light spreads both ways along every ribbon from the point nearest (px, py); farther ribbons start later.
    function pour(px, py, rgb, power, kind) {
      if (!geo || !fctx || reduced || !STREAKS.flow) return;
      const [x, y] = toCanvasPoint(px, py);
      geo.lanes.forEach(ln => {
        const near = nearest(ln, x, y);
        [1, -1].forEach(dir => addPulse({
          ln, s: near.s, dir, v: 900 * power + 300, len: 0.24 * geo.d.L,
          rgb, a: power, delay: near.dist / 1500, kind,
        }));
      });
    }
    function stepPulses(dt) {
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        let t = dt;
        if (p.delay > 0) {                       // still waiting: spend the frame, carry over whatever is left
          p.delay -= dt;
          if (p.delay > 0) continue;
          t = -p.delay; p.delay = 0;
        }
        p.age += t;
        p.s += p.dir * p.v * t;
        if (p.age > p.maxAge) pulses.splice(i, 1);
      }
    }

    function drawFlow() {
      if (!fctx || !geo) return;
      const { d, w, lanes } = geo;
      fctx.clearRect(0, 0, d.W, d.H);
      const light = root.classList.contains('light');
      const I = Math.min(1, flowI * 1.15);
      const rgb = flowRGB;
      const hot = mixc(rgb, [255, 255, 255], light ? 0.55 : 0.78);
      const shrink = 1;

      fctx.save();
      fctx.lineCap = 'round';
      fctx.lineJoin = 'round';
      fctx.globalCompositeOperation = light ? 'source-over' : 'lighter';

      lanes.forEach(ln => {
        const f = ln.feel;
        const length = STREAKS.flowLength * d.L * f.len * shrink;
        const period = STREAKS.flowSpacing * d.L * f.per;
        const head = mod(f.phase * period + STREAKS.flowSpeed * f.spd * flowClock, period);
        const dirE = 1;
        COMET.forEach((c, i) => {
          const len = length * c.f;
          fctx.setLineDash([len, Math.max(1, period - len)]);
          fctx.lineDashOffset = dirE > 0 ? len - head : -head;
          fctx.lineWidth = w * c.w;
          fctx.strokeStyle = rgba(i >= 2 ? hot : rgb, c.a * I);
          fctx.save();
          fctx.translate(-w * 0.10, -w * 0.12);       // ride the lit ridge of the tube
          fctx.stroke(ln.path);
          fctx.restore();
        });
      });

      fctx.restore();

      // pulses: drawn on their own layer, faded where they cross the content column, then added on top
      if (pulses.length && pctx) {
        pctx.clearRect(0, 0, d.W, d.H);
        pctx.save();
        pctx.lineCap = 'round';
        pctx.lineJoin = 'round';
        pctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
      pulses.forEach(p => {
        if (p.delay > 0) return;
        const fadeIn = Math.min(1, p.age / 0.12);
        const fadeOut = Math.max(0, Math.min(1, (p.maxAge - p.age) / (p.maxAge * 0.35 + 0.001)));
        const A = p.a * fadeIn * fadeOut;
        if (A <= 0.01) return;
        const big = p.ln.length + p.len * 4 + 2000;
        const core = mixc(p.rgb, [255, 255, 255], light ? 0.6 : 0.85);
        COMET.forEach((c, i) => {
          const len = p.len * c.f;
          pctx.setLineDash([len, big]);
          pctx.lineDashOffset = p.dir > 0 ? len - p.s : -p.s;
          pctx.lineWidth = w * c.w * 1.15;
          pctx.strokeStyle = rgba(i >= 2 ? core : p.rgb, Math.min(1, c.a * 1.5) * A);
          pctx.save();
          pctx.translate(-w * 0.10, -w * 0.12);
          pctx.stroke(p.ln.path);
          pctx.restore();
        });
      });
        pctx.restore();
        if (STREAKS.pulseDim > 0 && colR > colL) {
          const edge = Math.min(0.05 * (colR - colL), 60);
          const grad = pctx.createLinearGradient(colL, 0, colR, 0);
          const dim = STREAKS.pulseDim;
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(edge / (colR - colL), 'rgba(0,0,0,' + dim + ')');
          grad.addColorStop(1 - edge / (colR - colL), 'rgba(0,0,0,' + dim + ')');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          pctx.save();
          pctx.globalCompositeOperation = 'destination-out';
          pctx.fillStyle = grad;
          pctx.fillRect(0, 0, d.W, d.H);
          pctx.restore();
        }
        fctx.save();
        fctx.setTransform(1, 0, 0, 1, 0, 0);
        fctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
        fctx.drawImage(pcv, 0, 0, flowCanvas.width, flowCanvas.height);
        fctx.restore();
      }
    }

    function tickFlow(now) {
      requestAnimationFrame(tickFlow);
      if (frozen || document.hidden) { lastFrame = now; return; }
      if (now - lastFrame < 32) return;                    // about 30 frames a second is plenty
      const dt = Math.min((now - lastFrame) / 1000, 0.1);
      lastFrame = now;

      // scrolling influences speed, but never reverses the light.
      scrollVel *= Math.exp(-dt / 0.45);

      const sv = clamp(scrollVel / 1000, -1, 1);
      const mul = clamp(1 + 2.6 * sv, 0.25, 3.6);

      flowClock += dt * mul;

      if (hoverRGB && document.querySelector('.drawer-overlay.open')) hoverRGB = null;
      const tRGB = hoverRGB || current.rgb;
      const tI = (hoverRGB ? Math.max(current.strength, 0.9) : current.strength) + 0.22 * Math.abs(sv);
      flowRGB = mixc(flowRGB, tRGB, 0.07);
      flowI += (tI - flowI) * 0.07;

      stepPulses(dt);
      drawFlow();
    }

    // test hooks: pause the flow at a chosen moment and trigger effects on demand
    wrapEl.__freeze = t => { frozen = true; flowClock = t; flowRGB = current.rgb.slice(); flowI = current.strength; drawFlow(); };
    wrapEl.__pour = (x, y, rgb) => pour(x, y, rgb, 1, 'pour');
    wrapEl.__surge = k => surge(k);
    wrapEl.__advance = dt => { stepPulses(dt); drawFlow(); };
    wrapEl.__scrollVel = v => { scrollVel = v; };
    wrapEl.__hover = rgb => { hoverRGB = rgb; };
    wrapEl.__debug = () => ({
      pulses: pulses.map(p => ({
        lane: geo.lanes.indexOf(p.ln),
        s: Math.round(p.s),
        dir: p.dir,
        delay: +p.delay.toFixed(2)
      })),
      lanes: geo.lanes.map(l => Math.round(l.length)),
      scrollVel: Math.round(scrollVel)
    });
    wrapEl.__pointAt = (lane, sv) => { const sm = geo.lanes[lane].samples; let q = sm[0]; for (const t of sm) { if (t.s <= sv) q = t; else break; } return [q.x, q.y]; };

    /* ---- wiring ---- */
    const lift = rgb => rgb.map(v => Math.min(255, v + (255 - v) * 0.12));
    let lastPointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, t: -1e9 };
    document.addEventListener('pointerdown', e => {
      lastPointer = { x: e.clientX, y: e.clientY, t: performance.now() };
    }, { capture: true, passive: true });
    // where a colour change "started": the click if there was one, otherwise the focused control
    function originPoint() {
      if (performance.now() - lastPointer.t < 900) return lastPointer;
      const a = document.activeElement;
      if (a && a !== document.body) {
        const r = a.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }
      return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    }

    function setTint(rgb) {
      const next = rgb ? lift(rgb) : STREAKS.color;
      const strength = rgb ? STREAKS.active : STREAKS.idle;
      const changed = keyOf(next, strength) !== keyOf(current.rgb, current.strength);
      show(next, strength);
      if (changed) { const o = originPoint(); pour(o.x, o.y, next, rgb ? 1 : 0.6, 'pour'); }
    }

    // scroll speed steers the light
    let sLastY = window.scrollY, sLastT = performance.now();
    window.addEventListener('scroll', () => {
      const t = performance.now(), y = window.scrollY;
      const v = (y - sLastY) / Math.max(8, t - sLastT) * 1000;
      scrollVel = scrollVel * 0.5 + v * 0.5;
      sLastY = y; sLastT = t;
    }, { passive: true });

    // hovering a project card previews its colour in the light and sends a pour along the nearest ribbon
    if (window.matchMedia('(hover: hover)').matches && !reduced) {
      let hoverCard = null, lastHoverPour = 0;
      document.addEventListener('pointerover', e => {
        const card = e.target.closest && e.target.closest('.project-card');
        if (!card || card === hoverCard || document.querySelector('.drawer-overlay.open')) return;
        hoverCard = card;
        const rgb = toRGB(card.style.getPropertyValue('--accent'));
        if (!rgb) return;
        hoverRGB = lift(rgb);
        const now = performance.now();
        if (now - lastHoverPour > 700) { lastHoverPour = now; pour(e.clientX, e.clientY, hoverRGB, 0.7, 'hover'); }
      }, { passive: true });
      document.addEventListener('pointerout', e => {
        if (!hoverCard) return;
        const to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.project-card');
        if (!to) { hoverCard = null; hoverRGB = null; }
      }, { passive: true });
    }

    // changing page: light rushes down the ribbons as the content fades, and again as the next page arrives
    if (!reduced) {
      let leaving = false;
      new MutationObserver(() => {
        const now = document.body.classList.contains('page-leaving');
        if (now && !leaving) surge('out');
        leaving = now;
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }

    // build a focus-area colour ahead of time (hover, idle) without showing it
    const warmFrom = e => {
      const t = e.target.closest && e.target.closest('.filter-btn, .rail-filter');
      if (!t) return;
      const rgb = toRGB(t.style.getPropertyValue('--pill-color') || t.style.getPropertyValue('--c'));
      if (rgb) baseFor(lift(rgb), STREAKS.active);
    };
    ['pointerover', 'focusin', 'touchstart'].forEach(ev => document.addEventListener(ev, warmFrom, { passive: true }));

    function warmPageColours() {
      document.querySelectorAll('#project-filters .filter-btn').forEach((b, i) => {
        const rgb = toRGB(b.style.getPropertyValue('--pill-color'));
        if (rgb) setTimeout(() => baseFor(lift(rgb), STREAKS.active), 2500 + i * 400);
      });
    }

    function setup() {
      geo = buildGeo();
      pulses.length = 0;
      lastDims = { W: geo.d.W, H: geo.d.H };
      clearBases();
      sizeFlow();
      show(current.rgb, current.strength, true);
      drawFlow();
    }
    setup();
    warmPageColours();
    if (STREAKS.flow && !reduced) { requestAnimationFrame(tickFlow);}

    // rebuild when the window really changes size, or the theme flips
    let rt = 0;
    const redo = force => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const d = dims();
        if (!force && lastDims && Math.abs(d.W - lastDims.W) < 40 && Math.abs(d.H - lastDims.H) < 120) return; // mobile URL-bar jitter
        setup();
        warmPageColours();
      }, 200);
    };
    window.addEventListener('resize', () => redo(false));
    new MutationObserver(() => redo(true)).observe(root, { attributes: true, attributeFilter: ['class'] });

    // gentle depth: the ribbons drift opposite to the mouse and the scroll
    if (!reduced && STREAKS.parallax) {
      let mx = 0, my = 0, sy = 0, ticking = false;
      const apply = () => {
        ticking = false;
        breath.style.setProperty('--sx', (-mx * STREAKS.parallax).toFixed(1) + 'px');
        breath.style.setProperty('--sy', (-my * STREAKS.parallax - sy).toFixed(1) + 'px');
      };
      const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(apply); } };
      window.addEventListener('pointermove', e => {
        mx = e.clientX / window.innerWidth - 0.5;
        my = e.clientY / window.innerHeight - 0.5;
        queue();
      }, { passive: true });
      window.addEventListener('scroll', () => { sy = Math.max(0, Math.min(window.scrollY * 0.05, window.innerHeight * 0.03 - STREAKS.parallax * 0.5 - 6)); queue(); }, { passive: true });
    }

    bindTintSources(setTint);
  }
})();