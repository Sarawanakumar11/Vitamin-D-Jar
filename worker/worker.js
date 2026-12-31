// Cloudflare Worker: relays pings from the Vitamin D's Jars page to Telegram.
// The bot token never touches the page. Secrets: BOT_TOKEN, CHAT_ID.
// Vars (wrangler.toml): ALLOWED_ORIGIN (comma-separated), TIMEZONE.

const JARS = {
  sad: ["😢", "Feeling sad"], miss: ["🥺", "Missing you"], angry: ["😤", "Angry"],
  cry: ["😭", "Want to cry"], hug: ["🤗", "Want a hug"], stressed: ["😰", "Stressed / overwhelmed"],
  sleep: ["🌙", "Can't sleep"], doubt: ["💭", "Doubting myself"], home: ["🏠", "Homesick"],
  motivate: ["💪", "Need motivation"], happy: ["😊", "Happy, want to share"],
  lonely: ["😶", "Lonely"], calm: ["🍃", "Need some calm"],
  tired: ["😴", "Tired"], nervous: ["😬", "Nervous"], bored: ["🥱", "Bored"],
  excited: ["🤩", "Excited"], proud: ["🌟", "Proud of myself"], grateful: ["🌸", "Grateful"],
  celebrate: ["🎉", "Celebrate!"], laugh: ["😂", "Need a laugh"],
  thinking: ["💫", "Thinking of you"], love: ["💗", "Love you"],
  craving: ["🍨", "Craving"], meet: ["☕", "Jom meet up"]
};
const KINDS = ["open", "letknow", "hug", "limit", "craving", "meet"];
const MAX_TEXT = 200;             // longest thing she can type, in characters
// Keep both lists in sync with js/config.js
const AUTO_PING_JARS = ["hug", "miss", "thinking", "love"];
const ALERT_JARS = ["sad", "cry", "angry", "stressed", "lonely", "doubt", "home", "tired", "nervous"];

const RATE_LIMIT = 30;            // pings per hour per IP
const RATE_WINDOW_MS = 60 * 60 * 1000;
const hits = new Map();           // ip -> [timestamps]; in memory, resets when the isolate recycles

function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(function (t) { return now - t < RATE_WINDOW_MS; });
  if (recent.length >= RATE_LIMIT) { hits.set(ip, recent); return true; }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) { // keep memory bounded
    for (const [k, v] of hits) { if (!v.length || now - v[v.length - 1] > RATE_WINDOW_MS) hits.delete(k); }
  }
  return false;
}

function clock(tz) {
  try {
    return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: tz || "UTC" })
      .format(new Date());
  } catch (e) {
    return new Date().toISOString().slice(11, 16);
  }
}

// Her typed words: one line, trimmed. Returns null if it isn't acceptable.
function clean(value) {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > MAX_TEXT) return null;
  return value.replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim();
}

function buildText(jar, kind, time, text, date) {
  const emoji = JARS[jar][0], label = JARS[jar][1];
  if (kind === "craving") return "🍨 Vitamin D is craving: " + text + " (" + time + ")";
  if (kind === "meet") {
    return "☕ Vitamin D wants to meet up!\nDate: " + (date || "any day") + "\nPlan: " + (text || "up to you") + "\n(" + time + ")";
  }
  if (kind === "hug") return "🤗 Vitamin D sent you a hug back (" + time + ")";
  if (kind === "limit") return emoji + " Vitamin D keeps coming back to " + label + ", might be a good time to check on her (" + time + ")";
  if (kind === "letknow") return "💛 Vitamin D wants you to reach out, from " + label + " " + emoji + " (" + time + ")";
  return emoji + " Vitamin D opened " + label + " (" + time + ")";
}

export default {
  async fetch(request, env) {
    const allowed = String(env.ALLOWED_ORIGIN || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    const origin = request.headers.get("Origin") || "";
    const originOk = allowed.indexOf(origin) !== -1;

    const cors = originOk ? {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin"
    } : {};
    const reply = function (status) { return new Response(null, { status: status, headers: cors }); };

    if (!originOk) return reply(403);
    if (request.method === "OPTIONS") return reply(204);
    if (request.method !== "POST") return reply(405);

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (limited(ip)) return reply(429);

    const len = Number(request.headers.get("Content-Length") || 0);
    if (len > 2048) return reply(413);

    let body;
    try {
      const raw = await request.text();
      if (raw.length > 2048) return reply(413);
      body = JSON.parse(raw);
    } catch (e) { return reply(400); }
    if (!body || typeof body.jar !== "string" || typeof body.kind !== "string") return reply(400);

    const jar = body.jar, kind = body.kind;
    if (!Object.prototype.hasOwnProperty.call(JARS, jar)) return reply(400);
    if (KINDS.indexOf(kind) === -1) return reply(400);
    if (kind === "open" && AUTO_PING_JARS.indexOf(jar) === -1) return reply(400);
    if (kind === "limit" && ALERT_JARS.indexOf(jar) === -1) return reply(400);
    if (kind === "hug" && jar !== "hug") return reply(400);
    // The two send forms: their kind and jar go together, and only they carry words.
    if ((kind === "craving") !== (jar === "craving")) return reply(400);
    if ((kind === "meet") !== (jar === "meet")) return reply(400);
    const text = clean(body.text);
    const date = body.date === undefined ? "" : body.date;
    if (text === null) return reply(400);
    if (date !== "" && !(typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date))) return reply(400);
    if (kind === "craving" && !text) return reply(400);
    if (!env.BOT_TOKEN || !env.CHAT_ID) return reply(500);

    try {
      const res = await fetch("https://api.telegram.org/bot" + env.BOT_TOKEN + "/sendMessage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: env.CHAT_ID, text: buildText(jar, kind, clock(env.TIMEZONE), text, date) })
      });
      return reply(res.ok ? 204 : 502);
    } catch (e) {
      return reply(502);
    }
  }
};
