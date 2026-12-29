/*
MODULE: setuplayout.js
ROLE: Part (of game.js: the New game screen's layout on index.html)
PURPOSE: Runs the New game screen's switches: "Game options" and "Map options" each have a Simple / Advanced pair
         (one always ticked); Game options' Scenario box shows the scenario list and the one chosen; the Simple graphics
         button next to Music. It only shows, hides and fills in the screen's own fields: game.js, mapoptions.js and
         gameoptions.js read those fields exactly as before.
INPUT: index.html elements #gamesimple/#gameadv/#gameadvopts (with Game rules #setrules inside), #mapsimple/#setcustom (Advanced map)/#mapbasic, #setscen-on,
       #scenpick/#scenlist/#scenchosen, the hidden #setscenario select (filled by game.js), the hidden #setsimple box,
       #setsimplebtn; the #setup dialog opening (to match the fields game.js has just set).
OUTPUT: shows/hides those parts; sets #setscenario (firing "change", so scenarioinfo.js, mapoptions.js and gameoptions.js
        update) and #setcustom / #setsimple; going back to Simple game options unticks custom Game rules. No globals.
DEPENDENCIES: game.js (loaded first: fills #setscenario, resets the fields when the screen opens).
*/
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const fire = (el) => el.dispatchEvent(new Event("change", { bubbles: true }));
  if (!$("setup") || !$("gamesimple")) return;

  // A Simple / Advanced pair: ticking one unticks the other; unticking one ticks the other (one is always on).
  function pair(simple, adv, after) {
    simple.addEventListener("change", () => { adv.checked = !simple.checked; fire(adv); after(); });
    adv.addEventListener("change", () => { simple.checked = !adv.checked; after(); });
  }
  const gameShow = () => {
    $("gameadvopts").hidden = !$("gameadv").checked;
    // Simple = the usual rules: custom Game rules (inside Advanced) can't stay on out of sight.
    if (!$("gameadv").checked && $("setrules").checked) { $("setrules").checked = false; fire($("setrules")); }
  };
  pair($("gamesimple"), $("gameadv"), gameShow);
  pair($("mapsimple"), $("setcustom"), () => {});   // Advanced map = #setcustom: mapoptions.js shows the extra boxes

  // Scenario: a button per scenario; the chosen one goes into the hidden #setscenario select.
  const sel = $("setscenario");
  function list() {
    if ($("scenlist").childElementCount) return;
    for (const o of sel.options) {
      if (!o.value) continue;
      const b = document.createElement("button");
      b.type = "button"; b.className = "scenbtn"; b.dataset.id = o.value; b.textContent = o.textContent;
      b.addEventListener("click", () => { sel.value = o.value; fire(sel); scenShow(); });
      $("scenlist").appendChild(b);
    }
  }
  function scenShow() {
    const on = $("setscen-on").checked, id = sel.value;
    $("scenpick").hidden = !on;
    const opt = [...sel.options].find((o) => o.value === id && id);
    $("scenchosen").textContent = opt ? opt.textContent : "none yet: pick one below";
    for (const b of $("scenlist").children) b.classList.toggle("on", b.dataset.id === id);
    // A scenario brings its own map: Size and Type are set by it.
    for (const el of $("mapbasic").querySelectorAll("select")) el.disabled = !!id;
    $("mapsimple").disabled = !!id;
  }
  $("setscen-on").addEventListener("change", () => {
    list();
    if (!$("setscen-on").checked && sel.value) { sel.value = ""; fire(sel); }
    scenShow();
  });
  sel.addEventListener("change", scenShow);

  // Simple graphics button: flips the hidden box that game.js applies when the game starts.
  function gfxShow() {
    const on = $("setsimple").checked;
    $("setsimplebtn").querySelector(".lbl").textContent = `Simple graphics: ${on ? "on" : "off"}`;
    $("setsimplebtn").classList.toggle("off", !on);
  }
  $("setsimplebtn").addEventListener("click", () => { $("setsimple").checked = !$("setsimple").checked; gfxShow(); });

  // Each time the screen opens, game.js has just reset the fields: match the switches to them.
  function sync() {
    if (!$("setup").open) return;
    $("mapsimple").checked = !$("setcustom").checked;
    $("setscen-on").checked = !!sel.value;
    if (sel.value) list();
    gameShow(); scenShow(); gfxShow();
  }
  new MutationObserver(sync).observe($("setup"), { attributes: true, attributeFilter: ["open"] });
  sync();
})();
