(function () {
  const canvas = document.getElementById("rain");
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w, h, dpr, streaks = [], drops = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(70, w / 9));
    streaks = Array.from({ length: n }, () => makeStreak(true));
    drops = Array.from({ length: Math.round(n * 0.6) }, makeDrop);
  }
  function makeStreak(init) {
    return { x: Math.random() * w, y: init ? Math.random() * h : -40,
             len: 15 + Math.random() * 35, v: 3 + Math.random() * 5, a: 0.08 + Math.random() * 0.15 };
  }
  function makeDrop() {
    return { x: Math.random() * w, y: Math.random() * h, r: 1.5 + Math.random() * 3.5,
             v: 0, wait: Math.random() * 400 };
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1;
    for (const s of streaks) {
      ctx.strokeStyle = "rgba(190,210,235," + s.a + ")";
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - 1.5, s.y + s.len); ctx.stroke();
      if (!reduce) { s.y += s.v; if (s.y > h) Object.assign(s, makeStreak(false)); }
    }
    for (const d of drops) {
      const g = ctx.createRadialGradient(d.x - d.r * .3, d.y - d.r * .3, 0, d.x, d.y, d.r);
      g.addColorStop(0, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(160,190,225,.08)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
      if (!reduce) {
        if (d.wait > 0) d.wait--; else { d.v = Math.min(d.v + 0.04, 2.2); d.y += d.v;
          if (Math.random() < 0.01) { d.v = 0; d.wait = 100 + Math.random() * 300; }
          if (d.y > h) Object.assign(d, makeDrop(), { y: -5 }); }
      }
    }
    if (!reduce) requestAnimationFrame(draw);
  }

  window.addEventListener("resize", resize);
  resize(); draw();
})();
