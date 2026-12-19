// Short (~1.5 s) mood effects that play over the dimmed screen when a jar opens.
// Each entry: kind (how particles move), n (count), plus look (sym / shape / colour).
// `warm` tints the screen like the hug jar does (r,g,b). `extra` spawns a second layer.
(function () {
  var CONF = ["#FFD166", "#F4A48A", "#7FA7D9", "#9DBF9E", "#B9A3E3", "#E8688F"];

  var FX = {
    sad:       { kind: "fall",     n: 28, shape: "drop",   color: "#9CC3F5", size: [2, 3],  dur: [0.8, 1.2], dx: 8 },
    cry:       { kind: "ring",     n: 4,  color: "#B7CCD8", delay: 0.32 },
    angry:     { kind: "rise",     n: 26, shape: "ember",  color: "#FF7B4A", size: [4, 8],  dur: [0.9, 1.4], dx: 40 },
    stressed:  { kind: "bars",     n: 5,  color: "#B9D6BA" },
    lonely:    { kind: "converge", n: 14, shape: "dot",    color: "#FFE9A8", size: [5, 9],  dur: [1.1, 1.5], reach: [40, 60] },
    doubt:     { kind: "twinkle",  n: 18, sym: "✦",        color: "#E8C872", size: [10, 22] },
    home:      { kind: "pop",      n: 1,  sym: "🏠",       size: [88, 88], warm: "201,139,107" },
    tired:     { kind: "rise",     n: 10, sym: ["z", "Z"],  color: "#C9CCE6", size: [14, 28], dur: [1.3, 1.6], dx: 25 },
    nervous:   { kind: "rise",     n: 8,  sym: "🦋",       size: [18, 28], dur: [1.3, 1.7], dx: 60 },
    bored:     { kind: "rise",     n: 14, shape: "bubble", color: "#E3D3B8", size: [10, 26], dur: [1.2, 1.6], dx: 20 },

    happy:     { kind: "fall",     n: 34, shape: "conf",   colors: CONF, dur: [1.0, 1.5], dx: 50 },
    excited:   { kind: "burst",    n: 18, sym: "✨",       size: [14, 28], reach: [20, 45] },
    proud:     { kind: "pop",      n: 1,  sym: "🌟",       size: [84, 84],
                 extra: { kind: "burst", n: 12, sym: "✨", size: [12, 22], reach: [18, 38] } },
    grateful:  { kind: "fall",     n: 16, sym: "🌸",       size: [16, 26], dur: [1.4, 1.8], dx: 40 },
    celebrate: { kind: "fall",     n: 44, shape: "conf",   colors: CONF, dur: [1.0, 1.5], dx: 60,
                 extra: { kind: "pop", n: 1, sym: "🎉", size: [80, 80] } },
    laugh:     { kind: "rise",     n: 12, sym: "😂",       size: [22, 34], dur: [1.0, 1.5], dx: 50 },

    miss:      { kind: "converge", n: 2,  shape: "dot",    color: "#D9C9FF", size: [14, 16], dur: [1.3, 1.4], two: true },
    thinking:  { kind: "rise",     n: 12, sym: "💫",       size: [18, 30], dur: [1.4, 1.8], dx: 30 },
    love:      { kind: "rise",     n: 18, sym: ["💗", "💖", "❤️", "💕"], size: [18, 34], dur: [1.2, 1.7], dx: 40,
                 warm: "232,104,143" },

    sleep:     { kind: "twinkle",  n: 22, sym: "✦",        color: "#C9D4FF", size: [8, 18],
                 extra: { kind: "pop", n: 1, sym: "🌙", size: [64, 64] } },
    calm:      { kind: "breathe",  n: 2,  color: "#A8D5BA" },
    motivate:  { kind: "rise",     n: 26, shape: "ember",  color: "#F2B134", size: [3, 6],  dur: [0.7, 1.1], dx: 12 }
  };

  function r(a, b) { return a + Math.random() * (b - a); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  function layer(host, def, jarColor) {
    for (var i = 0; i < def.n; i++) {
      var s = document.createElement("span");
      var color = def.colors ? pick(def.colors) : (def.color || jarColor);
      var size = def.size ? r(def.size[0], def.size[1]) : 0;
      var dur = def.dur ? r(def.dur[0], def.dur[1]) : 1.2;
      var delay = r(0, 0.5);
      var st = s.style;
      s.className = "fx-p fx-" + def.kind + (def.shape ? " sh-" + def.shape : "");
      st.setProperty("--c", color);
      st.setProperty("--dx", r(-(def.dx || 0), def.dx || 0).toFixed(0) + "px");
      st.setProperty("--rot", r(-120, 120).toFixed(0) + "deg");

      if (def.sym) {
        s.textContent = Array.isArray(def.sym) ? pick(def.sym) : def.sym;
        st.fontSize = size + "px";
        st.color = color;
      } else if (def.shape) {
        var w = size || 6;
        st.width = w + "px";
        st.height = (def.shape === "drop" ? w * 6 : def.shape === "conf" ? w * 1.5 : w) + "px";
        if (def.shape === "conf") { st.width = r(6, 10) + "px"; st.height = r(8, 14) + "px"; }
      }

      switch (def.kind) {
        case "fall":    st.left = r(0, 100) + "%"; break;
        case "rise":    st.left = r(0, 100) + "%"; break;
        case "twinkle": st.left = r(4, 96) + "%"; st.top = r(6, 92) + "%"; break;
        case "converge":
          var ang = def.two ? (i ? 0 : Math.PI) : r(0, Math.PI * 2);
          var reach = def.two ? 42 : r(def.reach[0], def.reach[1]);
          st.setProperty("--sx", (Math.cos(ang) * reach).toFixed(1) + "vmax");
          st.setProperty("--sy", (Math.sin(ang) * reach * (def.two ? 0 : 0.6)).toFixed(1) + "vmax");
          break;
        case "burst":
          var a2 = r(0, Math.PI * 2), d2 = r(def.reach[0], def.reach[1]);
          st.setProperty("--bx", (Math.cos(a2) * d2).toFixed(1) + "vmin");
          st.setProperty("--by", (Math.sin(a2) * d2).toFixed(1) + "vmin");
          break;
        case "ring":    delay = i * (def.delay || 0.3); break;
        case "breathe": delay = i * 0.25; break;
        case "bars":
          st.top = (36 + i * 7) + "%";
          st.setProperty("--rot", r(-55, 55).toFixed(0) + "deg");
          st.setProperty("--dy", r(-30, 30).toFixed(0) + "px");
          delay = i * 0.05;
          dur = 1.3;
          break;
        case "pop": delay = 0.05; dur = 1.5; break;
      }
      st.animationDelay = delay.toFixed(2) + "s";
      st.animationDuration = dur.toFixed(2) + "s";
      host.appendChild(s);
    }
    if (def.extra) layer(host, def.extra, jarColor);
  }

  window.FX = FX;
  window.playFx = function (host, id, jarColor) {
    host.textContent = "";
    if (FX[id]) layer(host, FX[id], jarColor);
  };
  window.clearFx = function (host) { host.textContent = ""; };
})();
