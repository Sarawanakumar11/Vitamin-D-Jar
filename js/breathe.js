// The breathing jar: pick a pattern, follow the circle and the voice. Nothing is sent anywhere.
window.Breathe = (function () {
  const cfg = window.CONFIG.BREATHE;
  const root = document.getElementById("breathe");
  const circle = document.getElementById("breatheCircle");
  const word = document.getElementById("breatheWord");
  const count = document.getElementById("breatheCount");
  const hint = document.getElementById("breatheHint");
  const rounds = document.getElementById("breatheRounds");
  const modes = document.getElementById("breatheModes");
  const btnStart = document.getElementById("breatheStart");
  const btnVoice = document.getElementById("breatheVoice");
  const btnBack = document.getElementById("breatheBack");
  const WORDS = { in: "Breathe in", hold: "Hold", out: "Breathe out" };
  const VOICE_KEY = "vdj.voice";

  let pattern = cfg.PATTERNS[0];
  let timer = null, run = 0, running = false, opener = null;
  let voiceOn = true;
  try { voiceOn = localStorage.getItem(VOICE_KEY) !== "off"; } catch (e) { /* storage blocked */ }

  cfg.PATTERNS.forEach(function (p) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mode";
    b.dataset.id = p.id;
    b.textContent = p.name;
    b.addEventListener("click", function () { choose(p); });
    modes.appendChild(b);
  });

  function choose(p) {
    stop();
    pattern = p;
    hint.textContent = p.hint;
    modes.querySelectorAll(".mode").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.id === p.id));
    });
  }

  function scaleTo(value, seconds) {
    circle.style.transitionDuration = seconds + "s";
    circle.style.setProperty("--s", value);
  }

  function step(i, round, myRun) {
    if (myRun !== run) return;
    const phase = pattern.steps[i];
    const kind = phase[0], seconds = phase[1];
    word.textContent = WORDS[kind];
    rounds.textContent = "Round " + round;
    if (kind === "in") scaleTo(1, seconds);
    else if (kind === "out") scaleTo(0.5, seconds);
    if (voiceOn) window.Sound.say(kind, cfg.VOICE[kind], function () { return myRun === run && voiceOn; });
    tick(seconds, function () {
      const next = (i + 1) % pattern.steps.length;
      step(next, next === 0 ? round + 1 : round, myRun);
    }, myRun);
  }

  function tick(left, done, myRun) {
    if (myRun !== run) return;
    if (left <= 0) { done(); return; }
    count.textContent = left;
    timer = setTimeout(function () { tick(left - 1, done, myRun); }, 1000);
  }

  function start() {
    stop();
    running = true;
    btnStart.textContent = "Stop";
    window.Sound.unlock();
    step(0, 1, run);
  }

  function stop() {
    run++;
    running = false;
    clearTimeout(timer);
    window.Sound.stopVoice();
    btnStart.textContent = "Start";
    word.textContent = "Ready when you are";
    count.textContent = "";
    rounds.textContent = "";
    scaleTo(0.6, 0.6);
  }

  function syncVoice() {
    btnVoice.textContent = voiceOn ? "Voice on 🔊" : "Voice off 🔇";
    btnVoice.setAttribute("aria-pressed", String(voiceOn));
  }

  function open(fromBtn) {
    opener = fromBtn;
    choose(pattern);
    syncVoice();
    root.hidden = false;
    // Fetch the clips now so the first line isn't late.
    if (window.Sound.unlock()) {
      Object.keys(cfg.VOICE).forEach(function (k) { window.Sound.load(k, cfg.VOICE[k]); });
    }
    btnStart.focus({ preventScroll: true });
  }

  function close() {
    stop();
    root.hidden = true;
    if (opener) opener.focus({ preventScroll: true });
  }

  btnStart.addEventListener("click", function () { if (running) stop(); else start(); });
  btnVoice.addEventListener("click", function () {
    voiceOn = !voiceOn;
    try { localStorage.setItem(VOICE_KEY, voiceOn ? "on" : "off"); } catch (e) { /* ignore */ }
    if (!voiceOn) window.Sound.stopVoice();
    syncVoice();
  });
  btnBack.addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !root.hidden) close(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden && running) stop(); });

  return { open: open };
})();
