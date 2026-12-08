(() => {
  const sea = document.getElementById("sea");
  const depthEl = document.getElementById("depth");
  const zoneEl = document.getElementById("zone");
  const fill = document.querySelector(".gauge-fill");
  const dot = document.querySelector(".gauge-dot");
  const rays = document.getElementById("rays");
  const sections = [...document.querySelectorAll(".zone")];
  const navLinks = [...document.querySelectorAll("#dive-nav a")];

  // water colour from the surface down to the trench
  const stops = [
    [0.00, [26, 160, 178]],
    [0.08, [16, 126, 160]],
    [0.20, [10, 88, 128]],
    [0.38, [6, 52, 90]],
    [0.58, [3, 28, 56]],
    [0.80, [2, 13, 30]],
    [1.00, [1, 6, 14]],
  ];
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  function colourAt(f) {
    for (let i = 1; i < stops.length; i++) {
      if (f <= stops[i][0]) {
        const [f0, c0] = stops[i - 1], [f1, c1] = stops[i];
        return mix(c0, c1, (f - f0) / (f1 - f0));
      }
    }
    return stops[stops.length - 1][1];
  }

  // depth follows the sections: each section's top maps to its data-depth
  function depthAt(y) {
    const marks = sections.map(s => [s.offsetTop - innerHeight * 0.35, +s.dataset.depth]);
    marks[0][0] = 0;
    if (y <= marks[0][0]) return 0;
    for (let i = 1; i < marks.length; i++) {
      if (y < marks[i][0]) {
        const [y0, d0] = marks[i - 1], [y1, d1] = marks[i];
        return d0 + (d1 - d0) * (y - y0) / (y1 - y0);
      }
    }
    return +sections[sections.length - 1].dataset.depth;
  }



  function fraction() {
    const max = document.documentElement.scrollHeight - innerHeight;
    return Math.min(Math.max(scrollY / max, 0), 1);
  }

  function onScroll() {
    const f = fraction();
    const [r, g, b] = colourAt(f);
    const lift = Math.max(0, 0.3 - f) / 0.3;               // light from above, strongest near the surface
    const hi = mix([r, g, b], [235, 240, 190], 0.12 + 0.4 * lift);
    const lo = [r, g, b].map(v => Math.round(v * 0.55));
    sea.style.background = `linear-gradient(180deg, rgb(${hi}) 0%, rgb(${r},${g},${b}) 50%, rgb(${lo}) 100%)`;
    rays.style.opacity = Math.max(0, 1 - f * 3.2).toFixed(3);
    document.documentElement.style.setProperty("--glow", Math.min(1, f * 1.6).toFixed(3));

    depthEl.textContent = Math.round(depthAt(scrollY)).toLocaleString("en-US");
    fill.style.height = `${f * 100}%`;
    dot.style.top = `${f * 100}%`;

    let current = sections[0];
    for (const s of sections) if (s.offsetTop - innerHeight * 0.5 <= scrollY) current = s;
    zoneEl.textContent = current.dataset.zone || "Surface";
    navLinks.forEach(a => a.classList.toggle("active", a.getAttribute("href") === `#${current.id}`));

  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  // reveal cards as they come into view
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("in");
      setTimeout(() => { e.target.style.transitionDelay = ""; }, 1400);   // so hover tilt responds at once
      e.target.querySelectorAll("[data-count]").forEach(countUp);
      if (e.target.matches("[data-count]")) countUp(e.target);
      io.unobserve(e.target);
    }
  }, { threshold: 0.15 });
  document.querySelectorAll(".reveal").forEach((el, i) => {
    el.style.transitionDelay = `${(i % 3) * 0.08}s`;
    io.observe(el);
  });

  function countUp(el) {
    if (el.dataset.done) return;
    el.dataset.done = 1;
    const target = +el.dataset.count, suffix = el.dataset.suffix || "", t0 = performance.now();
    const step = t => {
      const p = Math.min(1, (t - t0) / 1400);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }


  // depth parallax: bigger (closer) creatures drift faster than small, distant ones
  const creatures = [...document.querySelectorAll(".life .cr")].map(el => {
    const w = parseFloat(el.style.width) || el.getBoundingClientRect().width || 60;
    return { el, k: Math.min(0.16, 0.04 + w / 1400), sec: el.closest(".zone") || el.parentElement };
  });
  let ticking = false;
  function parallax() {
    ticking = false;
    const mid = innerHeight / 2;
    for (const c of creatures) {
      const r = c.sec.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) continue;
      c.el.style.translate = `0 ${((r.top + r.height / 2 - mid) * -c.k).toFixed(1)}px`;
    }
  }
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(parallax); } }, { passive: true });
  parallax();

  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  // cards and stat tiles tilt toward the pointer, with a highlight that follows it
  document.querySelectorAll(".card, .stats div").forEach(el => {
    el.addEventListener("pointermove", e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--ry", `${((x - 0.5) * 12).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - y) * 10).toFixed(2)}deg`);
      el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    });
    el.addEventListener("pointerleave", () => {
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    });
  });

  // the hero text leans gently toward the pointer
  const hero = document.querySelector(".hero"), heroInner = document.querySelector(".hero-inner");
  hero.addEventListener("pointermove", e => {
    const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
    heroInner.style.setProperty("--hy", `${(x * 7).toFixed(2)}deg`);
    heroInner.style.setProperty("--hx", `${(-y * 5).toFixed(2)}deg`);
  });
  hero.addEventListener("pointerleave", () => {
    heroInner.style.setProperty("--hy", "0deg");
    heroInner.style.setProperty("--hx", "0deg");
  });

})();

/* ================= ocean features ================= */
(() => {
  "use strict";
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const depthFrac = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    return Math.min(Math.max(scrollY / Math.max(max, 1), 0), 1);
  };

  /* ---------- marine snow, glowing plankton and rising bubbles ---------- */
  const snow = document.getElementById("snow");
  if (snow) {
    const ctx = snow.getContext("2d");
    let W = 0, H = 0, parts = [], bubbles = [], lastY = scrollY, nextStream = 0;
    const count = () => (innerWidth < 720 ? 55 : 120);
    function size() {
      W = innerWidth; H = innerHeight;
      snow.width = W * DPR; snow.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    function make(y) {
      const z = Math.random();                       // 0 far, 1 near: near specks are bigger, faster, and move more with scroll
      return { x: Math.random() * W, y: y ?? Math.random() * H, z, r: 0.5 + z * 2.1,
               vy: 0.12 + z * 0.35, sway: Math.random() * 6.28, glow: Math.random() < 0.45, tw: Math.random() * 6.28 };
    }
    function stream() {
      const x = W * (0.1 + Math.random() * 0.8), n = 6 + (Math.random() * 7 | 0);
      for (let i = 0; i < n; i++)
        bubbles.push({ x: x + (Math.random() - .5) * 14, y: H + 20 + i * (16 + Math.random() * 18), r: 1.5 + Math.random() * 4,
                       vy: 0.9 + Math.random() * 0.9, ph: Math.random() * 6.28 });
    }
    size(); parts = Array.from({ length: count() }, () => make());
    addEventListener("resize", () => { size(); parts = Array.from({ length: count() }, () => make()); });

    function frame(t) {
      requestAnimationFrame(frame);
      if (document.hidden) return;
      const f = depthFrac(), dy = scrollY - lastY; lastY = scrollY;
      ctx.clearRect(0, 0, W, H);
      const deep = Math.min(1, Math.max(0, (f - 0.15) / 0.5));      // plankton glow grows with depth
      for (const p of parts) {
        p.y += p.vy - dy * (0.15 + p.z * 0.55);                    // parallax: near specks rush past when scrolling
        p.x += Math.sin(t / 1600 + p.sway) * 0.15 * (0.4 + p.z);
        if (p.y > H + 8) Object.assign(p, make(-8));
        if (p.y < -8) Object.assign(p, make(H + 8));
        const blur = 1 - p.z;                                       // far specks are soft and dim
        if (p.glow && deep > 0.02) {
          const tw = 0.55 + 0.45 * Math.sin(t / 700 + p.tw);
          const a = deep * tw * (0.35 + p.z * 0.65);
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.4);
          g.addColorStop(0, `rgba(170,255,240,${a})`); g.addColorStop(0.35, `rgba(94,242,214,${a * 0.45})`); g.addColorStop(1, "rgba(94,242,214,0)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.4, 0, 6.29); ctx.fill();
        }
        ctx.fillStyle = `rgba(235,248,255,${(0.18 + p.z * 0.42) * (1 - deep * 0.4) * (1 - blur * 0.3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (p.glow ? 0.7 : 1), 0, 6.29); ctx.fill();
      }
      // bubble streams, only in the bright upper water
      if (f < 0.4 && t > nextStream) { stream(); nextStream = t + 2600 + Math.random() * 4200; }
      ctx.lineWidth = 1;
      bubbles = bubbles.filter(b => b.y > -20);
      for (const b of bubbles) {
        b.y -= b.vy + dy * 0.3; b.vy *= 1.002; b.x += Math.sin(t / 260 + b.ph) * 0.45;
        const a = 0.55 * Math.max(0, 1 - f * 2.2);
        ctx.strokeStyle = `rgba(235,252,255,${a})`; ctx.fillStyle = `rgba(200,245,255,${a * 0.15})`;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.fill(); ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${a * 1.2})`;
        ctx.beginPath(); ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.28, 0, 6.29); ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  }

  /* ---------- lantern sinks down the rope; lifebuoy appears below the surface ---------- */
  const rope = document.querySelector(".rope"), lantern = document.querySelector(".lantern");
  const buoy = document.getElementById("buoy"), hero = document.getElementById("surface");
  function onScroll() {
    if (rope && lantern) {
      const r = rope.getBoundingClientRect();
      const k = Math.min(1, Math.max(0, (innerHeight * 0.55 - r.top) / r.height));
      lantern.style.top = `${(k * 100).toFixed(2)}%`;
    }
    if (buoy && hero) buoy.classList.toggle("on", scrollY > hero.offsetHeight * 0.7);
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  /* ---------- bioluminescent skills network ---------- */
  const cv = document.getElementById("net");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const HUB = { "Deep learning": "#9b7bff", "Machine learning": "#5ef2d6", "Data analysis": "#7fd4ff",
                "Computer vision": "#ff8fd8", "Web development": "#ffd166", "Geospatial": "#8cf08a", "Projects": "#ffffff" };
  const leaves = {
    "Deep learning": ["PyTorch", "TensorFlow", "U-Net family", "Transformers", "Bayesian NN", "LSTM"],
    "Machine learning": ["scikit-learn", "XGBoost", "LightGBM", "Model fusion", "Uncertainty", "SHAP"],
    "Data analysis": ["Python", "pandas", "SQL", "Statistics", "Visualisation", "Leakage audits"],
    "Computer vision": ["Segmentation", "Downscaling", "Medical imaging"],
    "Web development": ["JavaScript", "React", "Node.js", "MongoDB", "PHP & MySQL"],
    "Geospatial": ["Earth Engine", "QGIS / ArcGIS", "GDAL / rasterio"],
    "Projects": ["Polyp segmentation", "Urban heat thesis", "FinAssist", "Employee mgmt"],
  };
  const extra = [
    ["Python", "PyTorch"], ["Python", "scikit-learn"], ["Python", "pandas"], ["U-Net family", "Segmentation"],
    ["Deep learning", "Computer vision"], ["Machine learning", "Data analysis"], ["Uncertainty", "Bayesian NN"],
    ["Polyp segmentation", "Medical imaging"], ["Polyp segmentation", "U-Net family"], ["Polyp segmentation", "Uncertainty"],
    ["Urban heat thesis", "Downscaling"], ["Urban heat thesis", "Earth Engine"], ["Urban heat thesis", "XGBoost"], ["Urban heat thesis", "SHAP"],
    ["Urban heat thesis", "Statistics"], ["FinAssist", "React"], ["FinAssist", "Node.js"], ["FinAssist", "MongoDB"],
    ["Employee mgmt", "React"], ["Employee mgmt", "Node.js"], ["Geospatial", "Data analysis"], ["JavaScript", "React"],
    ["Leakage audits", "Statistics"], ["Downscaling", "Geospatial"],
  ];
  const nodes = [], byName = {}, edges = [];
  const add = (name, hub, isHub) => { const n = { name, hub, isHub, x: 0, y: 0, vx: 0, vy: 0, ph: Math.random() * 6.28, pinned: false };
                                       nodes.push(n); byName[name] = n; return n; };
  for (const h in leaves) { add(h, h, true); for (const l of leaves[h]) { add(l, h, false); edges.push([h, l]); } }
  for (const [a, b] of extra) if (byName[a] && byName[b]) edges.push([a, b]);
  const E = edges.map(([a, b]) => [byName[a], byName[b]]);
  const nbr = new Map(nodes.map(n => [n, new Set()]));
  for (const [a, b] of E) { nbr.get(a).add(b); nbr.get(b).add(a); }

  let W = 0, H = 0;
  function sizeNet() {
    const r = cv.getBoundingClientRect(); W = r.width; H = r.height;
    cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  sizeNet();
  const hubs = nodes.filter(n => n.isHub);
  addEventListener("resize", sizeNet);

  let hover = null, pinned = null, drag = null, moved = false;
  const focus = () => drag || pinned || hover;
  const rad = n => (n.isHub ? 9 : 5);

  // planned layout: Projects in the centre, skill areas on a ring, each area's skills fanned around it
  function layout() {
    const cx = W / 2, cy = H / 2, P = byName["Projects"], ring = hubs.filter(h => h !== P), s = Math.min(W, H);
    ring.forEach((h, i) => { const a = -Math.PI / 2 + (i / ring.length) * Math.PI * 2; h.ang = a;
                             h.hx = cx + Math.cos(a) * W * 0.3; h.hy = cy + Math.sin(a) * H * 0.27; });
    P.hx = cx; P.hy = cy;
    for (const h of hubs) {
      const ls = leaves[h.name].map(n => byName[n]), R = h === P ? s * 0.14 : s * 0.12;
      ls.forEach((n, j) => {
        const a = h === P ? (j / ls.length) * Math.PI * 2 + 0.4
                          : h.ang + (j - (ls.length - 1) / 2) * ((Math.abs(Math.sin(h.ang)) > 0.9 ? 2.1 : 3.4) / Math.max(ls.length - 1, 1));
        const st = 1 + 0.38 * (j % 2);   // stagger alternate leaves so their labels do not collide
        n.hx = h.hx + Math.cos(a) * R * st; n.hy = h.hy + Math.sin(a) * R * st;
      });
    }
    for (const n of nodes) { n.hx = Math.min(W - 58, Math.max(58, n.hx)); n.hy = Math.min(H - 66, Math.max(36, n.hy)); }
  }
  layout();
  nodes.forEach(n => { n.x = W / 2 + (Math.random() - .5) * 40; n.y = H / 2 + (Math.random() - .5) * 40; });   // bloom outward on first view
  addEventListener("resize", layout);

  function physics() {
    for (const n of nodes) {
      if (n === drag) { n.vx = n.vy = 0; continue; }
      n.vx = (n.vx + (n.hx - n.x) * 0.018) * 0.84; n.vy = (n.vy + (n.hy - n.y) * 0.018) * 0.84;
      n.x += n.vx; n.y += n.vy;
    }
  }
  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    const F = focus(), lit = F ? new Set([F, ...nbr.get(F)]) : null;
    for (const [a, b] of E) {
      const on = F && (a === F || b === F);
      const ax = a.x + Math.sin(t / 1300 + a.ph) * 2, ay = a.y + Math.cos(t / 1500 + a.ph) * 2;
      const bx = b.x + Math.sin(t / 1300 + b.ph) * 2, by = b.y + Math.cos(t / 1500 + b.ph) * 2;
      ctx.strokeStyle = on ? HUB[(a === F ? b : a).hub] : `rgba(170,200,255,${F ? 0.05 : 0.16})`;
      ctx.globalAlpha = on ? 0.85 : 1; ctx.lineWidth = on ? 1.6 : 1;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2 + (ay - by) * 0.08, (ay + by) / 2 + (bx - ax) * 0.08, bx, by); ctx.stroke();
      if (on) {                                                    // a spark travels along each lit thread
        const s = (t / 1100 + a.ph) % 1, from = a === F ? [ax, ay] : [bx, by], to = a === F ? [bx, by] : [ax, ay];
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s, 2, 0, 6.29); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    for (const n of nodes) {
      const x = n.x + Math.sin(t / 1300 + n.ph) * 2, y = n.y + Math.cos(t / 1500 + n.ph) * 2;
      const dim = lit && !lit.has(n), c = HUB[n.hub], pulse = 0.75 + 0.25 * Math.sin(t / 600 + n.ph), r = rad(n);
      ctx.globalAlpha = dim ? 0.18 : 1;
      const R = n.isHub ? r * 3 : r * 3.6; const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, c); g.addColorStop(0.3, c + "88"); g.addColorStop(1, c + "00");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * pulse, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 6.29); ctx.fill();
      ctx.font = n.isHub ? "600 13px Inter, sans-serif" : "12px Inter, sans-serif";
      ctx.fillStyle = n.isHub ? "#ffffff" : "rgba(225,238,250,.88)"; ctx.textAlign = "center";
      if (!(n.isHub || W >= 560 || (lit && lit.has(n)))) continue;   // small screens: tap an area to see its skills
      const below = !n.isHub && n.hy > byName[n.hub].hy + 4;
      ctx.fillText(n.name, x, below ? y + r + 17 : y - r - 9);
    }
    ctx.globalAlpha = 1;
  }

  let visible = false;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(cv);
  (function loop(t) { requestAnimationFrame(loop); if (!visible || document.hidden) return; physics(); draw(t); })(0);

  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const pick = (x, y) => { let best = null, bd = 22 * 22; for (const n of nodes) { const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; best = n; } } return best; };
  cv.addEventListener("pointermove", e => {
    const [x, y] = at(e);
    if (drag) { drag.x = x; drag.y = y; moved = true; return; }
    hover = pick(x, y); cv.style.cursor = hover ? "pointer" : "grab";
  });
  cv.addEventListener("pointerdown", e => { const [x, y] = at(e); drag = pick(x, y); moved = false; if (drag) { cv.setPointerCapture(e.pointerId); cv.classList.add("dragging"); } });
  cv.addEventListener("pointerup", () => {
    if (drag && moved) { drag.hx = drag.x; drag.hy = drag.y; }
    if (drag && !moved) pinned = pinned === drag ? null : drag;
    else if (!drag) pinned = null;
    drag = null; cv.classList.remove("dragging");
  });
  cv.addEventListener("pointerleave", () => { hover = null; });
})();

