/* ==========================================================================
   Sonarium · Modo Navideño Inmersivo (hielo quebradizo, nieve interactiva con
   el cursor, muñequito acogedor, esferas de cuadernos, bokeh GPU y PWA)
   - Vigencia anual: 1 de diciembre al 7 de enero inclusive (hora local).
   - Clave de estado anclada al año de diciembre: "sonarium.xmas.<añoDic>".
   - Parámetros de prueba: ?xmas=intro | ?xmas=on | ?xmas=bye | ?xmas=off
   ========================================================================== */
(function () {
  "use strict";

  var CLEF_D = "M434 2Q464 -103 464 -170Q464 -223 427.0 -257.0Q390 -291 337 -291Q287 -291 250.0 -261.5Q213 -232 213 -190Q213 -160 233.5 -133.5Q254 -107 283.5 -107.0Q313 -107 331.5 -128.5Q350 -150 350 -178Q350 -240 280 -240Q298 -268 338 -268Q353 -268 368.5 -263.5Q384 -259 401.0 -248.0Q418 -237 428.5 -213.5Q439 -190 439 -157Q439 -136 411 -6Q389 -12 356 -12Q259 -12 189.5 60.0Q120 132 120 232Q120 267 131.5 303.0Q143 339 157.5 366.5Q172 394 200.5 428.5Q229 463 248.5 483.5Q268 504 303 539Q280 621 280 689Q280 779 313.0 839.5Q346 900 379 900Q389 900 401.5 887.0Q414 874 426.0 851.0Q438 828 446.5 790.5Q455 753 455 710Q455 551 342 447L368 329Q384 332 397 332Q458 332 500.0 282.5Q542 233 542 162Q542 44 434 2ZM426 746Q426 801 394 801Q358 801 333.0 748.0Q308 695 308 630Q308 588 321 557Q359 580 392.5 639.5Q426 699 426 746ZM498 128Q498 183 466.0 216.0Q434 249 383 249L428 23Q498 52 498 128ZM407 17 361 247Q334 241 311.5 214.0Q289 187 289 158Q289 143 295.0 128.5Q301 114 309.5 104.0Q318 94 327.0 86.0Q336 78 342.0 74.5Q348 71 348 71L340 66Q307 75 277.5 106.0Q248 137 248 184Q248 231 277.5 270.5Q307 310 343 323L325 430Q168 299 168 177Q168 104 223.0 55.0Q278 6 348 6Q365 6 407 17Z";

  function hatSvg(gradId) {
    return '<g class="xm-hat-g">' +
      '<path d="M294 -846 C318 -965, 434 -992, 502 -896 C512 -882, 515 -864, 504 -856 C462 -884, 412 -868, 388 -826 Z" fill="url(#' + gradId + ')" stroke="rgba(255,255,255,.35)" stroke-width="6" stroke-linejoin="round"/>' +
      '<path d="M276 -840 C328 -864, 396 -856, 444 -818 C456 -808, 452 -786, 434 -784 C382 -812, 326 -818, 280 -802 C264 -798, 260 -832, 276 -840 Z" fill="#f7fbff" stroke="rgba(180,220,255,.65)" stroke-width="5"/>' +
      '<circle cx="512" cy="-862" r="30" fill="#ffffff" stroke="rgba(195,228,255,.7)" stroke-width="5"/>' +
    '</g>';
  }

  var CRACKS_SVG =
    '<svg class="xm-cracks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M50 50 L51 34 L54 18 L54 0"/>' +
      '<path d="M50 50 L68 49 L86 47 L100 46"/>' +
      '<path d="M50 50 L52 68 L55 86 L56 100"/>' +
      '<path d="M50 50 L31 58 L14 65 L0 70"/>' +
      '<path d="M50 50 L32 47 L15 44 L0 42"/>' +
      '<path class="sub" d="M51 34 L40 24 L32 14"/>' +
      '<path class="sub" d="M68 49 L76 34 L84 22"/>' +
      '<path class="sub" d="M52 68 L66 76 L78 86"/>' +
      '<path class="sub" d="M31 58 L24 76 L18 90"/>' +
      '<path class="sub" d="M32 47 L22 33 L12 24"/>' +
    '</svg>';

  /* Nieve esponjosa visible en el borde superior del panel principal (estilo Duolingo/Claude) + hielo en esquinas */
  var PANEL_FROST_SVG =
    '<svg viewBox="0 0 1200 32" preserveAspectRatio="none" aria-hidden="true">' +
      '<path class="xm-drift-shade" fill="rgba(182,226,255,.46)" d="M0 0 H1200 V14 C1152 24, 1106 8, 1045 15 C982 22, 922 7, 860 13 C794 20, 736 6, 668 12 C600 18, 534 6, 464 13 C396 20, 336 7, 266 14 C196 22, 132 8, 72 16 C34 21, 14 14, 0 18 Z"/>' +
      '<path class="xm-drift-top" fill="rgba(246,252,255,.88)" d="M0 0 H1200 V9 C1152 17, 1106 5, 1045 10 C982 15, 922 4, 860 8 C794 14, 736 3, 668 8 C600 13, 534 3, 464 9 C396 14, 336 4, 266 9 C196 15, 132 5, 72 11 C34 15, 14 10, 0 13 Z"/>' +
      '<path class="xm-ice-line" d="M8 10 L42 20 M24 14 L34 26 M1192 10 L1158 20 M1176 14 L1166 26" fill="none" stroke="rgba(226,246,255,.65)" stroke-width="1.6" stroke-linecap="round"/>' +
    '</svg>';

  /* Nieve esponjosa + pequeño muñequito de nieve sobre el buscador (#searchInput) */
  var SEARCH_SNOW_SVG =
    '<svg viewBox="0 0 320 26" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M6 24 C36 18, 74 22, 118 20 C162 18, 206 23, 248 18 C274 15, 298 15, 314 23 C316 25, 314 26, 308 26 L10 26 C5 26, 4 25, 6 24 Z" fill="rgba(196,232,255,.62)"/>' +
      '<path d="M6 23 C36 17, 74 20, 118 19 C162 17, 206 21, 248 16 C274 13, 298 13, 314 22 C315 24, 312 25, 308 25 L10 25 C6 25, 5 24, 6 23 Z" fill="rgba(250,253,255,.95)"/>' +
      '<g class="xm-snowman" transform="translate(274 -12)">' +
        '<ellipse cx="14" cy="30" rx="9" ry="7.5" fill="#f7fbff" stroke="#cfe4f8" stroke-width=".8"/>' +
        '<circle cx="14" cy="20" r="6.5" fill="#ffffff" stroke="#d4e6f8" stroke-width=".8"/>' +
        '<circle cx="14" cy="11.5" r="5" fill="#ffffff" stroke="#d4e6f8" stroke-width=".8"/>' +
        '<path d="M9.2 15.2 Q14 17.5 18.8 15.2" fill="none" stroke="#e05260" stroke-width="2.3" stroke-linecap="round"/>' +
        '<path d="M16.5 15.8 L18.5 20.5" stroke="#e05260" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="12.4" cy="10.8" r=".8" fill="#1e2438"/>' +
        '<circle cx="15.6" cy="10.8" r=".8" fill="#1e2438"/>' +
        '<path d="M14 12 L17.6 12.6 L14 13.4 Z" fill="#f59e0b"/>' +
        '<path d="M7.5 20 L3.5 17.5 M20.5 20 L24.5 17.5" stroke="#7c5c44" stroke-width="1.1" stroke-linecap="round"/>' +
      '</g>' +
    '</svg>';

  var SNOW_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="url(#xmSnowG)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<defs><linearGradient id="xmSnowG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#bae6fd"/><stop offset="1" stop-color="#fde68a"/></linearGradient></defs>' +
      '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8"/>' +
      '<path d="M9.6 4.8L12 7l2.4-2.2M9.6 19.2L12 17l2.4 2.2M5 10.6l2.6-.7-.8-2.6M19 13.4l-2.6.7.8 2.6M19 10.6l-2.6-.7.8 2.6M5 13.4l2.6.7-.8 2.6"/>' +
    '</svg>';

  var BOKEH_SPECS = [
    ["10%", "14%", 180, "rgba(252,218,128,.44)", "7.5s", "0s"],
    ["84%", "10%", 210, "rgba(226,72,96,.38)", "8.8s", "-2.1s"],
    ["74%", "76%", 220, "rgba(56,196,144,.36)", "9.4s", "-3.4s"],
    ["14%", "80%", 190, "rgba(156,216,255,.38)", "8.1s", "-1.2s"],
    ["50%", "6%",  160, "rgba(255,234,176,.32)", "6.8s", "-4.0s"]
  ];

  function buildBokehEl(cls, id) {
    var d = document.createElement("div");
    if (id) d.id = id;
    d.className = cls;
    d.setAttribute("aria-hidden", "true");
    d.innerHTML = BOKEH_SPECS.map(function (b) {
      return '<i style="left:' + b[0] + ';top:' + b[1] + ';width:' + b[2] + 'px;height:' + b[2] + 'px;background:radial-gradient(circle,' + b[3] + ',transparent 70%);--dur:' + b[4] + ';--del:' + b[5] + '"></i>';
    }).join("");
    return d;
  }

  function isEn() { return window.SonariumLang === "en" || document.documentElement.lang === "en"; }
  function reducedMotion() {
    var m = document.documentElement.getAttribute("data-motion");
    if (m === "reduced") return true;
    if (m === "full") return false;
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function highContrast() { return document.documentElement.getAttribute("data-contrast") === "alto"; }

  function getSeasonInfo(now) {
    var m = now.getMonth(), d = now.getDate(), y = now.getFullYear();
    var seasonYear = (m === 11) ? y : (y - 1);
    var inSeason = (m === 11) || (m === 0 && d <= 7);
    return { seasonYear: seasonYear, inSeason: inSeason, key: "sonarium.xmas." + seasonYear };
  }

  function getPreviewMode() {
    try {
      var p = new URLSearchParams(location.search).get("xmas");
      if (p === "intro" || p === "on" || p === "bye" || p === "off") return p;
    } catch (e) {}
    return null;
  }

  function readState(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function writeState(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }

  var preview = getPreviewMode();
  var info = getSeasonInfo(new Date());
  var stored = readState(info.key);
  var mode = "off";

  if (preview) {
    mode = preview;
  } else if (info.inSeason) {
    if (!stored) {
      mode = "intro";
      writeState(info.key, "seen");
    } else {
      mode = "on";
    }
  } else {
    if (stored === "seen") {
      mode = "bye";
      writeState(info.key, "farewell_done");
    } else {
      mode = "off";
    }
  }

  window.SonariumXmas = { mode: mode, seasonKey: info.key, inSeason: info.inSeason, preview: preview };

  if (mode === "off") return;

  var activeTheme = (mode === "intro" || mode === "on");
  if (activeTheme) {
    document.documentElement.setAttribute("data-xmas", "1");
  }

  /* ---------- 1. Decorar logos (#splash y selector de cuadernos #nbVeil) ---------- */
  function decorateSplashLogo() {
    var svg = document.querySelector("#splash .sp-clef");
    if (!svg || svg.dataset.xmas) return;
    svg.dataset.xmas = "1";
    svg.setAttribute("viewBox", "90 -995 482 1316");
    var defs = svg.querySelector("defs");
    if (defs) {
      defs.innerHTML =
        '<linearGradient id="spClefG" x1="0" y1="0" x2="0.65" y2="1">' +
          '<stop offset="0" stop-color="#ffffff"/><stop offset=".42" stop-color="#fce3a6"/>' +
          '<stop offset=".76" stop-color="#58d6a8"/><stop offset="1" stop-color="#e2556a"/>' +
        '</linearGradient>' +
        '<linearGradient id="xmSpHatRed" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#ef4444"/><stop offset="1" stop-color="#9f1239"/>' +
        '</linearGradient>';
    }
    svg.insertAdjacentHTML("beforeend", hatSvg("xmSpHatRed"));
    var g = svg.querySelector(".xm-hat-g");
    if (g) { g.style.opacity = "1"; g.style.transform = "none"; }
  }

  function decorateNotebookScreen() {
    var nbVeil = document.getElementById("nbVeil");
    if (!nbVeil) return;
    var screen = nbVeil.querySelector(".nb-screen");
    if (screen && !screen.querySelector(".xm-nb-bokeh")) {
      screen.insertBefore(buildBokehEl("xm-nb-bokeh"), screen.firstChild);
    }
    var svg = nbVeil.querySelector(".nb-clef");
    if (svg && !svg.dataset.xmas) {
      svg.dataset.xmas = "1";
      svg.setAttribute("viewBox", "90 -995 482 1316");
      svg.insertAdjacentHTML("afterbegin",
        '<defs><linearGradient id="xmNbHatRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ef4444"/><stop offset="1" stop-color="#9f1239"/></linearGradient></defs>');
      svg.insertAdjacentHTML("beforeend", hatSvg("xmNbHatRed"));
      var g = svg.querySelector(".xm-hat-g");
      if (g) { g.style.opacity = "1"; g.style.transform = "none"; }
    }
  }

  /* ---------- 2. Nieve en .panel.glass, buscador (#searchInput) y bokeh ---------- */
  var searchSnowEl = null;
  function placeSearchSnow() {
    var inp = document.getElementById("searchInput");
    var bar = inp && inp.parentElement;
    if (!inp || !bar || !searchSnowEl) return;
    if (inp.offsetWidth < 80) { searchSnowEl.style.display = "none"; return; }
    searchSnowEl.style.display = "";
    searchSnowEl.style.left = inp.offsetLeft + "px";
    searchSnowEl.style.top = (inp.offsetTop - 21) + "px";
    searchSnowEl.style.width = inp.offsetWidth + "px";
    searchSnowEl.style.height = "26px";
  }

  function decoratePanelAndBg() {
    var panel = document.querySelector(".panel.glass");
    if (panel && !panel.querySelector(".xm-panel-frost")) {
      var frost = document.createElement("div");
      frost.className = "xm-panel-frost";
      frost.setAttribute("aria-hidden", "true");
      frost.innerHTML = PANEL_FROST_SVG;
      panel.insertBefore(frost, panel.firstChild);
    }
    var inp = document.getElementById("searchInput");
    if (inp && inp.parentElement && !document.getElementById("xmasSearchSnow")) {
      searchSnowEl = document.createElement("div");
      searchSnowEl.id = "xmasSearchSnow";
      searchSnowEl.className = "xm-search-snow";
      searchSnowEl.setAttribute("aria-hidden", "true");
      searchSnowEl.innerHTML = SEARCH_SNOW_SVG;
      inp.parentElement.appendChild(searchSnowEl);
      placeSearchSnow();
      if (window.ResizeObserver) {
        new ResizeObserver(placeSearchSnow).observe(inp.parentElement);
      }
      window.addEventListener("resize", placeSearchSnow, { passive: true });
    }
    if (!document.getElementById("xmasBokeh")) {
      document.body.insertBefore(buildBokehEl("xm-bokeh", "xmasBokeh"), document.body.firstChild);
    }
  }

  /* ---------- 3. Techito nevado en íconos de Inicio ([data-ic="home"]) ---------- */
  function decorateHomeIcons() {
    document.querySelectorAll('[data-ic="home"] svg').forEach(function (svg) {
      if (svg.querySelector(".xm-roof-snow")) return;
      var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("class", "xm-roof-snow");
      p.setAttribute("d", "M3.8 11.2 L12 4 L20.2 11.2");
      svg.appendChild(p);
    });
  }

  /* ---------- 4. Favicon y Logo de app instalada (PWA manifest + apple-touch-icon) ---------- */
  var xmasFavUrl = (function () {
    var s =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
        '<defs>' +
          '<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#141a3e"/><stop offset="1" stop-color="#0b0f26"/></linearGradient>' +
          '<linearGradient id="cg" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".48" stop-color="#fce3a6"/><stop offset="1" stop-color="#4fd1a5"/></linearGradient>' +
          '<linearGradient id="hr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ef4444"/><stop offset="1" stop-color="#9f1239"/></linearGradient>' +
        '</defs>' +
        '<circle cx="32" cy="32" r="30" fill="url(#bg)" stroke="#cfe9ff" stroke-width="2.5"/>' +
        '<g transform="translate(15 49) scale(0.056 -0.056)"><path fill="url(#cg)" d="' + CLEF_D + '"/></g>' +
        '<path d="M27 16 C31 7, 42 7, 46 14 C42 13, 36 14, 34 18 Z" fill="url(#hr)"/>' +
        '<rect x="25" y="15" width="14" height="4" rx="2" fill="#f8fbff" transform="rotate(8 32 17)"/>' +
        '<circle cx="47" cy="14" r="3" fill="#fff"/>' +
      '</svg>';
    return "data:image/svg+xml," + encodeURIComponent(s);
  })();

  var origManifest = null, origApple = null;

  function syncIcons() {
    var on = document.documentElement.hasAttribute("data-xmas");
    var hasUserAvatar = !!document.getElementById("dynIcon");

    if (!on || hasUserAvatar) {
      var old = document.getElementById("xmasIcon");
      if (old) old.remove();
    } else if (!document.getElementById("xmasIcon")) {
      var l = document.createElement("link");
      l.id = "xmasIcon";
      l.rel = "icon";
      l.type = "image/svg+xml";
      l.href = xmasFavUrl;
      document.head.appendChild(l);
    }

    var man = document.querySelector('link[rel="manifest"]');
    if (man) {
      if (!origManifest) origManifest = man.getAttribute("href");
      var wantMan = on ? "manifest-xmas.webmanifest?v=1" : origManifest;
      if (man.getAttribute("href") !== wantMan) man.setAttribute("href", wantMan);
    }

    var touch = document.querySelector('link[rel="apple-touch-icon"]:not(#dynApple)');
    if (touch) {
      var curHref = touch.getAttribute("href") || "";
      if (!origApple && curHref.indexOf("data:") !== 0 && curHref.indexOf("xmas") === -1) origApple = curHref;
      if (!hasUserAvatar && curHref.indexOf("data:") !== 0) {
        var wantTouch = on ? "apple-touch-icon-xmas.png?v=1" : (origApple || "apple-touch-icon.png?v=7");
        if (curHref !== wantTouch) touch.setAttribute("href", wantTouch);
      }
    }
  }

  /* ---------- 5. Saludo navideño cálido ---------- */
  var XMAS_GREETS_ES = [
    "¡Feliz Navidad!",
    "Felices fiestas con música",
    "Un día de nieve y música",
    "Que la música ilumine esta Navidad",
    "Noche de paz y acordes"
  ];
  var XMAS_GREETS_EN = [
    "Merry Christmas!",
    "Happy holidays with music",
    "A snowy day for music",
    "May music brighten the season",
    "Peaceful nights & chords"
  ];

  function applyXmasGreeting() {
    if (!document.documentElement.hasAttribute("data-xmas")) return;
    var g = document.getElementById("greeting");
    if (!g || g.dataset.xmasApplied === g.textContent) return;
    var raw = (g.textContent || "").trim();
    if (!raw) return;
    var m = /,\s*([^,!?.👋☀🎶🌤☕🌻🎸🌙✨]+)[!?.]?\s*$/u.exec(raw);
    var name = m ? m[1].trim() : "";
    var pool = isEn() ? XMAS_GREETS_EN : XMAS_GREETS_ES;
    var idx = 0;
    try {
      var saved = sessionStorage.getItem("sonarium.xmas.greet");
      if (saved !== null && pool[+saved]) idx = +saved;
      else { idx = Math.floor(Math.random() * pool.length); sessionStorage.setItem("sonarium.xmas.greet", String(idx)); }
    } catch (e) {}
    var base = pool[idx];
    var text = base;
    if (name) {
      if (/[!?]$/.test(base)) text = base.slice(0, -1) + ", " + name + base.slice(-1);
      else text = base + ", " + name;
    }
    g.textContent = text;
    var sp = document.createElement("span");
    sp.className = "xm-gi";
    sp.setAttribute("aria-hidden", "true");
    sp.innerHTML = SNOW_ICON_SVG;
    g.appendChild(sp);
    g.dataset.xmasApplied = g.textContent;
  }

  /* ---------- 6. Nieve interactiva con el cursor en un único <canvas> (60/120 FPS) ---------- */
  function initSnow() {
    if (!activeTheme) return;
    var canvas = document.createElement("canvas");
    canvas.id = "xmasSnow";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var flakes = [], puffs = [], W = 0, H = 0, raf = 0, running = false, lastT = 0;
    var ptr = { x: -999, y: -999, vx: 0, vy: 0, active: false, lastSpawn: 0 };
    var waveTm = 0;

    function shouldRun() {
      if (!document.documentElement.hasAttribute("data-xmas")) return false;
      if (document.hidden || reducedMotion() || highContrast()) return false;
      var b = document.body.classList;
      if (b.contains("song-open") || b.contains("stage") || b.contains("projwin") || b.contains("lg-modal")) return false;
      return true;
    }

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = W <= 900 ? 22 : 34;
      if (flakes.length !== count) {
        flakes = [];
        for (var i = 0; i < count; i++) {
          flakes.push({
            x: Math.random() * W,
            y: Math.random() * H,
            r: 1.3 + Math.random() * 2.1,
            vy: 15 + Math.random() * 22,
            vx: -4 + Math.random() * 8,
            ox: 0, oy: 0,
            amp: 8 + Math.random() * 14,
            phase: Math.random() * Math.PI * 2,
            a: 0.28 + Math.random() * 0.44
          });
        }
      }
    }

    /* Jugar con la nieve: brisa del cursor + polvo de nieve al pasar sobre la nieve acumulada */
    function onMove(e) {
      if (!running) return;
      var nx = e.clientX, ny = e.clientY;
      if (ptr.active) {
        ptr.vx = Math.max(-40, Math.min(40, nx - ptr.x));
        ptr.vy = Math.max(-40, Math.min(40, ny - ptr.y));
      }
      ptr.x = nx; ptr.y = ny; ptr.active = true;

      var now = performance.now();
      var speed = Math.abs(ptr.vx) + Math.abs(ptr.vy);
      if (speed > 4 && now - ptr.lastSpawn > 36 && puffs.length < 28) {
        var nearTop = ny < 54;
        var nearSearch = false;
        if (searchSnowEl && searchSnowEl.style.display !== "none") {
          var sr = searchSnowEl.getBoundingClientRect();
          if (nx >= sr.left - 10 && nx <= sr.right + 10 && ny >= sr.top - 16 && ny <= sr.bottom + 10) {
            nearSearch = true;
            if (nx > sr.right - 68) {
              searchSnowEl.classList.add("wave");
              clearTimeout(waveTm);
              waveTm = setTimeout(function () { if (searchSnowEl) searchSnowEl.classList.remove("wave"); }, 420);
            }
          }
        }
        if (nearTop || nearSearch) {
          ptr.lastSpawn = now;
          for (var k = 0; k < 2; k++) {
            puffs.push({
              x: nx + (Math.random() - 0.5) * 14,
              y: ny + (Math.random() - 0.5) * 6,
              vx: ptr.vx * 1.4 + (Math.random() - 0.5) * 32,
              vy: -18 - Math.random() * 26 + ptr.vy * 0.4,
              r: 1.4 + Math.random() * 2.2,
              life: 1
            });
          }
        }
      }
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", function () { ptr.active = false; ptr.x = -999; }, { passive: true });

    function tick(ts) {
      if (!running) return;
      if (!shouldRun()) { stop(); return; }
      var dt = lastT ? Math.min(0.05, (ts - lastT) / 1000) : 0.016;
      lastT = ts;
      ctx.clearRect(0, 0, W, H);
      var isLight = document.documentElement.getAttribute("data-theme") === "light";
      var rgb = isLight ? "104,148,214" : "238,247,255";
      var t = ts * 0.001;

      /* Copos cayendo + repulsión suave del cursor */
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        if (ptr.active) {
          var dx = f.x - ptr.x, dy = f.y - ptr.y;
          var dist2 = dx * dx + dy * dy;
          if (dist2 < 6400 && dist2 > 1) { /* radio 80px */
            var dist = Math.sqrt(dist2);
            var push = (1 - dist / 80) * 140 * dt;
            f.ox += (dx / dist) * push + ptr.vx * 0.25 * dt;
            f.oy += (dy / dist) * push * 0.65;
          }
        }
        f.ox *= 0.92;
        f.oy *= 0.92;
        f.y += (f.vy + f.oy) * dt;
        f.x += (f.vx + f.ox + Math.sin(t * 0.7 + f.phase) * f.amp * 0.35) * dt;
        if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; f.ox = f.oy = 0; }
        if (f.x < -8) f.x = W + 8;
        else if (f.x > W + 8) f.x = -8;
        ctx.fillStyle = "rgba(" + rgb + "," + f.a.toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      /* Polvo de nieve levantado al jugar con los bordes nevados */
      for (var j = puffs.length - 1; j >= 0; j--) {
        var pf = puffs[j];
        pf.vy += 68 * dt;
        pf.vx *= 0.95;
        pf.x += pf.vx * dt;
        pf.y += pf.vy * dt;
        pf.life -= dt * 1.45;
        if (pf.life <= 0) { puffs.splice(j, 1); continue; }
        ctx.fillStyle = "rgba(" + rgb + "," + (pf.life * 0.78).toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(pf.x, pf.y, pf.r * (0.6 + pf.life * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }

      ptr.vx *= 0.8; ptr.vy *= 0.8;
      raf = requestAnimationFrame(tick);
    }

    function start() {
      if (running || !shouldRun()) return;
      resize();
      running = true;
      lastT = 0;
      canvas.classList.add("on");
      raf = requestAnimationFrame(tick);
    }

    function stop() {
      running = false;
      puffs.length = 0;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      canvas.classList.remove("on");
    }

    function sync() { shouldRun() ? start() : stop(); }

    window.addEventListener("resize", function () { if (running) resize(); }, { passive: true });
    document.addEventListener("visibilitychange", sync);
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["data-xmas", "data-motion", "data-contrast", "data-theme"] });
    sync();
  }

  /* ---------- 7. Overlay de apertura (hielo quebradizo) y despedida (deshielo) ---------- */
  function showOverlay(kind) {
    var sp = document.getElementById("splash");
    if (sp) sp.remove();
    try { sessionStorage.setItem("cancionero.splashSeen", "1"); } catch (e) {}

    var en = isEn();
    var isBye = kind === "bye";
    var title = isBye
      ? (en ? "Thanks for singing this Christmas" : "Gracias por cantar esta Navidad")
      : (en ? "Merry Christmas!" : "¡Feliz Navidad!");
    var sub = isBye
      ? (en ? "Returning to our usual glow" : "Volvemos a nuestro brillo habitual")
      : (en ? "May music brighten these holidays" : "Que la música ilumine estas fiestas");
    var hint = en ? "Tap to continue" : "Toca para continuar";

    var veil = document.createElement("div");
    veil.id = "xmasVeil";
    veil.className = isBye ? "bye frosted hat-on" : "intro";
    veil.setAttribute("role", "status");
    veil.setAttribute("aria-live", "polite");

    var backdropHtml = isBye
      ? '<div class="xm-aurora" aria-hidden="true"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>'
      : '<div class="xm-ice-layer" aria-hidden="true">' +
          '<div class="xm-shard s1"></div><div class="xm-shard s2"></div><div class="xm-shard s3"></div>' +
          '<div class="xm-shard s4"></div><div class="xm-shard s5"></div>' +
        '</div>' + CRACKS_SVG;

    veil.innerHTML =
      backdropHtml +
      '<div class="xm-stage">' +
        '<div class="xm-disc" aria-hidden="true">' +
          '<span class="xm-frost-ring"></span>' +
          '<div class="xm-sparkles"><span class="s1"></span><span class="s2"></span><span class="s3"></span><span class="s4"></span></div>' +
          '<svg class="xm-logo-svg" viewBox="90 -995 482 1316">' +
            '<defs>' +
              '<linearGradient id="xmOvClefG" x1="0" y1="0" x2="0.65" y2="1">' +
                '<stop offset="0" stop-color="#ffffff"/><stop offset=".44" stop-color="#fce3a6"/>' +
                '<stop offset=".78" stop-color="#58d6a8"/><stop offset="1" stop-color="#e2556a"/>' +
              '</linearGradient>' +
              '<linearGradient id="xmOvHatRed" x1="0" y1="0" x2="1" y2="1">' +
                '<stop offset="0" stop-color="#ef4444"/><stop offset="1" stop-color="#9f1239"/>' +
              '</linearGradient>' +
            '</defs>' +
            '<path transform="scale(1 -1)" fill="url(#xmOvClefG)" d="' + CLEF_D + '"/>' +
            hatSvg("xmOvHatRed") +
          '</svg>' +
        '</div>' +
        '<div class="xm-brand">Sonarium</div>' +
        '<p class="xm-title">' + title + '</p>' +
        '<p class="xm-sub">' + sub + '</p>' +
      '</div>' +
      '<div class="xm-hint">' + hint + '</div>';

    document.body.appendChild(veil);

    var breaking = false, done = false, timers = [];

    function finishRemove() {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      document.removeEventListener("keydown", onKey);
      if (isBye) {
        document.documentElement.removeAttribute("data-xmas");
        syncIcons();
      }
      if (veil.parentNode) veil.remove();
    }

    function triggerExit(fast) {
      if (breaking) return;
      breaking = true;
      timers.forEach(clearTimeout);
      if (reducedMotion() || isBye) {
        veil.classList.add("out");
        timers.push(setTimeout(finishRemove, 540));
        return;
      }
      veil.classList.add("cracking");
      timers.push(setTimeout(function () {
        veil.classList.add("shatter");
        timers.push(setTimeout(finishRemove, 880));
      }, fast ? 240 : 540));
    }

    function onKey(e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
        e.preventDefault();
        triggerExit(true);
      }
    }
    veil.addEventListener("click", function () { triggerExit(true); });
    document.addEventListener("keydown", onKey);

    requestAnimationFrame(function () {
      veil.classList.add("show");
      if (reducedMotion()) {
        if (!isBye) veil.classList.add("frosted", "hat-on");
        else veil.classList.add("melt");
        timers.push(setTimeout(function () { triggerExit(false); }, 2100));
        return;
      }
      if (!isBye) {
        timers.push(setTimeout(function () { veil.classList.add("frosted"); }, 200));
        timers.push(setTimeout(function () { veil.classList.add("hat-on"); }, 520));
        timers.push(setTimeout(function () { triggerExit(false); }, 1750));
      } else {
        timers.push(setTimeout(function () { veil.classList.add("melt"); }, 780));
        timers.push(setTimeout(function () { triggerExit(false); }, 2400));
      }
    });
  }

  /* ---------- Inicialización (observers quirúrgicos para máxima fluidez 60/120 FPS) ---------- */
  function boot() {
    if (activeTheme) {
      decorateSplashLogo();
      decorateNotebookScreen();
      decoratePanelAndBg();
      decorateHomeIcons();
      syncIcons();
      applyXmasGreeting();
      initSnow();

      var g = document.getElementById("greeting");
      if (g) new MutationObserver(applyXmasGreeting).observe(g, { childList: true, characterData: true, subtree: true });
      new MutationObserver(syncIcons).observe(document.head, { childList: true });

      /* Solo observar #crumbs y #homeBtn (en vez de todo document.body) para 0 overhead en scroll/edición */
      var crumbs = document.getElementById("crumbs");
      if (crumbs) new MutationObserver(decorateHomeIcons).observe(crumbs, { childList: true, subtree: true });
      var homeBtn = document.getElementById("homeBtn");
      if (homeBtn) new MutationObserver(decorateHomeIcons).observe(homeBtn, { childList: true, subtree: true });
      /* Y cuando se inyecte #nbVeil (hijo directo de body) */
      new MutationObserver(function (recs) {
        for (var i = 0; i < recs.length; i++) {
          var added = recs[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            if (added[j].id === "nbVeil") decorateNotebookScreen();
          }
        }
      }).observe(document.body, { childList: true });
    }
    if (mode === "intro") showOverlay("intro");
    else if (mode === "bye") showOverlay("bye");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
