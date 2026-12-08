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

  /* ---------- kelp forest of skills: stalks are skill areas, floats are skills, seabed stones are projects ---------- */
  const cv = document.getElementById("net");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const AREAS = [
    ["Deep learning", "#b49bff", ["PyTorch", "TensorFlow", "U-Net family", "Transformers", "Bayesian NN", "LSTM"]],
    ["Computer vision", "#ff9fdc", ["Segmentation", "Downscaling", "Medical imaging"]],
    ["Machine learning", "#5ef2d6", ["scikit-learn", "XGBoost", "LightGBM", "Model fusion", "Uncertainty", "SHAP"]],
    ["Data analysis", "#8fd8ff", ["Python", "pandas", "SQL", "Statistics", "Visualisation", "Leakage audits"]],
    ["Geospatial", "#a6f08f", ["Earth Engine", "QGIS / ArcGIS", "GDAL / rasterio"]],
    ["Web development", "#ffd166", ["JavaScript", "React", "Node.js", "MongoDB", "PHP & MySQL"]],
  ];
  const PROJECTS = [
    ["Polyp segmentation", ["PyTorch", "U-Net family", "Segmentation", "Medical imaging", "Uncertainty", "Python", "Statistics"]],
    ["Urban heat thesis", ["PyTorch", "TensorFlow", "U-Net family", "Transformers", "Bayesian NN", "LSTM", "Downscaling", "scikit-learn", "XGBoost",
                           "LightGBM", "Model fusion", "Uncertainty", "SHAP", "Python", "pandas", "Statistics", "Visualisation", "Leakage audits",
                           "Earth Engine", "QGIS / ArcGIS", "GDAL / rasterio"]],
    ["FinAssist", ["JavaScript", "React", "Node.js", "MongoDB"]],
    ["Employee mgmt", ["JavaScript", "React", "Node.js", "MongoDB"]],
    ["Cycle tracker", ["PHP & MySQL", "SQL"]],
  ];
  const stalks = AREAS.map(([name, color, skills], i) => ({ name, color, i, skills: skills.map((s, j) => ({ name: s, j, color, x: 0, y: 0 })) }));
  const leaves = stalks.flatMap(s => s.skills.map(l => Object.assign(l, { stalk: s })));
  const stones = PROJECTS.map(([name, uses], i) => ({ name, i, uses: new Set(uses), x: 0, y: 0 }));

  let W = 0, H = 0;
  function sizeNet() {
    W = cv.offsetWidth; H = cv.offsetHeight;   // layout size, unaffected by the reveal transform
    cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  sizeNet();
  addEventListener("resize", sizeNet);
  new ResizeObserver(sizeNet).observe(cv);

  let hover = null, pinned = null;
  const focus = () => pinned || hover;
  const small = () => W < 560;

  // which skills and stones are lit by the current focus
  function litSets(F) {
    if (!F) return null;
    const L = new Set(), S = new Set();
    if (F.uses) { S.add(F); for (const l of leaves) if (F.uses.has(l.name)) L.add(l); }
    else if (F.skills) { for (const l of F.skills) L.add(l); for (const s of stones) if (F.skills.some(l => s.uses.has(l.name))) S.add(s); }
    else { L.add(F); for (const s of stones) if (s.uses.has(F.name)) S.add(s); }
    return { L, S };
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    const bed = H - (small() ? 70 : 78), top = 58, n = stalks.length, gap = W / n;
    const lit = litSets(focus());

    // seabed
    const sand = ctx.createLinearGradient(0, bed - 10, 0, H);
    sand.addColorStop(0, "rgba(120,110,80,0)"); sand.addColorStop(0.25, "rgba(110,98,70,.35)"); sand.addColorStop(1, "rgba(60,52,36,.55)");
    ctx.fillStyle = sand; ctx.fillRect(0, bed - 10, W, H - bed + 10);

    // stalks: a swaying curve from the seabed up, thicker at the base
    for (const s of stalks) {
      const step = (bed - top - 30) / 7.2, bx = gap * (s.i + 0.5), len = step * (s.skills.length + 1 + (s.i % 2) * 0.5);
      const sway = h => Math.sin(t / 1700 + s.i * 0.9 + h * 2.2) * 16 * h * h + Math.sin(t / 900 + s.i) * 3 * h;
      const pt = h => [bx + sway(h), bed - len * h];
      const on = !lit || lit.L.has(s.skills[0]) || s.skills.some(l => lit.L.has(l));
      ctx.globalAlpha = on ? 1 : 0.22;
      for (let seg = 0; seg < 24; seg++) {
        const [x0, y0] = pt(seg / 24), [x1, y1] = pt((seg + 1) / 24);
        ctx.strokeStyle = `rgb(${110 + seg * 2},${118 + seg * 2},${48 + seg})`; ctx.lineWidth = 5.5 - seg * 0.17; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      // holdfast at the base
      ctx.fillStyle = "rgba(90,86,48,.9)"; ctx.beginPath(); ctx.ellipse(bx, bed + 2, 11, 5, 0, 0, 6.29); ctx.fill();

      // blades with a float (one skill each), alternating sides, staggered between neighbouring stalks
      for (const l of s.skills) {
        const h = (step * (l.j + 0.6 + (s.i % 2) * 0.5)) / len, [x, y] = pt(h);
        const side = s.i === 0 ? 1 : s.i === stalks.length - 1 ? -1 : (l.j % 2 ? 1 : -1);   // outer stalks keep labels inside
        const ang = side * (0.5 + 0.15 * Math.sin(t / 800 + l.j + s.i)) - Math.PI / 2 * 0;
        const on2 = !lit || lit.L.has(l);
        ctx.globalAlpha = on2 ? 1 : 0.2;
        ctx.save(); ctx.translate(x, y); ctx.rotate(side > 0 ? -0.35 + 0.12 * Math.sin(t / 700 + l.j) : Math.PI + 0.35 - 0.12 * Math.sin(t / 700 + l.j));
        const blade = ctx.createLinearGradient(0, 0, 30, 0);
        blade.addColorStop(0, "rgba(150,150,60,.95)"); blade.addColorStop(1, "rgba(190,170,80,.35)");
        ctx.fillStyle = blade; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(14, -7, 30, -1); ctx.quadraticCurveTo(15, 5, 0, 0); ctx.fill();
        ctx.restore();
        l.x = x; l.y = y;
        const pulse = 0.8 + 0.2 * Math.sin(t / 650 + l.j + s.i), glowR = (lit && on2 ? 15 : 10) * pulse;
        const g = ctx.createRadialGradient(x, y, 0, x, y, glowR);
        g.addColorStop(0, "#ffffff"); g.addColorStop(0.25, l.color); g.addColorStop(1, l.color + "00");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, glowR, 0, 6.29); ctx.fill();
        if (!small() || (lit && on2)) {
          ctx.font = "12px Inter, sans-serif"; ctx.textAlign = side > 0 ? "left" : "right"; ctx.fillStyle = "rgba(230,242,250,.92)";
          ctx.fillText(l.name, x + side * 14, y + 4);
        }
      }
      // area name above the tip
      const [tx, ty] = pt(1);
      s.x = tx; s.y = ty;
      ctx.globalAlpha = on ? 1 : 0.3;
      ctx.font = `600 ${small() ? 11 : 13}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.fillStyle = s.color;
      const words = small() ? s.name.split(" ") : [s.name];
      words.forEach((w, wi) => ctx.fillText(w, tx, ty - 12 - (words.length - 1 - wi) * 13));
    }
    ctx.globalAlpha = 1;

    // seabed stones (projects), labels on two alternating rows so they never collide
    const sg = W / stones.length;
    for (const st of stones) {
      const x = sg * (st.i + 0.5), y = bed + 12, on = !lit || lit.S.has(st);
      st.x = x; st.y = y;
      ctx.globalAlpha = on ? 1 : 0.3;
      const rg = ctx.createRadialGradient(x - 5, y - 5, 2, x, y, 18);
      rg.addColorStop(0, lit && on ? "#fff3c4" : "#b8c2c8"); rg.addColorStop(1, lit && on ? "#b08a3a" : "#4c5a63");
      ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(x, y, 17, 10, 0, 0, 6.29); ctx.fill();
      if (lit && on) { ctx.strokeStyle = "rgba(255,209,102,.8)"; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.font = `${small() ? 11 : 12}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.fillStyle = "rgba(240,232,210,.95)";
      ctx.fillText(st.name, x, y + 27 + (st.i % 2) * (small() ? 14 : 0));
    }

    // bubbles rise from each lit stone to the skills it used
    if (lit) {
      for (const st of lit.S) for (const l of lit.L) {
        if (!st.uses.has(l.name)) continue;
        for (let b = 0; b < 3; b++) {
          const p = ((t / 2600 + b / 3 + (l.j + l.stalk.i) * 0.07) % 1);
          const x = st.x + (l.x - st.x) * p + Math.sin(t / 300 + b + p * 9) * 3, y = st.y + (l.y - st.y) * p;
          ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
          ctx.strokeStyle = "rgba(225,250,255,.9)"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(x, y, 2.2 + p * 1.6, 0, 6.29); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  let visible = false;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(cv);
  (function loop(t) { requestAnimationFrame(loop); if (!visible || document.hidden) return; draw(t); })(0);

  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  function pick(x, y) {
    let best = null, bd = 20 * 20;
    for (const o of [...leaves, ...stones]) { const d = (o.x - x) ** 2 + (o.y - y) ** 2; if (d < bd) { bd = d; best = o; } }
    if (best) return best;
    for (const s of stalks) if (Math.abs(s.x - x) < 46 && y > s.y - 40 && y < s.y + 6) return s;   // the area label at the tip
    return null;
  }
  cv.addEventListener("pointermove", e => { const [x, y] = at(e); hover = pick(x, y); cv.style.cursor = hover ? "pointer" : "default"; });
  cv.addEventListener("pointerleave", () => { hover = null; });
  cv.addEventListener("click", e => { const [x, y] = at(e); const p = pick(x, y); pinned = p && p !== pinned ? p : null; });
})();
