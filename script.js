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

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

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

  if (reduce) return;

  // depth parallax: bigger (closer) creatures drift faster than small, distant ones
  const creatures = [...document.querySelectorAll(".life .cr")].map(el => {
    const w = parseFloat(el.style.width) || el.getBoundingClientRect().width || 60;
    return { el, k: Math.min(0.45, 0.06 + w / 600), sec: el.closest(".zone") || el.parentElement };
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
