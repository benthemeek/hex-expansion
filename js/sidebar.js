/*
MODULE: sidebar.js
ROLE: Part (of index.html)
PURPOSE: Hides the whole side panel so the map fills the width, and brings it back. While hidden, End turn, the Menu and your resources and army supply stay in a small bar at the top right. Wide screens only: on phones the panel already sits below the map.
INPUT: Clicks on #sidetoggle (made here, in the panel's top bar); #bank and #armies (numbers filled in by game.js).
OUTPUT: The class "no-side" on <body> (rules in depth.css); #sidestat (copies of the two numbers); localStorage "sidebar" ("on" / "off").
DEPENDENCIES: index.html (#panel .topbar), depth.css; camera.js refits the map by itself when the board changes size.
*/
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id), bar = document.querySelector("#panel .topbar");
  let open = true;
  try { open = localStorage.getItem("sidebar") !== "off"; } catch (_) { /* no storage: open */ }

  const btn = document.createElement("button"), stat = document.createElement("span");
  btn.id = "sidetoggle"; btn.type = "button"; stat.id = "sidestat";
  bar.prepend(stat); bar.append(btn);

  function show() {
    document.body.classList.toggle("no-side", !open);
    btn.textContent = open ? "Hide »" : "« Show panel";
    btn.title = open ? "Hide the side panel" : "Show the side panel";
    btn.setAttribute("aria-label", btn.title); btn.setAttribute("aria-expanded", open);
  }
  const numbers = () => { stat.textContent = `💰 ${$("bank").textContent}  ⚔ ${$("armies").textContent}`; };
  btn.addEventListener("click", () => {
    open = !open; show();
    try { localStorage.setItem("sidebar", open ? "on" : "off"); } catch (_) { /* this visit only */ }
  });
  const watch = new MutationObserver(numbers);
  for (const id of ["bank", "armies"]) watch.observe($(id), { childList: true, characterData: true, subtree: true });
  numbers(); show();
})();
