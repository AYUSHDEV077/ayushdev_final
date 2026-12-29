/* One sphere, drawn on a canvas, that follows the page.
   Every [data-orb] element marks a stop, and the value says what the sphere is there:
   flood (the yellow hero, seen from very close), star, qubit, meter, or term (whatever the terminal asks for).
   Between two stops it shrinks to a dot, flies across, and grows again. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const canvas = $("#orb"), ctx = canvas.getContext("2d"), root = document.documentElement;
  if (!ctx) { root.classList.remove("booting"); return; }
  root.classList.add("js");

  const SUN = "#F3E600", INK = "#000", BONE = "#F4F0DC", RED = "#FF2E44";
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);
  const part = (t, a, b) => ease(clamp((t - a) / (b - a), 0, 1));

  let W = 0, H = 0, queued = false, last = 0;
  const hero = $(".hero");
  const stops = [...document.querySelectorAll("[data-orb]")].map((el) => ({ el, kind: el.dataset.orb }));

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ---------- where the sphere is, and what it is ---------- */
  const DOT = 7;
  const shown = { star: 1, qubit: 0, meter: 0 }; // the terminal's sphere
  let wanted = "star";

  function locate() {
    const max = root.scrollHeight - innerHeight, y0 = scrollY;
    let prev = 0;
    const at = stops.slice(1).map(({ el, kind }) => {
      const b = el.getBoundingClientRect(), y = b.top + b.height / 2;
      const s = Math.max(prev + 1, clamp(y0 + y - innerHeight / 2, 0, max));
      prev = s;
      return { kind, x: b.left + b.width / 2, y, r: b.width / 2, s };
    });
    const mix = { flood: 0, star: 0, qubit: 0, meter: 0, dot: 0 };
    const add = (kind, n) => { if (kind === "term") for (const k in shown) mix[k] += shown[k] * n; else mix[kind] += n; };

    // the hero: a disc big enough to cover it, which lifts away and shrinks into the star
    const end = hero.offsetHeight, first = at[0];
    if (y0 < first.s) {
      if (still.matches) { if (y0 < end * 0.6) return null; add(first.kind, 1); return { ...first, mix }; }
      const edge = Math.max(0, end - y0), k = Math.max(edge / 2, W * 0.6);
      const t = part(y0, end, first.s);
      mix.flood = 1 - t; mix[first.kind] = t;
      return { x: lerp(W / 2, first.x, t), y: lerp(edge - k + 2, first.y, t), r: lerp(Math.hypot(k, W / 2) + 2, first.r, t), mix };
    }
    let i = 0;
    while (i < at.length - 2 && y0 > at[i + 1].s) i++;
    const a = at[i], b = at[i + 1], u = clamp((y0 - a.s) / (b.s - a.s), 0, 1);
    if (still.matches) { const c = u < 0.5 ? a : b; add(c.kind, 1); return { ...c, mix }; }
    const gone = part(u, 0.32, 0.47), back = part(u, 0.62, 0.8), fly = part(u, 0.42, 0.68);
    mix.dot = gone * (1 - back);
    add(u < 0.55 ? a.kind : b.kind, 1 - mix.dot);
    return { x: lerp(a.x, b.x, fly), y: lerp(a.y, b.y, fly), r: u < 0.55 ? lerp(a.r, DOT, gone) : lerp(DOT, b.r, back), mix };
  }

  /* ---------- a planet crossing a star ----------
     Sizes are HAT-P-7 b's: planet radius 0.0775 of the star's, crossing 0.49 from the centre. */
  const RP = 0.0775, B = 0.49, U1 = 0.31, U2 = 0.30, SPAN = 1.7;
  const TOTAL = Math.PI * (1 - U1 / 3 - U2 / 6);
  function brightness(px) {
    let blocked = 0; const n = 24, cell = (2 * RP / n) ** 2;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const dx = ((i + 0.5) / n * 2 - 1) * RP, dy = ((j + 0.5) / n * 2 - 1) * RP;
      if (dx * dx + dy * dy > RP * RP) continue;
      const d2 = (px + dx) ** 2 + (B + dy) ** 2;
      if (d2 >= 1) continue;
      const m = 1 - Math.sqrt(1 - d2);
      blocked += (1 - U1 * m - U2 * m * m) * cell;
    }
    return 1 - blocked / TOTAL;
  }
  const planet = { x: -0.6 * SPAN, playing: !still.matches };
  const slider = $("#planet"), playBtn = $("#play"), curve = $(".curve"), fluxOut = $("#flux");
  let curveW = 0;
  const curveX = (px) => (px / SPAN + 1) / 2 * curveW;
  const curveY = (f) => 10 + (1 - f) / 0.0074 * 70;
  function drawCurve() {
    curveW = curve.clientWidth; if (!curveW) return;
    let d = "";
    for (let i = 0; i <= 240; i++) { const px = (i / 120 - 1) * SPAN; d += `${i ? "L" : "M"}${curveX(px).toFixed(1)} ${curveY(brightness(px)).toFixed(1)}`; }
    curve.innerHTML = `<path d="M0 10H${curveW}" stroke="#4A4738" fill="none"/><path d="${d}" stroke="${BONE}" stroke-width="2" fill="none"/><circle r="8" fill="${SUN}"/>`;
    showPlanet();
  }
  function showPlanet() {
    const f = brightness(planet.x), dot = curve.querySelector("circle");
    if (dot) { dot.setAttribute("cx", curveX(planet.x)); dot.setAttribute("cy", curveY(f)); }
    fluxOut.textContent = (f * 100).toFixed(2) + "%";
    slider.value = planet.x / SPAN * 100;
  }
  function setPlaying(on) { planet.playing = on; playBtn.textContent = on ? "Pause" : "Play"; draw(); }
  slider.addEventListener("input", () => { planet.x = slider.value / 100 * SPAN; if (planet.playing) setPlaying(false); showPlanet(); draw(); });
  playBtn.addEventListener("click", () => setPlaying(!planet.playing));

  /* ---------- a qubit: each gate is a half turn of the arrow around its own axis ---------- */
  const S = Math.SQRT1_2;
  const AXES = { H: [S, 0, S], X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] };
  const qubit = { v: [0, 0, 1], from: [0, 0, 1], axis: null, t: 1, queue: [], next: [0, 0, 1] };
  function turn(v, k, ang) {
    const c = Math.cos(ang), s = Math.sin(ang), dot = v[0] * k[0] + v[1] * k[1] + v[2] * k[2];
    const cr = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
    return v.map((n, i) => n * c + cr[i] * s + k[i] * dot * (1 - c));
  }
  const chance = (v) => Math.round((1 + v[2]) * 50);
  function showQubit(v) { const p = chance(v); $("#p0").textContent = p + "%"; $("#p1").textContent = 100 - p + "%"; }
  function nextGate() {
    if (qubit.t < 1 || !qubit.queue.length) return;
    qubit.from = qubit.v; qubit.axis = AXES[qubit.queue.shift()]; qubit.t = 0;
    showQubit(turn(qubit.from, qubit.axis, Math.PI));
    if (still.matches) { qubit.v = turn(qubit.from, qubit.axis, Math.PI); qubit.t = 1; nextGate(); }
  }
  function gate(name) { // returns the chance of measuring 0 once the turn is done, or null if it can't be applied
    if (name === "reset") { Object.assign(qubit, { v: [0, 0, 1], t: 1, queue: [], next: [0, 0, 1] }); showQubit(qubit.v); draw(); return 100; }
    if (!AXES[name] || qubit.queue.length > 5) return null;
    qubit.next = turn(qubit.next, AXES[name], Math.PI);
    qubit.queue.push(name); nextGate(); draw();
    return chance(qubit.next);
  }
  document.querySelectorAll("[data-gate]").forEach((b) => b.addEventListener("click", () => gate(b.dataset.gate)));

  /* ---------- an electricity meter, with EcoGrid's own rules:
     8 rupees per kWh, 10 points for each kWh under 100 ---------- */
  const usage = $("#usage"); let kwh = +usage.value;
  function meter(n) {
    kwh = clamp(Math.round(n), 0, 200); usage.value = kwh;
    const bill = "₹" + (kwh * 8).toLocaleString("en-IN"), points = Math.max(0, 100 - kwh) * 10;
    $("#kwh").textContent = kwh; $("#bill").textContent = bill; $("#points").textContent = points;
    draw(); return { kwh, bill, points };
  }
  usage.addEventListener("input", () => meter(+usage.value));

  /* ---------- drawing ---------- */
  const ripples = [];
  function disc(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }

  function body(x, y, r, m) {
    const ring = m.meter, solid = 1 - m.qubit * 0.84;
    const lit = m.star;
    const glow = lit * 0.5 + m.dot * 0.7 + m.qubit * 0.12;
    if (glow > 0.01) {
      const reach = r * 1.55 + m.dot * 26, h = ctx.createRadialGradient(x, y, r * 0.9, x, y, reach);
      h.addColorStop(0, `rgba(243,230,0,${glow})`); h.addColorStop(0.35, `rgba(243,200,0,${glow * 0.28})`); h.addColorStop(1, "rgba(243,180,0,0)");
      ctx.fillStyle = h; disc(x, y, reach); ctx.fill();
    }
    let fill = SUN;
    if (lit > 0.01) {
      const tone = (c) => `rgb(${c.map((n, i) => Math.round(lerp([243, 230, 0][i], n, lit))).join()})`;
      fill = ctx.createRadialGradient(x, y, r * 0.05, x, y, r);
      fill.addColorStop(0, tone([255, 252, 190])); fill.addColorStop(0.5, tone([247, 236, 30])); fill.addColorStop(0.88, tone([236, 206, 0])); fill.addColorStop(1, tone([214, 150, 0]));
    }
    ctx.fillStyle = fill; ctx.globalAlpha = solid;
    if (ring < 0.01) { disc(x, y, r); ctx.fill(); ctx.globalAlpha = 1; return; }

    // opens into a ring that empties down to the reading
    const inner = r * 0.76 * ring, start = -Math.PI / 2, full = Math.PI * 2 - 0.0001;
    const arc = (a0, a1) => { ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.arc(x, y, inner, a1, a0, true); ctx.closePath(); ctx.fill(); };
    ctx.globalAlpha = ring; ctx.fillStyle = "#2B2A20"; arc(0, full);
    ctx.globalAlpha = solid; ctx.fillStyle = fill;
    const sweep = Math.min(full, Math.PI * 2 * lerp(1, kwh / 200, ring));
    if (sweep > 0.001) arc(start, start + sweep);
    ctx.globalAlpha = ring;
    if (kwh > 100) { ctx.fillStyle = RED; arc(Math.PI / 2, start + Math.PI * kwh / 100 - 0.0001); }
    ctx.fillStyle = BONE; ctx.fillRect(x - 1, y + inner - 6, 2, r - inner + 14);
    ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.font = "500 15px Archivo, sans-serif"; ctx.fillText("100 kWh", x, y + r + 12);
    ctx.fillStyle = SUN; ctx.textBaseline = "alphabetic"; ctx.font = `800 ${r * 0.5}px Anybody, sans-serif`; ctx.fillText(kwh, x, y + r * 0.13);
    ctx.fillStyle = BONE; ctx.font = `500 ${Math.max(13, r * 0.1)}px Archivo, sans-serif`; ctx.fillText("kWh", x, y + r * 0.34);
    ctx.globalAlpha = 1;
  }

  const YAW = -0.6, TILT = 0.3;
  function project(v) { // z is up; the third number is how close the point is to you
    const a = v[0] * Math.cos(YAW) - v[1] * Math.sin(YAW), d = v[0] * Math.sin(YAW) + v[1] * Math.cos(YAW);
    return [a, -v[2] * Math.cos(TILT) - d * Math.sin(TILT), -d * Math.cos(TILT) + v[2] * Math.sin(TILT)];
  }
  function wire(x, y, r, fn, alpha) {
    const pts = []; for (let i = 0; i <= 72; i++) pts.push(project(fn(i / 72 * Math.PI * 2)));
    for (const front of [false, true]) {
      ctx.globalAlpha = alpha * (front ? 0.95 : 0.35); ctx.beginPath();
      for (let i = 0; i < 72; i++) if ((pts[i][2] + pts[i + 1][2] >= 0) === front) { ctx.moveTo(x + pts[i][0] * r, y + pts[i][1] * r); ctx.lineTo(x + pts[i + 1][0] * r, y + pts[i + 1][1] * r); }
      ctx.stroke();
    }
  }
  function sphere(x, y, r, alpha) {
    ctx.strokeStyle = SUN; ctx.lineWidth = 1.5; ctx.lineCap = "round";
    ctx.globalAlpha = alpha; disc(x, y, r); ctx.stroke();
    wire(x, y, r, (a) => [Math.cos(a), Math.sin(a), 0], alpha);
    wire(x, y, r, (a) => [Math.cos(a), 0, Math.sin(a)], alpha);
    const n = project([0, 0, 1]), s = project([0, 0, -1]);
    ctx.globalAlpha = alpha * 0.4; ctx.beginPath(); ctx.moveTo(x + n[0] * r, y + n[1] * r); ctx.lineTo(x + s[0] * r, y + s[1] * r); ctx.stroke();
    ctx.globalAlpha = alpha; ctx.strokeStyle = ctx.fillStyle = BONE;
    ctx.font = "600 17px JetBrains Mono, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("0", x, y - r - 16); ctx.fillText("1", x, y + r + 17);
    const p = project(qubit.v), ex = x + p[0] * r, ey = y + p[1] * r, ang = Math.atan2(p[1], p[0]), len = Math.hypot(p[0], p[1]) * r, head = Math.min(20, len);
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex - Math.cos(ang) * head * 0.7, ey - Math.sin(ang) * head * 0.7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex, ey);
    for (const k of [-0.42, 0.42]) ctx.lineTo(ex - Math.cos(ang + k) * head, ey - Math.sin(ang + k) * head);
    ctx.closePath(); ctx.fill(); disc(x, y, 5); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    queued = false;
    const dt = clamp(now - last, 0, 50); last = now;
    let again = false;

    for (const k in shown) {
      const goal = k === wanted ? 1 : 0;
      if (shown[k] !== goal) { shown[k] = still.matches ? goal : goal > shown[k] ? Math.min(1, shown[k] + dt / 420) : Math.max(0, shown[k] - dt / 420); again = true; }
    }
    if (qubit.t < 1) {
      qubit.t = Math.min(1, qubit.t + dt / 650);
      qubit.v = turn(qubit.from, qubit.axis, Math.PI * ease(qubit.t));
      if (qubit.t === 1) nextGate();
      again = true;
    }

    ctx.clearRect(0, 0, W, H);
    const o = locate();
    if (o) {
      if (o.mix.star > 0.5 && planet.playing) {
        planet.x += dt / 1000 * 0.42; if (planet.x > SPAN) planet.x = -SPAN;
        showPlanet(); again = true;
      }
      if (o.y + o.r > -80 && o.y - o.r < H + 80) {
        body(o.x, o.y, o.r, o.mix);
        if (o.mix.star > 0.01) {
          ctx.globalAlpha = o.mix.star; ctx.fillStyle = INK; ctx.strokeStyle = "#8C8570"; ctx.lineWidth = 1;
          disc(o.x + planet.x * o.r, o.y + B * o.r, RP * o.r); ctx.fill();
          if (Math.hypot(planet.x, B) > 1 - RP) ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (o.mix.qubit > 0.01) sphere(o.x, o.y, o.r, o.mix.qubit);
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const k = ripples[i] += dt / 1500; if (k >= 1) { ripples.splice(i, 1); continue; }
        if (k > 0) { ctx.globalAlpha = (1 - k) ** 1.5; ctx.strokeStyle = SUN; ctx.lineWidth = 3; disc(o.x, o.y, o.r * (1 + k * 2.4)); ctx.stroke(); ctx.globalAlpha = 1; }
        again = true;
      }
    }
    if (again) draw();
  }
  function draw() { if (!queued) { queued = true; requestAnimationFrame(frame); } }

  /* ---------- the name: letters widen near the cursor ---------- */
  const letters = [];
  document.querySelectorAll(".name span").forEach((line, row) => {
    const text = line.textContent; line.textContent = "";
    for (const c of text) { const i = document.createElement("i"); i.textContent = c; line.append(i); letters.push({ i, row, w: 100, g: 800, tw: 100, tg: 800 }); }
  });
  let nameQueued = false;
  function nameFrame() {
    nameQueued = false; let moving = false;
    for (const l of letters) {
      l.w += (l.tw - l.w) * 0.14; l.g += (l.tg - l.g) * 0.14;
      if (Math.abs(l.tw - l.w) > 0.2 || Math.abs(l.tg - l.g) > 1) moving = true;
      l.i.style.setProperty("--w", l.w.toFixed(1)); l.i.style.setProperty("--g", l.g.toFixed(0));
      l.i.classList.toggle("hot", l.w > 118);
    }
    if (moving) nameGo();
  }
  function nameGo() { if (!nameQueued) { nameQueued = true; requestAnimationFrame(nameFrame); } }
  function aim(x, y) {
    for (const row of [0, 1]) {
      const ls = letters.filter((l) => l.row === row);
      const pull = ls.map((l) => {
        if (x === null) return 0;
        const b = l.i.getBoundingClientRect(), dx = b.left + b.width / 2 - x, dy = (b.top + b.height / 2 - y) * 0.6, R = innerWidth * 0.13;
        return Math.exp(-(dx * dx + dy * dy) / (R * R));
      });
      const mean = pull.reduce((a, b) => a + b, 0) / ls.length; // the line keeps its length: some letters widen, the rest narrow
      ls.forEach((l, k) => { l.tw = clamp(100 + 88 * (pull[k] - mean), 50, 150); l.tg = clamp(800 + 380 * (pull[k] - mean), 400, 900); });
    }
    nameGo();
  }
  function sweepName() { // letters start thin and narrow, then open one by one
    if (still.matches) return;
    letters.forEach((l, k) => { l.w = l.tw = 50; l.g = l.tg = 100; setTimeout(() => { l.tw = 100; l.tg = 800; nameGo(); }, 55 * (k % 5) + 120 * l.row); });
    nameGo();
  }
  if (mouse && !still.matches) {
    hero.addEventListener("pointermove", (e) => aim(e.clientX, e.clientY));
    hero.addEventListener("pointerleave", () => aim(null));
    const card = $(".card");
    card.addEventListener("pointermove", (e) => {
      const b = card.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
      card.classList.add("on");
      card.style.setProperty("--ry", (x - 0.5) * 16 + "deg"); card.style.setProperty("--rx", (0.5 - y) * 16 + "deg");
      card.style.setProperty("--mx", x * 100 + "%"); card.style.setProperty("--my", y * 100 + "%");
    });
    card.addEventListener("pointerleave", () => { card.classList.remove("on"); card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg"); });
  }
  if (!mouse) $(".frame").addEventListener("click", (e) => e.currentTarget.classList.toggle("on"));

  /* ---------- small things ---------- */
  const clock = () => { $("#clock").textContent = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }).format(new Date()); };
  clock(); setInterval(clock, 10000);

  const links = [...document.querySelectorAll(".nav nav a")];
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.setAttribute("aria-current", String(a.hash === "#" + e.target.id))); }), { rootMargin: "-45% 0px -50% 0px" });
  ["top", "work", "about", "contact"].forEach((id) => seen.observe(document.getElementById(id)));

  const refresh = () => { resize(); drawCurve(); draw(); };
  addEventListener("scroll", draw, { passive: true });
  addEventListener("resize", refresh);
  addEventListener("load", draw);
  const size = new ResizeObserver(draw); size.observe(document.body);
  document.fonts?.ready.then(draw);
  if (still.matches) setPlaying(false);
  showQubit(qubit.v);
  refresh();

  window.site = {
    still, sweepName, gate, meter, setPlaying,
    show(kind) { wanted = kind; draw(); },
    get showing() { return wanted; },
    ripple() { if (!still.matches) { ripples.push(0, -0.22, -0.44); draw(); } },
  };
})();
