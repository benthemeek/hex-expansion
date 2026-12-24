/*
MODULE: globe-demo.js
ROLE: Part (of globe.html)
PURPOSE: The globe demo page: builds a round hex world (globe-geo.js), shows it turning (globe-view.js), and explains the tile that was clicked (hexagon or pentagon, terrain, city, how many tiles it touches). Size, new world, spin, pentagon outlines and zoom buttons.
INPUT: the page's controls (#size, #new, #spin, #pents, #zin, #zout) and clicks on #globe.
OUTPUT: the globe on the canvas and the tile description in #info.
DEPENDENCIES: globe-geo.js, globe-view.js.
*/
"use strict";
// Globe demo page: builds a world, shows it, and explains the tile that was clicked.
const $ = (id) => document.getElementById(id);
const NAMES = ["", "Blue", "Red", "Orange", "Purple", "Wild"];
let seed = 1 + Math.floor(Math.random() * 99999), world = Globe.build(+$("size").value, seed);
const info = (t) => {
  if (!t) { $("info").innerHTML = "Click a tile."; return; }
  const kinds = { water: "sea", plain: "grassland", forest: "forest", hill: "hills (raised)", ice: "polar ice" };
  $("info").innerHTML = `<b>Tile ${t.id + 1}</b> of ${world.tiles.length}: ${t.pent ? "<b>pentagon</b> (one of the 12 a ball needs; always a mountain peak)" : "hexagon"}<br>
    ${kinds[t.terrain]}${t.city ? ` · <b>${NAMES[t.city]} ${t.city === 5 ? "city" : "home city"}</b>` : t.owner ? ` · ${NAMES[t.owner]}'s land` : ""}<br>
    Touches <b>${t.nb.length}</b> tiles (outlined in yellow).`;
};
const view = GlobeView.create($("globe"), world, { onPick: info });
const rebuild = () => { world = Globe.build(+$("size").value, seed); view.set({ world }); info(null); };
$("size").onchange = rebuild;
$("new").onclick = () => { seed = 1 + Math.floor(Math.random() * 99999); rebuild(); };
$("spin").onchange = (e) => view.set({ spin: e.target.checked });
$("pents").onchange = (e) => view.set({ pents: e.target.checked });
$("zin").onclick = () => view.zoomBy(1.2); $("zout").onclick = () => view.zoomBy(1 / 1.2);
