/*
MODULE: music.js
ROLE: Part (of index.html)
PURPOSE: Background music, all free to use (see the Credits screen): three CC0 tracks from OpenGameArt.org, "Battle Theme A" (cynicmusic) on the
         New game screen, "Unexplored Expansion" (Bo Jingles, from TAD's "Unexplored") while a game is played, and
         "Victory Theme for RPG" (cynicmusic) once when you win, and "Taps" (U.S. Army bugle call, public domain) once when you lose. The menu and game tracks loop. Music is on by default; the
         Music switch is kept on this device (localStorage "music" = "off" when switched off; the old "0" counts as off too).
         Replaces the earlier synthesized medieval medley (kept in js/morgue/music.js.bak-medieval-synth).
         Browsers won't start sound before the visitor's first click, tap or key press on a page, so a track asked for
         before that waits and starts on that first touch.
INPUT: Music.play("menu" | "game" | "victory" | "defeat" | null); Music.setOn(true|false); Music.on(); Music.onChange(fn).
OUTPUT: window.Music = {play, setOn, on, onChange}; plays music/battle-theme-a.mp3, music/unexplored-expansion.mp3, music/victory.mp3, music/taps.mp3.
DEPENDENCIES: none (the browser's <audio>).
*/
(function () {
  "use strict";
  const TRACKS = {
    menu: { src: "music/battle-theme-a.mp3", loop: true, volume: 0.45 },
    game: { src: "music/unexplored-expansion.mp3", loop: true, volume: 0.35 },
    victory: { src: "music/victory.mp3", loop: false, volume: 0.5 },
    defeat: { src: "music/taps.mp3", loop: false, volume: 0.5 },
  };
  const players = {};                 // name -> <audio>, made the first time it is needed
  let want = null;                    // the track that should be playing now (null = silence)
  let playing = null;                 // the track actually sounding
  let on = true;
  try { const v = localStorage.getItem("music"); on = v !== "off" && v !== "0"; } catch (e) { /* private mode */ }   // "0" = switched off under the old music
  const listeners = [];

  function player(name) {
    if (!players[name]) {
      const t = TRACKS[name], a = new Audio(t.src);
      a.loop = t.loop; a.volume = t.volume; a.preload = name === "menu" ? "auto" : "none";
      players[name] = a;
    }
    return players[name];
  }

  function stopAll(except) {
    for (const n of Object.keys(players)) if (n !== except) { players[n].pause(); players[n].currentTime = 0; }
  }

  // Make what is sounding match `want` (and the on/off switch).
  function sync() {
    if (!on || !want) { stopAll(null); playing = null; return; }
    if (playing === want && !player(want).paused) return;
    stopAll(want);
    const a = player(want), name = want;
    if (playing !== name) a.currentTime = 0;
    const p = a.play();
    if (p && p.catch) p.then(() => { playing = name; }).catch(() => { playing = null; waitForTouch(); });   // blocked until a first click
    else playing = name;
  }

  let waiting = false;
  function waitForTouch() {
    if (waiting) return;
    waiting = true;
    const go = () => {
      waiting = false;
      ["pointerdown", "keydown", "touchstart"].forEach((e) => document.removeEventListener(e, go, true));
      sync();
    };
    ["pointerdown", "keydown", "touchstart"].forEach((e) => document.addEventListener(e, go, true));
  }

  function play(name) {
    want = name && TRACKS[name] ? name : null;
    sync();
  }

  function setOn(v) {
    on = !!v;
    try { localStorage.setItem("music", on ? "on" : "off"); } catch (e) { /* private mode */ }
    sync();
    listeners.forEach((f) => f(on));
  }

  window.Music = { play, setOn, on: () => on, onChange: (f) => listeners.push(f) };
})();
