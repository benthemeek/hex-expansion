/*
MODULE: panelboxes.js
ROLE: Part (of the game page)
PURPOSE: Puts a small eye button at the top right of every box in the side panel (Map, You, Sides, Build, Land, Dice,
         Log). Clicking it folds the box down to a one-line title; clicking again opens it. Which boxes are folded is
         remembered on this device. At first only Map, You and Sides are open (less to redraw: the game skips filling a
         folded box, and redraws once when one is opened).
INPUT: The #panel > section.card boxes in index.html, each with a data-title; clicks on the eye buttons.
OUTPUT: An eye button and a title line in each box; the box's data-hidden attribute (style.css hides its contents);
        localStorage "panelHidden3" (the titles of the folded boxes); a "panelbox-open" event on document when a box opens;
        window.PanelBoxes = {newGame} (folds Dice and Log again at the start of each game).
DEPENDENCIES: index.html (the boxes and their data-title), style.css (.pb-eye, .pb-title, [data-hidden] rules).
*/
(function () {
  "use strict";
  const DEFAULT_HIDDEN = ["Build", "Land", "Dice", "Log"];   // at first only Map, You and Sides are open
  let hidden = DEFAULT_HIDDEN.slice();
  try { const saved = localStorage.getItem("panelHidden3"); if (saved) hidden = JSON.parse(saved); } catch (_) { hidden = DEFAULT_HIDDEN.slice(); }
  const save = () => { try { localStorage.setItem("panelHidden3", JSON.stringify(hidden)); } catch (_) { /* no storage: this visit only */ } };

  // A new game: the Dice and Log boxes fold again (like the side scoreboards, they start hidden in every game).
  const boxes = [];
  function newGame() {
    for (const b of boxes) if (["Dice", "Log"].includes(b.name) && !b.box.hasAttribute("data-hidden")) b.set(true);
    hidden = [...new Set(hidden.concat(["Dice", "Log"]))]; save();
  }

  function start() {
    for (const box of document.querySelectorAll("#panel > section.card[data-title]")) {
      const name = box.dataset.title;
      const title = document.createElement("div");
      title.className = "pb-title"; title.textContent = name;
      const eye = document.createElement("button");
      eye.type = "button"; eye.className = "pb-eye"; eye.textContent = "👁";
      const set = (off) => {
        if (off) box.setAttribute("data-hidden", ""); else box.removeAttribute("data-hidden");
        eye.title = off ? `Show ${name}` : `Hide ${name}`;
      };
      eye.addEventListener("click", (e) => {
        e.stopPropagation();
        const off = !box.hasAttribute("data-hidden");
        set(off);
        hidden = hidden.filter((n) => n !== name); if (off) hidden.push(name);
        save();
        if (!off) document.dispatchEvent(new Event("panelbox-open"));   // the game fills it in now (it skips folded boxes)
      });
      box.prepend(title); box.prepend(eye);
      boxes.push({ name, box, set });
      set(hidden.includes(name));
    }
  }
  window.PanelBoxes = { newGame };
  start();   // the script tag sits after the panel, so the boxes already exist: fold them before the first redraw
})();
