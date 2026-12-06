/*
 * Arafat Bgmi Studio: intro loading screen + About panel.
 * Plain JavaScript, no libraries. Loaded before the portrait engine.
 *
 * The loader stays up until the page has loaded AND the portrait engine reports
 * "portrait:ready", but never longer than MAX_MS, so it can't get stuck. When it
 * leaves it fires "studio:revealed" so the portrait's opening reveal plays on cue.
 */
(() => {
  "use strict";

  const MIN_MS = 2600;   // long enough for the title to decode and the bar to fill
  const MAX_MS = 8000;   // failsafe: always leave after this
  const FADE_MS = 950;   // matches the CSS transition on #loader
  const GLYPHS = "!<>-_\\/[]{}=+*^?#%@$&01";   // same character set as the portrait's decode effect
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const loader = document.getElementById("loader");
  const fill = document.getElementById("ld-fill");
  const pct = document.getElementById("ld-pct");
  const status = document.getElementById("ld-status");

  // ---------- Loading screen ----------
  if (loader) {
    const t0 = performance.now();
    const minMs = reduceMotion ? 900 : MIN_MS;
    let stage = 0.25;          // how far the real loading has got (0..1)
    let shown = 0;             // what the bar shows
    let finished = false;
    let loaded = false, ready = !!window.__portraitReady;

    const setStage = () => { stage = ready ? 1 : loaded ? 0.65 : 0.25; };
    let label = "";
    const setLabel = (text) => { if (text !== label) { label = text; status.textContent = text; } };
    window.addEventListener("load", () => { loaded = true; setStage(); }, { once: true });
    window.addEventListener("portrait:ready", () => { ready = true; setStage(); }, { once: true });
    if (document.readyState === "complete") loaded = true;
    setStage();

    // Titles decode from code-like glyphs into the real letters, left to right.
    const chars = [];
    if (!reduceMotion) {
      document.querySelectorAll(".ld-word").forEach((word) => {
        const text = word.textContent;
        word.textContent = "";
        for (const c of text) {
          const s = document.createElement("span");
          s.className = "ld-ch";
          s.textContent = c;
          word.appendChild(s);
          chars.push({ el: s, final: c });
        }
      });
      // Lock each slot to its final width so scrambling never shifts the layout.
      chars.forEach((c) => { c.el.style.width = c.el.getBoundingClientRect().width + "px"; });
    }
    const decodeMs = 1500;

    let last = t0;
    function tick(now) {
      if (finished) return;
      const elapsed = now - t0;
      const dt = Math.min(now - last, 250); last = now;   // time-based, so slow devices animate at the same pace

      chars.forEach((c, i) => {
        const settle = 250 + (i / chars.length) * decodeMs;   // when this letter locks in
        if (elapsed >= settle) {
          if (c.el.textContent !== c.final) { c.el.textContent = c.final; c.el.classList.remove("scr"); }
        } else {
          c.el.textContent = GLYPHS[(Math.random() * GLYPHS.length) | 0];
          c.el.classList.add("scr");
        }
      });

      // The bar can't outrun the clock, and can't pass what has really loaded.
      const clock = 0.1 + 0.9 * Math.min(elapsed / minMs, 1);
      const target = Math.min(stage, clock);
      shown += (target - shown) * (1 - Math.exp(-dt / 140));
      if (target >= 1 && shown > 0.99) shown = 1;
      fill.style.transform = "scaleX(" + shown.toFixed(4) + ")";
      pct.textContent = Math.round(shown * 100) + "%";
      setLabel(ready && shown >= 0.99 ? "Ready" : loaded || shown > 0.3 ? "Loading portrait" : "Preparing canvas");

      if (shown >= 1 && elapsed >= minMs) return finish();
      if (elapsed >= MAX_MS) return finish(true);
      requestAnimationFrame(tick);
    }

    function finish(forced) {
      if (finished) return;
      finished = true;
      if (forced) { fill.style.transform = "scaleX(1)"; pct.textContent = "100%"; setLabel("Ready"); }
      chars.forEach((c) => { c.el.textContent = c.final; c.el.classList.remove("scr"); });
      loader.classList.add("is-done");
      window.dispatchEvent(new Event("studio:revealed"));
      setTimeout(() => loader.remove(), FADE_MS + 100);
    }

    requestAnimationFrame(tick);
    // Backup in case the tab is hidden and animation frames are paused.
    setTimeout(() => finish(true), MAX_MS + 1500);
  }

  // ---------- About panel ----------
  const about = document.getElementById("about");
  const openBtn = document.getElementById("about-open");
  const closeBtn = document.getElementById("about-close");
  if (!about || !openBtn || !closeBtn) return;

  const isOpen = () => !about.hidden;
  const open = () => { about.hidden = false; closeBtn.focus(); };
  const close = () => { about.hidden = true; openBtn.focus(); };

  openBtn.addEventListener("click", open);
  closeBtn.addEventListener("click", close);
  about.addEventListener("click", (e) => { if (e.target === about) close(); });

  // While the panel is open, keep keyboard focus inside it and don't let the
  // portrait's shortcut keys (T, S, R, D, C) fire behind it.
  window.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    if (e.key === "Escape") { close(); }
    else if (e.key === "Tab") {
      const items = [...about.querySelectorAll("a[href], button")];
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      return;
    }
    e.stopPropagation();
  }, true);
})();
