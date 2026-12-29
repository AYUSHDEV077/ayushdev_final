/* The opening sequence. Dust falls inward, a star lights, and it floods the screen to become the yellow page.
   Plays once per visit, for about three seconds. A click or any key skips it. It never plays when reduced motion is on. */
(() => {
  "use strict";
  const root = document.documentElement, boot = document.getElementById("boot");
  if (!root.classList.contains("booting")) return;
  if (!window.site) { root.classList.remove("booting"); return; }
  try { sessionStorage.setItem("booted", "1"); } catch (e) {}

  const canvas = boot.querySelector("canvas"), ctx = canvas.getContext("2d");
  const log = boot.querySelector(".boot__log"), count = boot.querySelector(".boot__count");
  const LINES = ["exoplanet visualizer", "quantum simulator", "ecogrid", "terminal"];
  const FALL = 2000, HOLD = 260, FLOOD = 720; // milliseconds: dust falls in, the star shrinks to a point, light fills the screen
  const SUN = "243,230,0";
  const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight, far = Math.hypot(W, H) / 2;
  canvas.width = W * dpr; canvas.height = H * dpr; ctx.scale(dpr, dpr);
  const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.085;

  // each speck has its own arrival time, starting angle and distance
  const dust = Array.from({ length: Math.round(Math.min(900, 300 + W * 0.45)) }, () => {
    const land = 0.35 + 0.65 * Math.sqrt(Math.random());
    return { land, a: Math.random() * Math.PI * 2, d: far * (0.35 + Math.random() * 0.85), spin: 2.2 + Math.random() * 2.6, s: 0.6 + Math.random() * 1.7, c: Math.random() };
  });
  const at = (p, t) => { // position at time t (0 to 1): slow far out, fast near the centre
    const k = Math.min(1, t / p.land), left = Math.pow(1 - k * k, 0.8), r = R * 0.6 + p.d * left, a = p.a + p.spin * (1 - left) * (1 + 0.6 * k);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.62, k];
  };
  const glow = (x, y, r, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${SUN},${a})`); g.addColorStop(0.3, `rgba(${SUN},${a * 0.3})`); g.addColorStop(1, `rgba(${SUN},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  const circle = (r) => { ctx.beginPath(); ctx.arc(cx, cy, Math.max(0, r), 0, Math.PI * 2); };

  let start = 0, skipAt = 0, lines = 0, over = false;
  function finish() {
    if (over) return; over = true;
    root.classList.remove("booting"); boot.remove();
    window.site.sweepName();
  }
  function frame(now) {
    if (over) return;
    if (!start) start = now;
    let ms = now - start;
    if (skipAt) ms = FALL + HOLD + Math.max(0, now - skipAt);
    ctx.clearRect(0, 0, W, H);

    if (ms < FALL) {
      const t = ms / FALL, r = R * (0.12 + 0.88 * t * t);
      for (const p of dust) {
        if (t > p.land) continue;
        const [x, y, k] = at(p, t), [x0, y0] = at(p, Math.max(0, t - 0.018 - 0.03 * k));
        ctx.strokeStyle = p.c > 0.93 ? `rgba(18,226,238,${0.25 + k * 0.7})` : p.c > 0.86 ? `rgba(255,46,68,${0.25 + k * 0.7})` : `rgba(${SUN},${0.18 + k * 0.75})`;
        ctx.lineWidth = p.s; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
      }
      glow(cx, cy, r * 5, 0.25 + 0.6 * t);
      ctx.fillStyle = `rgb(255,${Math.round(236 + 14 * t)},${Math.round(40 + 130 * t)})`; circle(r * (1 + 0.03 * Math.sin(ms / 38))); ctx.fill();
      const n = Math.round(100 * Math.pow(t, 1.15));
      count.textContent = n; count.style.setProperty("--w", (50 + n * 0.8).toFixed(0)); count.style.setProperty("--g", (200 + n * 7).toFixed(0));
      while (lines < LINES.length && t > (lines + 0.6) / (LINES.length + 0.4)) { const d = document.createElement("div"); d.textContent = LINES[lines++]; log.append(d); }
    } else if (ms < FALL + HOLD) {
      boot.classList.add("lit");
      const t = (ms - FALL) / HOLD, r = R * (1 - t) ** 2 + 2, w = W * 0.5 * Math.sin(t * Math.PI / 2);
      glow(cx, cy, R * 5 * (1 - t) + 40, 0.8);
      ctx.fillStyle = "#fffbd0"; ctx.fillRect(cx - w, cy - 1.5 * (1 - t) - 0.5, w * 2, 3 * (1 - t) + 1); circle(r); ctx.fill();
    } else {
      boot.classList.add("lit");
      const t = Math.min(1, (ms - FALL - HOLD) / FLOOD), e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, r = far * 1.04 * e + 2;
      for (const [lead, a] of [[1.5, 0.5], [1.95, 0.28]]) { ctx.strokeStyle = `rgba(${SUN},${a * (1 - t)})`; ctx.lineWidth = 10 * (1 - t) + 1; circle(r * lead + 30 * t); ctx.stroke(); }
      const edge = 1 + 22 * (1 - t);
      ctx.lineWidth = edge; ctx.strokeStyle = `rgba(255,46,68,${1 - t})`; circle(r + edge * 0.6); ctx.stroke();
      ctx.strokeStyle = `rgba(18,226,238,${1 - t})`; circle(r + edge * 1.4); ctx.stroke();
      ctx.fillStyle = `rgb(${SUN})`; circle(r); ctx.fill();
      if (t >= 1) { finish(); return; }
    }
    requestAnimationFrame(frame);
  }
  const skip = () => { if (!skipAt && performance.now() - start < FALL + HOLD) skipAt = performance.now(); };
  boot.addEventListener("click", skip);
  addEventListener("keydown", skip, { once: true });
  setTimeout(finish, 5000); // never trap anyone, whatever happens
  const go = () => requestAnimationFrame(frame);
  Promise.race([document.fonts ? document.fonts.load("900 40px Anybody", "0") : 0, new Promise((r) => setTimeout(r, 500))]).then(go, go);
})();
