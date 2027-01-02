/*
MODULE: tutorial.js
ROLE: Part (of the game page)
PURPOSE: The "Play tutorial" game: a fixed Small flat map with everything in view (no fog of war, no field of view), you (Blue, in the west, 3 cities) against
         two Easy computers in the east (Red and Orange, 2 cities each). Three boxes of tips cover the map at the start; the player closes each
         with its ✕ to begin, and after that it is an ordinary game.
INPUT: Tutorial.render(game) after every redraw (game.js); game.tutorial is true in a tutorial game.
OUTPUT: window.Tutorial = {GAME (what game.js starts: seed, size, seats, options), render}; shows or hides #tutorbox (index.html; styles in depth.css).
DEPENDENCIES: none. Map 22 was picked by test games: all three sides are joined by land and Blue won all 4 (2 with good play, 2 with Easy play).
*/
(function () {
  "use strict";
  const GAME = { seed: 22, size: "small", shape: "flat", seats: { 1: "human", 2: "turtle", 3: "turtle", 4: "off" },
    options: { tutorial: true, fogOff: true, fov: false, layout: "mirror", startCities: { 2: 2, 3: 2 } } };
  const box = document.getElementById("tutorbox");
  const cards = box ? [...box.querySelectorAll(".tutorcard")] : [];
  let game = 0;                                            // the tutorial game the boxes were shown for
  function render(g) {
    if (!box) return;
    if (!g || !g.tutorial) { box.hidden = true; return; }
    if (game === g) return;
    game = g; for (const c of cards) c.hidden = false;     // a new tutorial, or Restart this map: all three again
    box.hidden = false; cards[0].querySelector("button").focus();
  }
  for (const c of cards) c.querySelector("button").addEventListener("click", (e) => {
    e.stopPropagation(); c.hidden = true;
    const next = cards.find((x) => !x.hidden);
    if (next) next.querySelector("button").focus(); else box.hidden = true;
  });
  // Until the last box is closed, the game's keys (E or Enter = End turn, N = New game) do nothing.
  window.addEventListener("keydown", (e) => { if (box && !box.hidden) e.stopPropagation(); }, true);
  window.Tutorial = { GAME, render };
})();
