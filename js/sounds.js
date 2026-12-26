/*
MODULE: sounds.js
ROLE: Part (of index.html)
PURPOSE: Sound effects, made on the fly with the browser's Web Audio (no sound files, nothing to download or license):
         placing an army = a double foot stomp, picking one up = a page turning, attacking = a loud door slam (the battering ram is kept as ram()),
         the start of your turn = a short trumpet call, winning = a crowd cheering "hooray", losing = a crowd booing,
         selecting a hex (the first click) = a soft "shick", placing a ship on water = a water drop,
         building = two hammer knocks, bombarding = a cannon boom, taking a city = a short cheer after the ram,
         clicking with 0 resources or armies left = a small low buzzer.
         A Mute switch is kept on this device (localStorage "muted").
INPUT: Sounds.play(name) with name "buzz" | "select" | "place" | "drop" | "pickup" | "attack" | "build" | "bomb" | "yourturn" | "capture" | "win" | "lose",
       and an optional delay in seconds.
OUTPUT: window.Sounds = {play(name, delay), setMuted(on), muted() -> true/false}.
DEPENDENCIES: none (browsers without Web Audio simply stay silent).
*/
(function () {
  "use strict";
  let ctx = null, master = null, noiseBuf = null, muted = false;
  try { muted = localStorage.getItem("muted") === "1"; } catch (e) {}

  // The audio engine starts on the first sound (browsers only allow it after a click or tap).
  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") { try { const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
    return ctx;
  }

  // Small building blocks.
  const env = (g, t, peak, attack, len) => {          // quick rise to peak, then fade out over len seconds
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + len);
  };
  function noise(t, len, filterType, freq, q, peak, attack, out) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    const g = ctx.createGain(); env(g, t, peak, attack, len);
    src.connect(f); f.connect(g); g.connect(out || master);
    src.start(t, Math.random()); src.stop(t + attack + len + 0.05);
    return f;
  }
  function tone(t, type, f0, f1, len, peak, attack, out) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
    const g = ctx.createGain(); env(g, t, peak, attack, len);
    o.connect(g); g.connect(out || master); o.start(t); o.stop(t + attack + len + 0.05);
    return o;
  }

  // Double foot stomp: two low thuds with a scuff of noise.
  function stomp(t) {
    for (const dt of [0, 0.17]) {
      tone(t + dt, "sine", 110, 42, 0.16, 0.9, 0.004);
      noise(t + dt, 0.07, "lowpass", 500, 0.7, 0.5, 0.002);
    }
  }
  // Soft "shick" for selecting a hex: a very short, quiet hiss sliding down in pitch.
  function shick(t) {
    const f = noise(t, 0.07, "bandpass", 7000, 2.5, 0.35, 0.006);
    f.frequency.exponentialRampToValueAtTime(3500, t + 0.07);
  }
  // Water drop for a ship placed on water: a quick "bloop" rising in pitch, with a tiny splash.
  function drop(t) {
    tone(t, "sine", 520, 1500, 0.09, 0.45, 0.003);
    tone(t + 0.07, "sine", 900, 1900, 0.06, 0.15, 0.003);
    noise(t, 0.05, "highpass", 2500, 0.7, 0.08, 0.002);
  }
  // A small low buzzer: nothing left to spend.
  function buzz(t) {
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "square"; o.frequency.setValueAtTime(110, t); o.frequency.linearRampToValueAtTime(95, t + 0.22);
    lp.type = "lowpass"; lp.frequency.value = 700;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
    g.gain.setValueAtTime(0.18, t + 0.18); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(lp); lp.connect(g); g.connect(master); o.start(t); o.stop(t + 0.3);
  }
  // Page turning: a papery swish rising in pitch, ending in a little flick.
  function page(t) {
    const f = noise(t, 0.3, "bandpass", 900, 1.2, 0.35, 0.12);
    f.frequency.exponentialRampToValueAtTime(3800, t + 0.38);
    noise(t + 0.36, 0.04, "highpass", 3000, 0.7, 0.3, 0.003);
  }
  // Battering ram on a door: a deep boom, the knock of heavy wood, and the door's short hollow ring, with a rattle.
  function ram(t) {
    tone(t, "sine", 95, 38, 0.45, 1.0, 0.003);                  // the deep boom
    tone(t, "triangle", 180, 120, 0.18, 0.35, 0.002);           // the wooden door's body
    noise(t, 0.12, "bandpass", 450, 1.2, 0.7, 0.001);           // the knock of wood on wood
    noise(t, 0.5, "lowpass", 220, 0.8, 0.45, 0.005);            // the rumble after
    noise(t + 0.05, 0.12, "bandpass", 2200, 3, 0.08, 0.004);    // a little rattle of the hinges
  }
  // A loud door slam: a sharp crack, the heavy wooden thump of the door in its frame, the latch clicking, a short echo.
  function slam(t) {
    noise(t, 0.035, "highpass", 900, 0.7, 0.7, 0.0008);                // the crack of impact
    tone(t, "sine", 130, 50, 0.32, 0.75, 0.002);                       // the door's heavy thump
    tone(t, "triangle", 260, 160, 0.1, 0.35, 0.001);                   // the panel's knock
    noise(t, 0.1, "bandpass", 700, 1.5, 0.55, 0.001);                  // wood on wood
    noise(t + 0.06, 0.02, "bandpass", 3200, 4, 0.3, 0.001);            // the latch clicking home
    noise(t + 0.02, 0.6, "lowpass", 600, 0.7, 0.45, 0.01);             // the room's short echo
  }
  // Hammer knocks for a building: two sharp knocks of a hammer on wood.
  function hammer(t) {
    for (const dt of [0, 0.22]) {
      tone(t + dt, "triangle", 950, 650, 0.06, 0.45, 0.001);   // the hammer head
      noise(t + dt, 0.05, "bandpass", 1800, 2, 0.5, 0.001);    // the crack of the strike
      tone(t + dt, "sine", 240, 180, 0.1, 0.3, 0.002);         // the plank's thud
    }
  }
  // Cannon boom for a bombard: a sharp crack, then a big low blast that rolls away.
  function cannon(t) {
    noise(t, 0.04, "highpass", 1500, 0.7, 0.6, 0.001);          // the crack of the shot
    tone(t, "sine", 70, 28, 0.9, 1.0, 0.004);                   // the deep blast
    noise(t, 1.3, "lowpass", 400, 0.7, 0.9, 0.006);             // the roar
    const f = noise(t + 0.1, 1.6, "lowpass", 260, 0.7, 0.35, 0.15); // the echo rolling away
    f.frequency.exponentialRampToValueAtTime(90, t + 1.8);
  }
  // Trumpet call: three quick brassy notes rising (C, E, G), the last held with a little vibrato.
  function trumpet(t) {
    const notes = [[523.3, 0, 0.11], [659.3, 0.13, 0.11], [784, 0.26, 0.42]];
    for (const [f, dt, len] of notes) {
      const s = t + dt;
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 2;
      lp.frequency.setValueAtTime(500, s); lp.frequency.exponentialRampToValueAtTime(3200, s + 0.05);
      const g = ctx.createGain(); env(g, s, 0.22, 0.03, len); lp.connect(g); g.connect(master);
      for (const det of [0, 4]) {
        const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = det;
        if (len > 0.3) {                                       // vibrato on the held note
          const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.5; lg.gain.value = 6;
          lfo.connect(lg); lg.connect(o.detune); lfo.start(s + 0.12); lfo.stop(s + len + 0.1);
        }
        o.connect(lp); o.start(s); o.stop(s + len + 0.1);
      }
    }
  }
  // One crowd voice: a buzzing sound shaped by two vowel filters that move from one vowel to another.
  function voice(t, pitch, pitchEnd, len, v1, v2, peak) {
    const o = ctx.createOscillator(); o.type = "sawtooth";
    o.frequency.setValueAtTime(pitch, t); o.frequency.linearRampToValueAtTime(pitchEnd, t + len);
    const g = ctx.createGain(); g.connect(master);                 // swell in, hold most of the way, then fade out
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.25, len * 0.2));
    g.gain.setValueAtTime(peak, t + len * 0.65); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    for (let i = 0; i < 2; i++) {
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 6;
      f.frequency.setValueAtTime(v1[i], t); f.frequency.linearRampToValueAtTime(v2[i], t + len * 0.6);
      o.connect(f); f.connect(g);
    }
    o.start(t); o.stop(t + len + 0.05);
  }
  // Crowd cheering "hoo-ray!": many voices rising in pitch, with clapping underneath (short = a city taken).
  function cheer(t, short) {
    if (short) {
      for (let i = 0; i < 12; i++) { const p = 160 + Math.random() * 180; voice(t + Math.random() * 0.2, p, p * 1.35, 2.2 + Math.random() * 0.5, [320, 800], [750, 1750], 0.5); }
      for (let i = 0; i < 32; i++) noise(t + 0.1 + Math.random() * 2.2, 0.03, "bandpass", 1500 + Math.random() * 1500, 1.5, 0.3, 0.002);   // clapping
      return;
    }
    for (let i = 0; i < 16; i++) {
      const p = 150 + Math.random() * 200, dt = Math.random() * 0.3, len = 2.8 + Math.random() * 0.6;
      voice(t + dt, p, p * (1.3 + Math.random() * 0.3), len, [320, 800], [750, 1750], 0.55);
    }
    for (let i = 0; i < 60; i++) noise(t + 0.1 + Math.random() * 3.0, 0.03, "bandpass", 1500 + Math.random() * 1500, 1.5, 0.3, 0.002);
  }
  // Crowd booing: many low voices on a long "ooo", sagging in pitch.
  function boo(t) {
    for (let i = 0; i < 16; i++) {
      const p = 85 + Math.random() * 90, dt = Math.random() * 0.3, len = 2.4 + Math.random() * 0.6;
      voice(t + dt, p, p * 0.8, len, [300, 700], [330, 760], 0.35);
    }
    noise(t, 2.6, "lowpass", 350, 0.7, 0.3, 0.4);
  }

  const SOUNDS = { buzz, select: shick, drop, place: stomp, pickup: page, attack: slam, build: hammer, bomb: cannon, yourturn: trumpet, capture: (t) => cheer(t, true), win: cheer, lose: boo };
  function play(name, delay) {
    if (muted || !SOUNDS[name]) return;
    try { if (!audio()) return; SOUNDS[name](ctx.currentTime + 0.01 + (delay || 0)); } catch (e) { /* never let a sound break the game */ }
  }
  function setMuted(on) { muted = !!on; try { localStorage.setItem("muted", muted ? "1" : "0"); } catch (e) {} }

  window.Sounds = { play, setMuted, muted: () => muted };
})();
