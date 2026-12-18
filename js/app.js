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
  const PING_KEY = "vdj.pings"; // "on" | "off" | unset (not asked yet)
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let current = null;   // { jar, btn }
  let timers = [];
  let animating = false;
  let lastOpener = -1, lastSign = -1;

  // ---- shelf ----
  CONFIG.JARS.forEach(function (jar) {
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
    shelf.appendChild(btn);
  });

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

  function pingsOn() { return read("localStorage", PING_KEY, null) === "on"; }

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
  }

  // ---- open animation: lift/wobble 400 + lid 400 + rise 600 + unfold 500 ----
  function openJar(jar, btn) {
    if (current) return;
    current = { jar: jar, btn: btn };
    fillNote(jar);
    // Automatic ping: only for the listed jars, and only if she opted in.
    if (pingsOn() && CONFIG.AUTO_PING_JARS.indexOf(jar.id) !== -1) ping("open", jar.id);
    overlay.style.setProperty("--glow", jar.color);
    overlay.setAttribute("aria-hidden", "false");

    const isHug = jar.id === "hug";
    if (reduce) { showNote(); return; }

    animating = true;
    btn.classList.add("opening");
    if (isHug) {
      // Lid opens, two soft shapes wrap into a hug (~1.5 s), then the note.
      later(function () { overlay.classList.add("on", "warm", "hugging"); }, 800);
      later(showNote, 2400);
    } else {
      later(function () { overlay.classList.add("on", "rise"); }, 800);
      later(showNote, 1400);
    }
  }

  function showNote() {
    clearTimers();
    animating = false;
    if (current && current.jar.id === "hug") overlay.classList.add("warm");
    overlay.classList.add("on", "rise", "open");
    btnAnother.focus({ preventScroll: true });
  }

  function closeNote() {
    clearTimers();
    animating = false;
    overlay.classList.remove("open", "rise", "on", "warm", "hugging");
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
  function setPings(on) { write("localStorage", PING_KEY, on ? "on" : "off"); syncBell(); }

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
  if (read("localStorage", PING_KEY, null) === null) {
    consent.hidden = false;
    document.getElementById("consentYes").focus({ preventScroll: true });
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
