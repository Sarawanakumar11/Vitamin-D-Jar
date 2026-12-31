// Craving and meet-up jars: she picks or types, and it is sent only when she taps Send.
window.Tell = (function () {
  const CONFIG = window.CONFIG;
  const root = document.getElementById("tell");
  const form = document.getElementById("tellForm");
  const title = document.getElementById("tellTitle");
  const fields = document.getElementById("tellFields");
  const dateRow = document.getElementById("tellDateRow");
  const date = document.getElementById("tellDate");
  const chips = document.getElementById("tellChips");
  const typed = document.getElementById("tellTyped");
  const input = document.getElementById("tellText");
  const status = document.getElementById("tellStatus");
  const send = document.getElementById("tellSend");
  const back = document.getElementById("tellBack");
  let id = null, opener = null, busy = false, visit = 0;

  function picked() {
    const list = Array.from(chips.querySelectorAll('[aria-pressed="true"]'), function (c) { return c.textContent; });
    const own = input.value.trim();
    if (own) list.push(own);
    return list.join(", ");
  }

  // A craving needs something to say; for a meet-up everything is optional.
  function sync() { send.disabled = busy || (id === "craving" && !picked()); }

  function open(jarId, fromBtn) {
    const t = CONFIG.TELL[jarId];
    id = jarId;
    opener = fromBtn;
    busy = false;
    visit++;
    form.reset();
    title.textContent = t.title;
    typed.textContent = t.typed;
    dateRow.hidden = !t.date;
    // Local today, so she can't pick a day that has passed.
    const now = new Date();
    date.min = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    chips.textContent = "";
    t.chips.forEach(function (label) {
      const c = document.createElement("button");
      c.type = "button";
      c.className = "chip";
      c.textContent = label;
      c.setAttribute("aria-pressed", "false");
      c.addEventListener("click", function () {
        c.setAttribute("aria-pressed", String(c.getAttribute("aria-pressed") !== "true"));
        sync();
      });
      chips.appendChild(c);
    });
    fields.hidden = false;
    send.hidden = false;
    status.textContent = "";
    form.style.setProperty("--glow", CONFIG.JARS.filter(function (j) { return j.id === jarId; })[0].color);
    sync();
    root.hidden = false;
    back.focus({ preventScroll: true });
  }

  function close() {
    visit++;
    root.hidden = true;
    if (opener) opener.focus({ preventScroll: true });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy || send.hidden || (id === "craving" && !picked())) return;
    const body = { jar: id, kind: id, text: picked().slice(0, 200) };
    if (id === "meet" && date.value) body.date = date.value;
    const myVisit = visit;
    busy = true;
    sync();
    status.textContent = "Sending…";
    // Unlike the other pings, wait for the answer: she should know if it didn't reach him.
    fetch(CONFIG.WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res.ok) throw new Error(String(res.status));
      if (myVisit !== visit) return;
      fields.hidden = true;
      send.hidden = true;
      status.textContent = CONFIG.TELL[body.jar].sent;
      back.focus({ preventScroll: true });
    }).catch(function () {
      if (myVisit !== visit) return;
      busy = false;
      sync();
      status.textContent = "It didn't send 😕 Please try again in a bit.";
    });
  });

  input.addEventListener("input", sync);
  back.addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !root.hidden) close(); });

  return { open: open };
})();
