(function () {
  const shelf = document.getElementById("shelf");
  const overlay = document.getElementById("overlay");
  const note = document.getElementById("note");
  const elOpener = document.getElementById("noteOpener");
  const elText = document.getElementById("noteText");
  const elSign = document.getElementById("noteSign");
  const btnAnother = document.getElementById("btnAnother");
  const btnBack = document.getElementById("btnBack");
  const btnHug = document.getElementById("btnHug");
  const btnKnow = document.getElementById("btnKnow");
  const bell = document.getElementById("bell");
  const settings = document.getElementById("settings");
  const pingToggle = document.getElementById("pingToggle");
  const consent = document.getElementById("consent");
  const fxEl = document.getElementById("fx");
  const rainBtn = document.getElementById("rainBtn");
  const PING_KEY = "vdj.pings"; // "on" | "off" | unset (not asked yet)
  const PING_VER_KEY = "vdj.pings.ver";
  // Bump when the wording of what pings cover changes, so she is asked again.
  // v2: also pings when she reaches the per-visit limit on a hard-day jar.
  // v3: also pings when she opens the thinking-of-you or love-you jars.
  const PING_VER = 3;
  const PEACH = "244,164,138";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let current = null;   // { jar, btn }
  let timers = [];
  let animating = false;
  let lastOpener = -1, lastSign = -1;

  // ---- shelf (jars grouped under little wooden signs) ----
  const jarById = {};
  CONFIG.JARS.forEach(function (j) { jarById[j.id] = j; });

  CONFIG.GROUPS.forEach(function (g) {
    const section = document.createElement("section");
    section.className = "group";
    const sign = document.createElement("h2");
    sign.className = "sign";
    sign.textContent = g.title;
    const rack = document.createElement("div");
    rack.className = "rack";
    g.jars.forEach(function (id) {
      const jar = jarById[id];
      if (!jar) return;
      const btn = document.createElement("button");
      btn.className = "jar";
      btn.type = "button";
      btn.dataset.id = jar.id;
      btn.style.setProperty("--glow", jar.color);
      btn.setAttribute("aria-label", jar.label);
      btn.innerHTML =
        '<span class="jar-body">' +
          '<span class="lid"></span>' +
          '<span class="glass"><span class="fill"></span><span class="emoji">' + jar.emoji + '</span></span>' +
        '</span>' +
        '<span class="label">' + jar.label + '</span>';
      btn.style.animationDelay = (Math.random() * -6).toFixed(2) + "s";
      btn.addEventListener("click", function () { openJar(jar, btn); });
      rack.appendChild(btn);
    });
    section.appendChild(sign);
    section.appendChild(rack);
    shelf.appendChild(section);
  });

  // Pad each group's last row with empty slots so the wooden plank runs the full width.
  const wide = window.matchMedia("(min-width: 520px)");
  function padRows() {
    const cols = wide.matches ? 4 : 3;
    shelf.querySelectorAll(".rack").forEach(function (rack) {
      rack.querySelectorAll(".spacer").forEach(function (s) { s.remove(); });
      const real = rack.querySelectorAll(".jar").length;
      for (let i = (cols - (real % cols)) % cols; i > 0; i--) {
        const sp = document.createElement("div");
        sp.className = "jar spacer";
        sp.setAttribute("aria-hidden", "true");
        sp.innerHTML = '<span class="jar-body"><span class="lid"></span><span class="glass"></span></span><span class="label">&nbsp;</span>';
        rack.appendChild(sp);
      }
    });
  }
  padRows();
  if (wide.addEventListener) wide.addEventListener("change", padRows);
  else if (wide.addListener) wide.addListener(padRows);

  // ---- helpers ----
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  function pickDifferent(list, last) {
    if (list.length < 2) return 0;
    let i;
    do { i = Math.floor(Math.random() * list.length); } while (i === last);
    return i;
  }

  // ---- storage (safe if blocked, e.g. private mode) ----
  function store(area) {
    try { return window[area]; } catch (e) { return null; }
  }
  function read(area, key, fallback) {
    try { const v = store(area).getItem(key); return v == null ? fallback : JSON.parse(v); }
    catch (e) { return fallback; }
  }
  function write(area, key, val) {
    try { store(area).setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
  }

  // ---- shuffle deck per jar (localStorage) ----
  function shuffled(n, avoidFirst) {
    const a = Array.from({ length: n }, function (_, i) { return i; });
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    // Don't let the new deck open with the note just shown.
    if (n > 1 && a[0] === avoidFirst) {
      const k = 1 + Math.floor(Math.random() * (n - 1));
      const t = a[0]; a[0] = a[k]; a[k] = t;
    }
    return a;
  }

  function nextNote(jarId) {
    const list = MESSAGES[jarId] || [];
    if (!list.length) return "I'm thinking of you.";
    const key = "vdj.deck." + jarId;
    let deck = read("localStorage", key, null);
    // Rebuild if missing or the messages file changed size.
    if (!deck || !Array.isArray(deck.order) || deck.order.length !== list.length) {
      deck = { order: shuffled(list.length, deck && deck.last), pos: 0, last: deck ? deck.last : -1 };
    }
    if (deck.pos >= deck.order.length) {
      deck = { order: shuffled(list.length, deck.last), pos: 0, last: deck.last };
    }
    const idx = deck.order[deck.pos++];
    deck.last = idx;
    write("localStorage", key, deck);
    return list[idx];
  }

  // ---- per-visit limit (sessionStorage) ----
  function shownCount(jarId) { return read("sessionStorage", "vdj.count." + jarId, 0); }
  function bumpCount(jarId) { write("sessionStorage", "vdj.count." + jarId, shownCount(jarId) + 1); }
  function limited(jarId) {
    return CONFIG.UNLIMITED_JARS.indexOf(jarId) === -1 && shownCount(jarId) >= CONFIG.PER_VISIT_LIMIT;
  }

  // Fire-and-forget ping through the Worker relay. No-op until WORKER_URL is set.
  // (Step 5 adds the consent checks for automatic pings.)
  function ping(kind, jarId) {
    if (!CONFIG.WORKER_URL) return;
    try {
      fetch(CONFIG.WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jar: jarId, kind: kind }),
        keepalive: true
      }).catch(function () {});
    } catch (e) { /* silent */ }
  }

  // Pings count only if she said yes to the current wording.
  function pingsOn() {
    return read("localStorage", PING_KEY, null) === "on" && read("localStorage", PING_VER_KEY, 0) === PING_VER;
  }

  function fillNote(jar) {
    btnKnow.disabled = false;
    btnKnow.textContent = "Let Sara know 💛";
    btnHug.hidden = jar.id !== "hug";
    btnHug.disabled = false;
    btnHug.textContent = "Send him a hug back 🤗";
    if (limited(jar.id)) {
      elOpener.textContent = "";
      elText.textContent = CONFIG.LIMIT_MESSAGE;
      elSign.textContent = CONFIG.SIGN_OFFS[lastSign < 0 ? 0 : lastSign];
      btnAnother.hidden = true;
      return;
    }
    lastOpener = pickDifferent(CONFIG.OPENERS, lastOpener);
    lastSign = pickDifferent(CONFIG.SIGN_OFFS, lastSign);
    elOpener.textContent = CONFIG.OPENERS[lastOpener];
    elText.textContent = nextNote(jar.id);
    elSign.textContent = CONFIG.SIGN_OFFS[lastSign];
    bumpCount(jar.id);
    btnAnother.hidden = false;
    // Reaching the limit on a hard-day jar: let Sara know (once per jar per visit, if she opted in).
    if (CONFIG.UNLIMITED_JARS.indexOf(jar.id) === -1 && CONFIG.ALERT_JARS.indexOf(jar.id) !== -1 &&
        shownCount(jar.id) === CONFIG.PER_VISIT_LIMIT && pingsOn()) {
      ping("limit", jar.id);
    }
  }

  // ---- open animation: lift/wobble 400 + lid 400 + rise 600 + unfold 500 ----
  function openJar(jar, btn) {
    if (current) return;
    if (jar.id === "breathe") { window.Breathe.open(btn); return; }
    if (CONFIG.TELL[jar.id]) { window.Tell.open(jar.id, btn); return; }
    current = { jar: jar, btn: btn };
    fillNote(jar);
    // Automatic ping: only for the listed jars, and only if she opted in.
    if (pingsOn() && CONFIG.AUTO_PING_JARS.indexOf(jar.id) !== -1) ping("open", jar.id);
    overlay.style.setProperty("--glow", jar.color);
    overlay.setAttribute("aria-hidden", "false");

    const isHug = jar.id === "hug";
    const fx = window.FX && window.FX[jar.id];
    if (reduce) { showNote(); return; }

    animating = true;
    btn.classList.add("opening");
    if (isHug) {
      // Lid opens, two soft shapes wrap into a hug (~1.5 s), then the note.
      overlay.style.setProperty("--warmrgb", PEACH);
      later(function () { overlay.classList.add("on", "warm", "hugging"); }, 800);
      later(showNote, 2400);
    } else if (fx) {
      // Lid opens, a short mood effect plays (~1.5 s), then the note.
      later(function () {
        if (fx.warm) { overlay.style.setProperty("--warmrgb", fx.warm); overlay.classList.add("warm"); }
        overlay.classList.add("on");
        window.playFx(fxEl, jar.id, jar.color);
      }, 800);
      later(showNote, 2300);
    } else {
      later(function () { overlay.classList.add("on", "rise"); }, 800);
      later(showNote, 1400);
    }
  }

  function showNote() {
    clearTimers();
    animating = false;
    if (current) {
      const f = window.FX && window.FX[current.jar.id];
      const warm = current.jar.id === "hug" ? PEACH : (f && f.warm);
      if (warm) { overlay.style.setProperty("--warmrgb", warm); overlay.classList.add("warm"); }
    }
    window.clearFx(fxEl);
    overlay.classList.add("on", "rise", "open");
    btnAnother.focus({ preventScroll: true });
  }

  function closeNote() {
    clearTimers();
    animating = false;
    overlay.classList.remove("open", "rise", "on", "warm", "hugging");
    window.clearFx(fxEl);
    overlay.setAttribute("aria-hidden", "true");
    if (current) {
      const b = current.btn;
      b.classList.remove("opening");
      current = null;
      b.focus({ preventScroll: true });
    }
  }

  // Tapping during the animation skips to the note.
  overlay.addEventListener("click", function () { if (animating) showNote(); });
  shelf.addEventListener("click", function () { if (animating) showNote(); }, true);

  btnBack.addEventListener("click", closeNote);
  btnKnow.addEventListener("click", function () {
    if (!current) return;
    ping("letknow", current.jar.id);
    btnKnow.textContent = "Sara knows 💛";
    btnKnow.disabled = true;
  });

  // ---- consent card + settings toggle ----
  function syncBell() {
    const on = pingsOn();
    pingToggle.checked = on;
    bell.classList.toggle("off", !on);
    bell.title = on ? "Pings on" : "Pings off";
  }
  function setPings(on) {
    write("localStorage", PING_KEY, on ? "on" : "off");
    write("localStorage", PING_VER_KEY, PING_VER);
    syncBell();
  }

  bell.addEventListener("click", function () {
    const open = settings.hidden;
    settings.hidden = !open;
    bell.setAttribute("aria-expanded", String(open));
  });
  pingToggle.addEventListener("change", function () { setPings(pingToggle.checked); });
  document.addEventListener("click", function (e) {
    if (!settings.hidden && !settings.contains(e.target) && e.target !== bell) {
      settings.hidden = true; bell.setAttribute("aria-expanded", "false");
    }
  });
  document.getElementById("consentYes").addEventListener("click", function () { answerConsent(true); });
  document.getElementById("consentNo").addEventListener("click", function () { answerConsent(false); });
  function answerConsent(on) {
    setPings(on);
    consent.hidden = true;
    bell.focus({ preventScroll: true });
  }

  syncBell();
  // Ask on the first visit, and again if she said yes under older wording that didn't cover everything.
  const saved = read("localStorage", PING_KEY, null);
  if (saved === null || (saved === "on" && read("localStorage", PING_VER_KEY, 0) !== PING_VER)) {
    consent.hidden = false;
    document.getElementById("consentYes").focus({ preventScroll: true });
  }

  // ---- rain sound (off by default; her choice is remembered) ----
  const RAIN_KEY = "vdj.rain";
  let rainAudio = null;
  let rainWanted = read("localStorage", RAIN_KEY, "off") === "on";

  function rainEl() {
    if (!rainAudio) {
      rainAudio = new Audio(CONFIG.RAIN_SRC);
      rainAudio.loop = true;
      rainAudio.preload = "none";
      window.Sound.routeRain(rainAudio);
    }
    return rainAudio;
  }
  function syncRain(playing) {
    rainBtn.classList.toggle("off", !playing);
    rainBtn.setAttribute("aria-pressed", String(playing));
    rainBtn.title = playing ? "Rain sound on" : "Rain sound off";
  }
  function startRain() {
    const p = rainEl().play();
    window.Sound.unlock();
    syncRain(true);
    if (p && p.catch) p.catch(function () { syncRain(false); });   // browser blocked it: stay off
  }
  function stopRain() { if (rainAudio) rainAudio.pause(); syncRain(false); }

  rainBtn.addEventListener("click", function () {
    rainWanted = !rainWanted;
    write("localStorage", RAIN_KEY, rainWanted ? "on" : "off");
    if (rainWanted) startRain(); else stopRain();
  });
  // Pause when she leaves the tab, resume when she's back.
  document.addEventListener("visibilitychange", function () {
    if (!rainWanted || !rainAudio) return;
    if (document.hidden) rainAudio.pause(); else { window.Sound.unlock(); rainAudio.play().catch(function () {}); }
  });
  // If she left it on last time, browsers only allow sound after a tap: start on her first one.
  syncRain(false);
  if (rainWanted) {
    const kick = function () {
      document.removeEventListener("pointerdown", kick);
      document.removeEventListener("keydown", kick);
      if (rainWanted) startRain();
    };
    document.addEventListener("pointerdown", kick);
    document.addEventListener("keydown", kick);
  }

  btnHug.addEventListener("click", function () {
    ping("hug", "hug");
    btnHug.textContent = "Hug sent! 🤗";
    btnHug.disabled = true;
  });
  btnAnother.addEventListener("click", function () {
    if (!current) return;
    fillNote(current.jar);
    note.classList.remove("swap");
    void note.offsetWidth;
    note.classList.add("swap");
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && current && !animating) closeNote();
  });
})();
