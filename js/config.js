window.CONFIG = {
  WORKER_URL: "https://vitamin-d-jars-relay.sarawanakumar11.workers.dev", // empty = pings are no-ops
  AUTO_PING_JARS: ["hug", "miss", "thinking", "love"],   // opening these pings (if she opted in)
  // Hard-day jars: if she reaches the per-visit limit on one, a ping is sent (if she opted in).
  // Keep in sync with ALERT_JARS in worker/worker.js.
  ALERT_JARS: ["sad", "cry", "angry", "stressed", "lonely", "doubt", "home", "tired", "nervous"],
  PER_VISIT_LIMIT: 3,        // notes per jar per visit
  UNLIMITED_JARS: ["hug"],   // jars with no per-visit limit
  LIMIT_MESSAGE: "That's enough from this jar for now. Sit with this one for a bit — I'm still here.",
  OPENERS: ["To Vitamin D,", "My Vitamin D,", "Hey Vitamin D,", "Dear Vitamin D,", "Psst, Vitamin D,"],
  SIGN_OFFS: ["— Sara", "— your Sara", "— me 🙂"],
  RAIN_SRC: "assets/boons_freak-rain-sound-188158.mp3",

  // Breathing jar: [phase, seconds]. Nothing about it is sent to Sara.
  BREATHE: {
    VOICE: { in: "assets/voice/in.mp3", hold: "assets/voice/hold.mp3", out: "assets/voice/out.mp3" },
    PATTERNS: [
      { id: "calm", name: "Easy calm", hint: "In for 4, out for 6. Gentle, good any time.", steps: [["in", 4], ["out", 6]] },
      { id: "box",  name: "Box",       hint: "4 in, 4 hold, 4 out, 4 hold. For a busy mind.", steps: [["in", 4], ["hold", 4], ["out", 4], ["hold", 4]] },
      { id: "478",  name: "4-7-8",     hint: "For sleep. The hold is long, so stop if you feel dizzy.", steps: [["in", 4], ["hold", 7], ["out", 8]] }
    ]
  },

  // Jars with a form she fills in. Nothing is sent until she taps Send.
  TELL: {
    craving: {
      title: "What are you craving? 🍨",
      chips: ["Ice cream", "Teddy biscuit", "Mango", "Chinese food", "Kit Kat"],
      typed: "Something else?",
      sent: "Noted 📝 No promises… okay, maybe a small one 😏"
    },
    meet: {
      title: "Oho, someone wants to meet me? 😏",
      chips: ["Makan", "Coffee", "Walk", "Movie", "You decide"],
      typed: "Or your own idea",
      date: true,
      sent: "Request sent! Let me check my very busy schedule… 😏 I'll get back to you."
    }
  },

  // Shelf groups, in display order.
  GROUPS: [
    { title: "Hard days",      jars: ["sad", "cry", "angry", "stressed", "lonely", "doubt", "home", "tired", "nervous", "bored"] },
    { title: "Good days",      jars: ["happy", "excited", "proud", "grateful", "celebrate", "laugh"] },
    { title: "Close to you",   jars: ["miss", "hug", "thinking", "love"] },
    { title: "Tell Sara",      jars: ["craving", "meet"] },
    { title: "Rest and focus", jars: ["breathe", "sleep", "calm", "motivate"] }
  ],

  JARS: [
    { id: "sad",      label: "Feeling sad",            emoji: "😢", color: "#7FA7D9" },
    { id: "miss",     label: "Missing you",            emoji: "🥺", color: "#B9A3E3" },
    { id: "angry",    label: "Angry",                  emoji: "😤", color: "#E07A5F" },
    { id: "cry",      label: "Want to cry",            emoji: "😭", color: "#8FA9B8" },
    { id: "hug",      label: "Want a hug",             emoji: "🤗", color: "#F4A48A" },
    { id: "stressed", label: "Stressed / overwhelmed", emoji: "😰", color: "#9DBF9E" },
    { id: "sleep",    label: "Can't sleep",            emoji: "🌙", color: "#5B6CA8" },
    { id: "doubt",    label: "Doubting myself",        emoji: "💭", color: "#E8C872" },
    { id: "home",     label: "Homesick",               emoji: "🏠", color: "#C98B6B" },
    { id: "motivate", label: "Need motivation",        emoji: "💪", color: "#F2B134" },
    { id: "happy",    label: "Happy, want to share",   emoji: "😊", color: "#FFD166" },
    { id: "lonely",   label: "Lonely",                 emoji: "😶", color: "#D8A7B1" },
    { id: "calm",     label: "Need some calm",         emoji: "🍃", color: "#A8D5BA" },
    { id: "breathe",  label: "Breathe with me",        emoji: "🫧", color: "#9ED8E6" },
    { id: "craving",  label: "Craving something",      emoji: "🍨", color: "#F6A6B2" },
    { id: "meet",     label: "Jom, meet up",           emoji: "☕", color: "#D7A86E" },
    // added later
    { id: "tired",     label: "Tired",                 emoji: "😴", color: "#A3A6C2" },
    { id: "nervous",   label: "Nervous",               emoji: "😬", color: "#7FC4C0" },
    { id: "bored",     label: "Bored",                 emoji: "🥱", color: "#CDB99B" },
    { id: "excited",   label: "Excited",               emoji: "🤩", color: "#5FC8F2" },
    { id: "proud",     label: "Proud of myself",       emoji: "🌟", color: "#D9B04A" },
    { id: "grateful",  label: "Grateful",              emoji: "🌸", color: "#F4B6C8" },
    { id: "celebrate", label: "Celebrate!",            emoji: "🎉", color: "#FF8A5B" },
    { id: "laugh",     label: "Need a laugh",          emoji: "😂", color: "#B7E04F" },
    { id: "thinking",  label: "Thinking of you",       emoji: "💫", color: "#F3DFA8" },
    { id: "love",      label: "Love you",              emoji: "💗", color: "#E8688F" }
  ]
};
