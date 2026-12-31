// Shared audio: rain volume (so it can be lowered under the voice) and the breathing voice clips.
// Uses Web Audio because iPhones ignore <audio>.volume.
window.Sound = (function () {
  const RAIN_LEVEL = 0.5, RAIN_DUCKED = 0.12;
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, rainGain = null, voice = null;
  const clips = {};   // name -> Promise of AudioBuffer (null if the file is missing)

  // Call from a tap: browsers only start sound after one.
  function unlock() {
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state !== "running") ctx.resume().catch(function () {});
    return ctx;
  }

  function routeRain(audio) {
    if (!unlock()) { audio.volume = RAIN_LEVEL; return; }
    rainGain = ctx.createGain();
    rainGain.gain.value = RAIN_LEVEL;
    ctx.createMediaElementSource(audio).connect(rainGain);
    rainGain.connect(ctx.destination);
  }

  function fadeRain(level, seconds) {
    if (!rainGain) return;
    const g = rainGain.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(level, t + seconds);
  }

  function load(name, src) {
    if (!clips[name]) {
      clips[name] = fetch(src)
        .then(function (r) { if (!r.ok) throw new Error("missing"); return r.arrayBuffer(); })
        .then(function (data) {
          return new Promise(function (ok, fail) { ctx.decodeAudioData(data, ok, fail); });
        })
        .catch(function () { delete clips[name]; return null; });
    }
    return clips[name];
  }

  function stopVoice() {
    if (voice) { voice.onended = null; try { voice.stop(); } catch (e) { /* already stopped */ } voice = null; }
    fadeRain(RAIN_LEVEL, 0.8);
  }

  // Lower the rain, say the line, bring the rain back. Silent if the clip isn't there.
  // stillWanted() guards against a slow first download finishing after she has stopped.
  function say(name, src, stillWanted) {
    if (!unlock()) return;
    load(name, src).then(function (buffer) {
      if (!buffer || !stillWanted()) return;
      stopVoice();
      fadeRain(RAIN_DUCKED, 0.25);
      voice = ctx.createBufferSource();
      voice.buffer = buffer;
      const loud = ctx.createGain();
      loud.gain.value = 1.8;   // the clips are recorded quietly
      voice.connect(loud);
      loud.connect(ctx.destination);
      voice.onended = function () { voice = null; fadeRain(RAIN_LEVEL, 0.8); };
      voice.start();
    });
  }

  return { unlock: unlock, routeRain: routeRain, load: load, say: say, stopVoice: stopVoice };
})();
