/*
MODULE: mappicker.js
ROLE: Part (of the game page's New game screen)
PURPOSE: The pictures under Map options: four map sizes (Small, Medium and Large hexagons, and the Gigantic square) and two shapes (Flat, Globe),
         each with a tick box under its picture; one of each row is always ticked. The Gigantic square is flat only: picking it ticks Flat, and
         picking Globe while it is chosen goes back to Large.
INPUT: #pick-size and #pick-shape (empty boxes in index.html), the hidden #setsize and #setshape lists (read and set by game.js, mapoptions.js); #setscenario (a
       scenario brings its own map, so the pictures are greyed out); the #setup dialog opening.
OUTPUT: fills the two boxes; sets #setsize / #setshape (firing "change"). No globals.
DEPENDENCIES: hexgrid.js (Hex.area), rules.js (Rules.SIZES), globe-geo.js (the globe picture), all loaded first; styles in depth.css (.pick).
*/
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id), sizeEl = $("setsize"), shapeEl = $("setshape");
  if (!$("pick-size") || !sizeEl || !shapeEl) return;
  const COL = ["#6fae4f", "#5f9e45", "#7cb95b", "#2f86b5"], f = (n) => n.toFixed(1);
  const poly = (pts, fill) => `<polygon points="${pts.map(([x, y]) => f(x) + "," + f(y)).join(" ")}" fill="${fill}"/>`;
  const tint = (n) => COL[(n * 7 + (n >> 2)) % 11 < 2 ? 3 : n % 3];
  // A little honeycomb of the given hexes, filling a box w by h in the middle of the picture.
  function comb(hexes, w, h, squash) {
    const at = hexes.map(([q, r]) => [Math.sqrt(3) * (q + r / 2), 1.5 * r * squash]), mx = Math.max(...at.map((p) => p[0])) + 0.9, my = Math.max(...at.map((p) => p[1])) + squash, k = Math.min(w / 2 / mx, h / 2 / my);
    return at.map(([x, y], n) => poly([0, 1, 2, 3, 4, 5].map((i) => { const a = Math.PI / 3 * i + Math.PI / 6; return [48 + (x + Math.cos(a) * 0.92) * k, 36 + (y + Math.sin(a) * 0.92 * squash) * k]; }), tint(n))).join("");
  }
  const block = (o) => window.Hex.area(o).spots;
  function ball() {
    const G = window.Globe.geometry(3), c = Math.cos(0.45), s = Math.sin(0.45), turn = ([x, y, z]) => [x, y * c - z * s, y * s + z * c];
    return `<circle cx="48" cy="36" r="32" fill="#1d5f86"/>` + G.c.map((v, i) => (turn(v)[2] < 0.05 ? "" : poly(G.corners[i].map((q) => { const p = turn(q.map((a, j) => a * 0.94 + v[j] * 0.06)); return [48 + p[0] * 32, 36 - p[1] * 32]; }), tint(i)))).join("");
  }
  const SIZES = [["small", "Small", comb(block({ radius: 2 }), 40, 40, 1)], ["medium", "Medium", comb(block({ radius: 3 }), 54, 54, 1)], ["large", "Large", comb(block({ radius: 4 }), 70, 70, 1)],
    ["giant", "Gigantic square", comb(block({ wide: [5, 5] }), 94, 70, 1)]];
  const SHAPES = [["flat", "Flat", comb(block({ wide: [4, 4] }), 92, 50, 0.6)], ["globe", "Globe", ball()]];
  const fill = (box, name, all) => { box.innerHTML = all.map(([v, txt, pic]) => `<label class="pick"><svg viewBox="0 0 96 72" aria-hidden="true">${pic}</svg><span class="pick-name">${txt}</span><span class="pick-note small"></span><input type="radio" name="${name}" value="${v}"></label>`).join(""); };
  fill($("pick-size"), "picksize", SIZES); fill($("pick-shape"), "pickshape", SHAPES);

  const count = (v, globe) => { const Z = window.Rules.SIZES[v]; return globe && Z.globe ? 10 * Z.globe * Z.globe + 2 : window.Hex.area(Z).spots.length; };
  function show() {                                      // match the pictures to the two lists
    const off = !!$("setscenario").value, globe = shapeEl.value === "globe";
    for (const [box, el] of [[$("pick-size"), sizeEl], [$("pick-shape"), shapeEl]]) {
      box.classList.toggle("off", off);
      for (const i of box.querySelectorAll("input")) { i.checked = i.value === el.value; i.disabled = off; }
    }
    for (const i of $("pick-size").querySelectorAll("input")) i.parentNode.querySelector(".pick-note").textContent = `${count(i.value, globe)} hexes` + (window.Rules.SIZES[i.value].globe ? "" : ", flat");
  }
  const set = (el, v) => { if (el.value === v) return; el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); };
  $("pick-size").addEventListener("change", (e) => { e.stopPropagation(); if (!window.Rules.SIZES[e.target.value].globe) set(shapeEl, "flat"); set(sizeEl, e.target.value); show(); });
  $("pick-shape").addEventListener("change", (e) => { e.stopPropagation(); if (e.target.value === "globe" && !window.Rules.SIZES[sizeEl.value].globe) set(sizeEl, "large"); set(shapeEl, e.target.value); show(); });
  for (const id of ["setscenario", "setscen-on"]) $(id).addEventListener("change", () => setTimeout(show));
  new MutationObserver(show).observe($("setup"), { attributes: true, attributeFilter: ["open"] });   // the screen opens with the lists just reset
  show();
})();
