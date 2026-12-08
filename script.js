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

  /* ---------- lighthouse of skills: the beam sweeps across buoys, one per skill area ---------- */
  const host = document.getElementById("beacon");
  if (!host) return;
  const AREAS = [
    ["Deep learning", "#b49bff", ["PyTorch", "TensorFlow", "U-Net family", "Transformers", "Bayesian NN", "LSTM"]],
    ["Machine learning", "#5ef2d6", ["scikit-learn", "XGBoost", "LightGBM", "Model fusion", "Uncertainty", "SHAP"]],
    ["Data analysis", "#8fd8ff", ["Python", "pandas", "SQL", "Statistics", "Visualisation", "Leakage audits"]],
    ["Computer vision", "#ff9fdc", ["Segmentation", "Downscaling", "Medical imaging"]],
    ["Geospatial", "#a6f08f", ["Earth Engine", "QGIS / ArcGIS", "GDAL / rasterio"]],
    ["Web development", "#ffd166", ["JavaScript", "React", "Node.js", "MongoDB", "PHP & MySQL"]],
  ];
  const PROJECTS = [
    ["Polyp segmentation", ["PyTorch", "U-Net family", "Segmentation", "Medical imaging", "Uncertainty", "Python", "Statistics"]],
    ["Urban heat thesis", ["PyTorch", "TensorFlow", "U-Net family", "Transformers", "Bayesian NN", "LSTM", "Downscaling", "scikit-learn", "XGBoost",
                           "LightGBM", "Model fusion", "Uncertainty", "SHAP", "Python", "pandas", "Statistics", "Visualisation", "Leakage audits",
                           "Earth Engine", "QGIS / ArcGIS", "GDAL / rasterio"]],
    ["FinAssist", ["JavaScript", "React", "Node.js", "MongoDB"]],
    ["Employee management", ["JavaScript", "React", "Node.js", "MongoDB"]],
    ["Cycle tracker", ["PHP & MySQL", "SQL"]],
  ];
  const usedIn = AREAS.map(([, , sk]) => PROJECTS.filter(([, u]) => sk.some(s => u.includes(s))).map(([n]) => n));

  const W = 1100, H = 480, LX = 128, LY = 150;
  const spots = [[420, 300], [600, 262], [790, 300], [960, 272], [520, 400], [800, 410]];
  let k = 7; const rnd = () => (k = (k * 9301 + 49297) % 233280) / 233280;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="false">
    <defs><linearGradient id="bSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#030a16"/><stop offset="1" stop-color="#0d2340"/></linearGradient>
    <linearGradient id="bSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a2238"/><stop offset="1" stop-color="#020a14"/></linearGradient>
    <linearGradient id="bBeam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff6c8" stop-opacity=".75"/><stop offset=".6" stop-color="#fff6c8" stop-opacity=".18"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></linearGradient>
    <radialGradient id="bGlow"><stop offset="0" stop-color="#fff6c8"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#bSky)"/>`;
  for (let i = 0; i < 90; i++) s += `<circle cx="${(rnd() * W).toFixed(1)}" cy="${(rnd() * 220).toFixed(1)}" r="${(rnd() * 1.3 + .3).toFixed(2)}" fill="#fff" opacity="${(rnd() * .6 + .2).toFixed(2)}"/>`;
  s += `<circle cx="560" cy="64" r="24" fill="#f4f1e0" opacity=".9"/><circle cx="570" cy="58" r="22" fill="#081a2e"/>
    <rect y="230" width="${W}" height="${H - 230}" fill="url(#bSea)"/>`;
  for (let i = 0; i < 26; i++) { const y = 240 + i * 9 + rnd() * 6, x = rnd() * W; s += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + 30 + rnd() * 60).toFixed(1)}" y2="${y.toFixed(1)}" stroke="#7fb3d6" stroke-opacity=".18"/>`; }
  s += `<polygon class="beam" points="${LX},${LY} 1500,${LY - 95} 1500,${LY + 95}" fill="url(#bBeam)" style="transform-box:view-box;transform-origin:${LX}px ${LY}px"/>
    <path d="M40 ${H} L60 330 L110 300 L170 310 L215 350 L240 ${H}Z" fill="#050d18"/>
    <path d="M104 304 L112 168 L144 168 L152 304Z" fill="#e9e4d8"/><path d="M106 270 L150 270 L148 240 L108 240Z M109 212 L147 212 L146 190 L110 190Z" fill="#b7372f"/>
    <rect x="108" y="140" width="40" height="28" fill="#1b2a38"/><circle cx="${LX}" cy="${LY + 4}" r="40" fill="url(#bGlow)" opacity=".8"/><rect x="113" y="145" width="30" height="20" fill="#fff6c8"/>
    <path d="M104 140 L128 118 L152 140Z" fill="#1b2a38"/>`;
  AREAS.forEach(([n, c], i) => { const [x, y] = spots[i];
    s += `<g class="buoy" style="--c:${c}" tabindex="0" role="button" aria-label="${n}">
      <rect class="hit" x="${x - 70}" y="${y - 20}" width="140" height="84"/>
      <g class="bob"><line x1="${x}" y1="${y}" x2="${x}" y2="${y + 24}" stroke="#4c5f70" stroke-width="3"/>
      <path d="M${x - 14} ${y + 22} L${x + 14} ${y + 22} L${x + 10} ${y + 34} L${x - 10} ${y + 34}Z" fill="#7a2a24"/>
      <circle class="lamp" cx="${x}" cy="${y}" r="7"/></g><text x="${x}" y="${y + 56}" text-anchor="middle">${n}</text></g>`; });
  host.querySelector(".beacon-scene").innerHTML = s + "</svg>";
  host.querySelector(".beacon-tabs").innerHTML = AREAS.map(([n, c]) => `<button type="button" style="--c:${c}">${n}</button>`).join("");

  const beam = host.querySelector(".beam"), buoys = [...host.querySelectorAll(".buoy")], bobs = buoys.map(b => b.querySelector(".bob"));
  const tabs = [...host.querySelectorAll(".beacon-tabs button")];
  const h3 = host.querySelector(".beacon-panel h3"), skillsP = host.querySelector(".beacon-skills"), usedP = host.querySelector(".beacon-used");
  const ang = spots.map(([x, y]) => Math.atan2(y - LY, x - LX) * 180 / Math.PI);
  let a = ang[0], target = null, shown = -1, phase = 0, last = 0;
  function show(i) {
    if (i === shown) return; shown = i;
    buoys.forEach((b, j) => b.classList.toggle("lit", j === i));
    tabs.forEach((b, j) => b.classList.toggle("on", j === i));
    h3.textContent = AREAS[i][0]; h3.style.color = AREAS[i][1];
    skillsP.textContent = AREAS[i][2].join(" · ");
    usedP.textContent = "Used in: " + usedIn[i].join(", ");
  }
  show(0);
  const hold = i => { target = target === i ? null : i; if (target !== null) show(i); };
  buoys.forEach((b, i) => {
    b.addEventListener("click", () => hold(i));
    b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hold(i); } });
  });
  tabs.forEach((b, i) => b.addEventListener("click", () => { target = i; show(i); }));

  let seen = false;
  new IntersectionObserver(es => { seen = es[0].isIntersecting; }).observe(host);
  (function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(50, now - last); last = now;
    if (!seen || document.hidden) return;
    if (target === null) { phase += dt / 1000; a = 22 + Math.sin(phase * 0.45) * 15; }
    else a += (ang[target] - a) * Math.min(1, dt / 160);
    beam.style.transform = `rotate(${a.toFixed(2)}deg)`;
    bobs.forEach((g, i) => g.setAttribute("transform", `translate(0 ${(Math.sin(now / 700 + i * 1.3) * 2.5).toFixed(2)})`));
    if (target === null) {
      let best = -1, bd = 3.5;
      ang.forEach((g, i) => { const d = Math.abs(g - a); if (d < bd) { bd = d; best = i; } });
      if (best >= 0) show(best);
    }
  })(0);
})();
