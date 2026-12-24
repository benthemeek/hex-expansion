/*
MODULE: dock.js
ROLE: Part (of the game page)
PURPOSE: The floating bar for phones (iPhone-sized screens, up to 900px wide): stays at the bottom of the screen
         while you zoom and drag the map, with your resources and army supply, a Build button (opens the five
         build buttons above the bar), an Info button (jumps to the side panel and back), and a big End turn.
         Also shows the hint line ("what a tap here would do") just above the bar. It only copies and clicks the
         page's own buttons, so the rules and the desktop layout are untouched.
INPUT: The page's #bank, #armies, #endturn, #hint, .bbtn buttons and #panel (watched for changes); taps.
OUTPUT: The #dock bar (index.html) kept up to date; clicks passed on to the real buttons.
DEPENDENCIES: index.html (#dock markup), style.css (.dock styles, shown only on narrow screens).
*/
(() => {
  const $ = (id) => document.getElementById(id);

  function start() {
    const dock = $("dock");
    if (!dock) return;
    const pop = $("dock-build"), buildBtn = $("dock-buildbtn"), endBtn = $("dock-end"), hint = $("dock-hint");

    // The five build choices, copied from the side panel's buttons (name and cost); a tap clicks the real one.
    const real = Array.from(document.querySelectorAll(".bbtn"));
    pop.innerHTML = "";
    for (const b of real) {
      const c = document.createElement("button");
      c.type = "button"; c.className = "dock-bbtn"; c.dataset.kind = b.dataset.kind;
      c.innerHTML = b.innerHTML;
      c.addEventListener("click", () => { b.click(); pop.hidden = true; sync(); });
      pop.appendChild(c);
    }

    buildBtn.addEventListener("click", () => {
      const on = real.find((b) => b.classList.contains("on"));
      if (on) { on.click(); pop.hidden = true; sync(); return; }       // building something: this cancels it
      pop.hidden = !pop.hidden;
    });
    endBtn.addEventListener("click", () => { pop.hidden = true; $("endturn").click(); });
    $("dock-info").addEventListener("click", () => {
      const panel = $("panel"), atPanel = panel.getBoundingClientRect().top < window.innerHeight * 0.5;
      (atPanel ? $("boardwrap") : panel).scrollIntoView({ behavior: "smooth", block: "start" });
    });
    document.addEventListener("click", (e) => { if (!pop.hidden && !dock.contains(e.target)) pop.hidden = true; });

    function sync() {
      $("dock-bank").textContent = $("bank").textContent;
      $("dock-army").textContent = $("armies").textContent;
      $("dock-bank").parentElement.classList.toggle("zero", $("bank").textContent === "0");
      $("dock-army").parentElement.classList.toggle("zero", $("armies").textContent === "0");
      const end = $("endturn");
      endBtn.disabled = end.disabled;
      endBtn.classList.toggle("pulse", end.classList.contains("pulse"));
      const on = real.find((b) => b.classList.contains("on"));
      buildBtn.textContent = on ? "✕ Cancel" : "🔨 Build";
      buildBtn.classList.toggle("on", !!on);
      buildBtn.disabled = real.every((b) => b.disabled);
      if (buildBtn.disabled) pop.hidden = true;
      for (const c of pop.children) {
        const b = real.find((x) => x.dataset.kind === c.dataset.kind);
        c.disabled = b.disabled; c.classList.toggle("on", b.classList.contains("on"));
      }
      hint.textContent = $("hint").textContent.replace(/^Click a hex to see what it would do, click it again to do it\. Wheel = zoom, drag = .*$/,
        "Tap a hex to see what it would do, tap it again to do it. Pinch to zoom, drag to move.");
      hint.hidden = !hint.textContent;
    }

    // Follow every change the game makes to the panel and the End turn button.
    const watch = new MutationObserver(sync);
    for (const el of [$("panel"), $("endturn")]) watch.observe(el, { subtree: true, childList: true, characterData: true, attributes: true });
    sync();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
