/* ==========================================================================
   Sonarium · Modo Navideño "App Pro" (Warm Hearth + Frosted Liquid Glass)
   - Nieve etérea en capas con sprites bokeh + micro-cristales y atenuación central
   - Copo dorado musical (Noche de paz) con doble halo cálido y micro-estela
   - Muñequito de nieve estilizado con comprobación anti-solapamiento
   - Vigencia anual: 1 de diciembre al 7 de enero inclusive (hora local).
   - Clave de estado anclada al año de diciembre: "sonarium.xmas.<añoDic>".
   - Parámetros de prueba: ?xmas=intro | ?xmas=on | ?xmas=bye | ?xmas=off
   ========================================================================== */
(function () {
  "use strict";

  var CLEF_D = "M434 2Q464 -103 464 -170Q464 -223 427.0 -257.0Q390 -291 337 -291Q287 -291 250.0 -261.5Q213 -232 213 -190Q213 -160 233.5 -133.5Q254 -107 283.5 -107.0Q313 -107 331.5 -128.5Q350 -150 350 -178Q350 -240 280 -240Q298 -268 338 -268Q353 -268 368.5 -263.5Q384 -259 401.0 -248.0Q418 -237 428.5 -213.5Q439 -190 439 -157Q439 -136 411 -6Q389 -12 356 -12Q259 -12 189.5 60.0Q120 132 120 232Q120 267 131.5 303.0Q143 339 157.5 366.5Q172 394 200.5 428.5Q229 463 248.5 483.5Q268 504 303 539Q280 621 280 689Q280 779 313.0 839.5Q346 900 379 900Q389 900 401.5 887.0Q414 874 426.0 851.0Q438 828 446.5 790.5Q455 753 455 710Q455 551 342 447L368 329Q384 332 397 332Q458 332 500.0 282.5Q542 233 542 162Q542 44 434 2ZM426 746Q426 801 394 801Q358 801 333.0 748.0Q308 695 308 630Q308 588 321 557Q359 580 392.5 639.5Q426 699 426 746ZM498 128Q498 183 466.0 216.0Q434 249 383 249L428 23Q498 52 498 128ZM407 17 361 247Q334 241 311.5 214.0Q289 187 289 158Q289 143 295.0 128.5Q301 114 309.5 104.0Q318 94 327.0 86.0Q336 78 342.0 74.5Q348 71 348 71L340 66Q307 75 277.5 106.0Q248 137 248 184Q248 231 277.5 270.5Q307 310 343 323L325 430Q168 299 168 177Q168 104 223.0 55.0Q278 6 348 6Q365 6 407 17Z";

  function hatSvg(gradId) {
    return '<g class="xm-hat-g">' +
      '<path d="M294 -846 C318 -965, 434 -992, 502 -896 C512 -882, 515 -864, 504 -856 C462 -884, 412 -868, 388 -826 Z" fill="url(#' + gradId + ')" stroke="rgba(255,250,240,.32)" stroke-width="6" stroke-linejoin="round"/>' +
      '<path d="M276 -840 C328 -864, 396 -856, 444 -818 C456 -808, 452 -786, 434 -784 C382 -812, 326 -818, 280 -802 C264 -798, 260 -832, 276 -840 Z" fill="#f9fbff" stroke="rgba(190,220,248,.62)" stroke-width="5"/>' +
      '<circle cx="512" cy="-862" r="30" fill="#ffffff" stroke="rgba(200,226,250,.68)" stroke-width="5"/>' +
    '</g>';
  }

  var CRACKS_SVG =
    '<svg class="xm-cracks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs>' +
        '<linearGradient id="xmCrackG" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#fffdf7" stop-opacity=".92"/>' +
          '<stop offset=".48" stop-color="#f8d98b" stop-opacity=".86"/>' +
          '<stop offset="1" stop-color="#cceaff" stop-opacity=".82"/>' +
        '</linearGradient>' +
      '</defs>' +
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

  /* Cenefa superior delicada y translúcida (máx. 15px): filo de luz helada + micro-destellos champán sin deformación */
  var PANEL_FROST_SVG = (function () {
    var pts = [
      [110, 8.2, 0], [235, 6.4, 1], [365, 9.0, 0], [495, 6.2, 1],
      [625, 8.8, 0], [755, 6.6, 1], [885, 9.0, 0], [1015, 6.4, 1],
      [1145, 8.6, 0], [1275, 6.5, 1], [1405, 8.8, 0], [1510, 7.0, 1]
    ];
    var bulbsA = "", bulbsB = "";
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var node =
        '<circle class="xm-bulb-halo" cx="' + p[0] + '" cy="' + p[1] + '" r="4.6" fill="rgba(248,217,139,.22)"/>' +
        '<circle class="xm-bulb" cx="' + p[0] + '" cy="' + p[1] + '" r="1.45" fill="#f8d98b"/>' +
        '<circle cx="' + p[0] + '" cy="' + p[1] + '" r=".6" fill="#fffdf6"/>';
      if (p[2] === 0) bulbsA += node; else bulbsB += node;
    }
    return '<svg viewBox="0 0 1600 16" preserveAspectRatio="xMidYMin slice" aria-hidden="true">' +
      '<defs>' +
        '<linearGradient id="xmFrostTopG" x1="0" y1="0" x2="0" y2="1">' +
          '<stop class="xm-frost-edge" offset="0" stop-color="#f2f9ff" stop-opacity=".42"/>' +
          '<stop class="xm-frost-tint" offset=".45" stop-color="#d2e8ff" stop-opacity=".14"/>' +
          '<stop offset="1" stop-color="#d2e8ff" stop-opacity="0"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<rect x="0" y="0" width="1600" height="7" fill="url(#xmFrostTopG)"/>' +
      '<path class="xm-wire" d="M0 2 Q175 11 365 9 T755 6.6 T1145 8.6 T1600 3" fill="none" stroke="rgba(248,228,182,.22)" stroke-width=".65"/>' +
      '<g class="xm-garland-glow">' + bulbsA + '</g>' +
      '<g class="xm-garland-glow b">' + bulbsB + '</g>' +
    '</svg>';
  })();

  /* Nieve sutil del borde del buscador + muñequito estilizado en SVG propio con preserveAspectRatio="xMidYMid meet" */
  var SEARCH_SNOW_HTML =
    '<svg class="xm-search-ridge" viewBox="0 0 320 10" preserveAspectRatio="none" aria-hidden="true">' +
      '<path class="xm-sr-shade" d="M8 9 C42 4, 86 7, 134 5 C182 3, 228 7, 272 4 C292 3, 306 5, 314 9 L314 10 L8 10 Z" fill="rgba(196,228,255,.36)"/>' +
      '<path class="xm-sr-top" d="M10 8.2 C44 3.4, 86 6.2, 134 4.4 C182 2.8, 228 6.2, 272 3.5 C292 2.4, 306 4.4, 312 8.2 L312 9.4 L10 9.4 Z" fill="rgba(250,253,255,.88)"/>' +
    '</svg>' +
    '<svg class="xm-snowman" viewBox="0 0 36 40" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<defs>' +
        '<radialGradient id="xmSmBody" cx="38%" cy="32%" r="68%">' +
          '<stop offset="0" stop-color="#ffffff"/>' +
          '<stop offset=".68" stop-color="#edf5fd"/>' +
          '<stop offset="1" stop-color="#cde0f4"/>' +
        '</radialGradient>' +
        '<linearGradient id="xmSmScarf" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#e24357"/>' +
          '<stop offset=".6" stop-color="#c2233b"/>' +
          '<stop offset="1" stop-color="#8b142c"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<ellipse cx="18" cy="36.6" rx="9.5" ry="2.2" fill="rgba(10,18,44,.22)"/>' +
      '<ellipse cx="18" cy="30.2" rx="9.6" ry="7.4" fill="url(#xmSmBody)" stroke="rgba(192,218,244,.65)" stroke-width=".65"/>' +
      '<circle cx="18" cy="20.4" r="6.8" fill="url(#xmSmBody)" stroke="rgba(192,218,244,.65)" stroke-width=".65"/>' +
      '<circle cx="18" cy="11.4" r="5.1" fill="url(#xmSmBody)" stroke="rgba(192,218,244,.65)" stroke-width=".65"/>' +
      '<path d="M12.6 15.6 Q18 18.2 23.4 15.6" fill="none" stroke="url(#xmSmScarf)" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M21 16.3 L23.4 22.2" fill="none" stroke="url(#xmSmScarf)" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M14.2 15.9 Q18 17.4 21.8 15.9" fill="none" stroke="rgba(248,217,139,.48)" stroke-width=".65" stroke-linecap="round"/>' +
      '<circle cx="16.2" cy="10.7" r=".85" fill="#1b2238"/>' +
      '<circle cx="19.8" cy="10.7" r=".85" fill="#1b2238"/>' +
      '<path d="M18 11.9 L22.2 12.6 L18 13.4 Z" fill="#f59e0b"/>' +
      '<circle cx="18" cy="21.4" r=".75" fill="#2c3a56" opacity=".75"/>' +
      '<circle cx="18" cy="24.2" r=".75" fill="#2c3a56" opacity=".75"/>' +
      '<path d="M11.4 20.6 L6.8 17.8 M8.5 18.8 L7.4 16.4 M24.6 20.6 L29.2 17.8 M27.5 18.8 L28.6 16.4" stroke="#856247" stroke-width="1.05" stroke-linecap="round"/>' +
    '</svg>';

  var SNOW_ICON_SVG =
    '<svg viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet" fill="none" stroke="url(#xmSnowG)" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<defs><linearGradient id="xmSnowG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf7"/><stop offset=".52" stop-color="#cfe8ff"/><stop offset="1" stop-color="#f8d98b"/></linearGradient></defs>' +
      '<path d="M12 2.6v18.8M3.9 7.3l16.2 9.4M20.1 7.3L3.9 16.7"/>' +
      '<path d="M9.8 5L12 7.1L14.2 5M9.8 19L12 16.9L14.2 19M5.2 10.6l2.5-.6-.7-2.5M18.8 13.4l-2.5.6.7 2.5M18.8 10.6l-2.5-.6.7-2.5M5.2 13.4l2.5.6-.7 2.5"/>' +
      '<circle cx="12" cy="12" r="1.4" fill="#fffdf7" stroke="none"/>' +
    '</svg>';

  var BOKEH_SPECS = [
    ["10%", "14%", 185, "rgba(248,217,139,.38)", "8.2s", "0s"],
    ["84%", "10%", 210, "rgba(196,52,76,.32)", "9.4s", "-2.1s"],
    ["74%", "76%", 220, "rgba(42,172,126,.3)", "10.0s", "-3.4s"],
    ["14%", "80%", 190, "rgba(168,216,252,.3)", "8.6s", "-1.2s"],
    ["50%", "6%",  165, "rgba(248,228,176,.26)", "7.4s", "-4.0s"]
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
          '<stop offset="0" stop-color="#fffdf7"/><stop offset=".44" stop-color="#f8d98b"/>' +
          '<stop offset=".78" stop-color="#54cea2"/><stop offset="1" stop-color="#d44a60"/>' +
        '</linearGradient>' +
        '<linearGradient id="xmSpHatRed" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#e24357"/><stop offset="1" stop-color="#8b142c"/>' +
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
        '<defs><linearGradient id="xmNbHatRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e24357"/><stop offset="1" stop-color="#8b142c"/></linearGradient></defs>');
      svg.insertAdjacentHTML("beforeend", hatSvg("xmNbHatRed"));
      var g = svg.querySelector(".xm-hat-g");
      if (g) { g.style.opacity = "1"; g.style.transform = "none"; }
    }
  }

  /* ---------- 2. Cenefa en .panel.glass, buscador (#searchInput) y bokeh ---------- */
  var searchSnowEl = null;
  function placeSearchSnow() {
    var inp = document.getElementById("searchInput");
    var bar = inp && inp.parentElement;
    if (!inp || !bar || !searchSnowEl) return;
    if (inp.offsetWidth < 80) { searchSnowEl.style.display = "none"; return; }
    searchSnowEl.style.display = "";
    searchSnowEl.style.left = inp.offsetLeft + "px";
    searchSnowEl.style.top = (inp.offsetTop - 5) + "px";
    searchSnowEl.style.width = inp.offsetWidth + "px";
    searchSnowEl.style.height = "7px";

    /* Comprobación de espacio libre arriba del buscador para evitar solapar subtítulo o botones */
    var inpR = inp.getBoundingClientRect();
    var headerEl = document.querySelector(".home-header");
    var subEl = document.getElementById("homeSub");
    var topRef = 0;
    if (subEl && subEl.offsetHeight > 0) {
      topRef = Math.max(topRef, subEl.getBoundingClientRect().bottom);
    }
    if (headerEl && headerEl.offsetHeight > 0) {
      topRef = Math.max(topRef, headerEl.getBoundingClientRect().bottom);
    }
    var clearance = topRef ? (inpR.top - topRef) : 28;
    var needCompact = (window.innerWidth <= 720) || (inp.offsetWidth < 170) || (clearance < 22);
    searchSnowEl.classList.toggle("compact", needCompact);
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
      searchSnowEl.innerHTML = SEARCH_SNOW_HTML;
      inp.parentElement.appendChild(searchSnowEl);
      placeSearchSnow();
      if (window.ResizeObserver) {
        new ResizeObserver(placeSearchSnow).observe(inp.parentElement);
        var hdr = document.querySelector(".home-header");
        if (hdr) new ResizeObserver(placeSearchSnow).observe(hdr);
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
          '<linearGradient id="cg" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fffdf7"/><stop offset=".48" stop-color="#f8d98b"/><stop offset="1" stop-color="#4fd1a5"/></linearGradient>' +
          '<linearGradient id="hr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e24357"/><stop offset="1" stop-color="#8b142c"/></linearGradient>' +
        '</defs>' +
        '<circle cx="32" cy="32" r="30" fill="url(#bg)" stroke="#e6eef8" stroke-width="2.2"/>' +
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

  /* ---------- 6. Nevada etérea en capas + copo dorado musical + drift suave ---------- */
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
    var waveTm = 0, scale = 1, slowFrames = 0, frames = 0, sprites = null, spriteKey = "";
    var sparks = [], notes = [], goldT = 0, goldTrail = [], goldTrailT = 0;
    var melodyIdx = 0, melodyTm = 0, actx = null;
    var drift = { x0: 0, w: 0, top: 0, h: [] }, driftTick = 0, panelEl = null;
    var panelBox = null, driftGrad = null, driftGradKey = "";
    var BIN = 6, DRIFT_MAX = 9;

    /* Noche de paz (nota por nota): cada copo dorado atrapado, o toque al muñeco, toca la siguiente campanita */
    var MELODY = [392, 440, 392, 329.6, 392, 440, 392, 329.6, 587.3, 587.3, 493.9, 523.3, 523.3, 392,
                  440, 440, 523.3, 493.9, 440, 392, 440, 392, 329.6];
    function bell(freq) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!actx) actx = new AC();
        if (actx.state === "suspended") actx.resume();
        var now = actx.currentTime, out = actx.createGain();
        out.gain.setValueAtTime(0.0001, now);
        out.gain.exponentialRampToValueAtTime(0.22, now + 0.008);
        out.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);
        out.connect(actx.destination);
        [[1, 1], [2.76, 0.35], [5.4, 0.12]].forEach(function (p) {
          var o = actx.createOscillator(), g = actx.createGain();
          o.type = "sine"; o.frequency.value = freq * p[0]; g.gain.value = p[1];
          o.connect(g); g.connect(out); o.start(now); o.stop(now + 1.8);
        });
      } catch (e) {}
    }
    function playNext(x, y) {
      var f = MELODY[melodyIdx];
      bell(f);
      notes.push({ x: x, y: y, vx: (Math.random() - 0.5) * 28, life: 1, ch: Math.random() < 0.5 ? "♪" : "♫" });
      for (var i = 0; i < 12; i++) {
        var a = Math.random() * 6.283, v = 38 + Math.random() * 86;
        sparks.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 1, r: 1 + Math.random() * 1.7 });
      }
      melodyIdx++;
      clearTimeout(melodyTm);
      if (melodyIdx >= MELODY.length) {
        melodyIdx = 0;
        for (var j = 0; j < 84; j++) {
          var b = Math.random() * 6.283, w = 55 + Math.random() * 240;
          sparks.push({ x: x, y: y, vx: Math.cos(b) * w, vy: Math.sin(b) * w - 55, life: 1.4, r: 1.1 + Math.random() * 2.2 });
        }
      } else {
        melodyTm = setTimeout(function () { melodyIdx = 0; }, 7000);
      }
    }

    /* Sprites pre-renderizados: bokeh suave + champán cálido + micro-cristales finos + halo dorado */
    function makeSprites(light) {
      var c = light ? "102,146,204" : "240,248,255";
      var cw = light ? "188,136,42" : "248,217,139";
      var out = { soft: [], softWarm: null, crystal: [], goldHalo: null };
      function cv(n) { var e = document.createElement("canvas"); e.width = e.height = n; return e; }

      [16, 28].forEach(function (n) {
        var e = cv(n), g = e.getContext("2d"), h = n / 2;
        var gr = g.createRadialGradient(h, h, 0, h, h, h);
        gr.addColorStop(0, "rgba(" + c + ",.95)");
        gr.addColorStop(0.32, "rgba(" + c + ",.58)");
        gr.addColorStop(0.7, "rgba(" + c + ",.16)");
        gr.addColorStop(1, "rgba(" + c + ",0)");
        g.fillStyle = gr; g.fillRect(0, 0, n, n);
        out.soft.push(e);
      });

      /* Bokeh cálido champán para un pequeño porcentaje de partículas ambientales */
      (function () {
        var n = 24, e = cv(n), g = e.getContext("2d"), h = n / 2;
        var gr = g.createRadialGradient(h, h, 0, h, h, h);
        gr.addColorStop(0, "rgba(255,250,236,.95)");
        gr.addColorStop(0.35, "rgba(" + cw + ",.55)");
        gr.addColorStop(1, "rgba(" + cw + ",0)");
        g.fillStyle = gr; g.fillRect(0, 0, n, n);
        out.softWarm = e;
      })();

      /* Doble halo cálido tipo luciérnaga de lujo para el copo dorado musical */
      (function () {
        var n = 64, e = cv(n), g = e.getContext("2d"), h = n / 2;
        var gr = g.createRadialGradient(h, h, 0, h, h, h);
        gr.addColorStop(0, "rgba(255,252,240,.92)");
        gr.addColorStop(0.18, "rgba(248,217,139,.62)");
        gr.addColorStop(0.45, "rgba(232,184,90,.22)");
        gr.addColorStop(0.76, "rgba(232,184,90,.06)");
        gr.addColorStop(1, "rgba(232,184,90,0)");
        g.fillStyle = gr; g.fillRect(0, 0, n, n);
        out.goldHalo = e;
      })();

      /* Micro-cristales hexagonales finos y nítidos */
      for (var v = 0; v < 3; v++) {
        var n = 44, e = cv(n), g = e.getContext("2d"), h = n / 2;
        var halo = g.createRadialGradient(h, h, 0, h, h, h);
        halo.addColorStop(0, "rgba(" + c + ",.2)");
        halo.addColorStop(0.55, "rgba(" + c + ",.06)");
        halo.addColorStop(1, "rgba(" + c + ",0)");
        g.fillStyle = halo; g.fillRect(0, 0, n, n);
        g.translate(h, h);
        g.strokeStyle = "rgba(" + c + ",.92)";
        g.lineCap = "round";
        for (var a = 0; a < 6; a++) {
          g.save(); g.rotate(a * Math.PI / 3);
          g.lineWidth = 1.1;
          g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h * 0.72); g.stroke();
          var br = [0.4, 0.54, 0.34][v], bl = [0.24, 0.18, 0.28][v];
          g.lineWidth = 0.85;
          g.beginPath();
          g.moveTo(0, -h * br); g.lineTo(-h * bl * 0.78, -h * (br + bl * 0.68));
          g.moveTo(0, -h * br); g.lineTo(h * bl * 0.78, -h * (br + bl * 0.68));
          g.stroke();
          g.restore();
        }
        g.fillStyle = light ? "rgba(255,255,255,.95)" : "rgba(255,253,247,.95)";
        g.beginPath(); g.arc(0, 0, 1.35, 0, Math.PI * 2); g.fill();
        out.crystal.push(e);
      }
      return out;
    }

    if (window.SonariumXmas) window.SonariumXmas._dbg = function () { return { flakes: flakes, drift: drift, mel: melodyIdx }; };

    function shouldRun() {
      if (!document.documentElement.hasAttribute("data-xmas")) return false;
      if (document.hidden || reducedMotion() || highContrast()) return false;
      var b = document.body.classList;
      if (b.contains("song-open") || b.contains("stage") || b.contains("projwin") || b.contains("lg-modal")) return false;
      return true;
    }

    function spawn(layer, anywhere) {
      /* layer 0 = lejos (bokeh tenue) · 1 = medio · 2 = cerca (micro-cristal etéreo y legible) */
      var L = [
        { r: [1.0, 1.8], vy: [13, 22], a: [0.20, 0.36] },
        { r: [1.8, 3.0], vy: [24, 38], a: [0.32, 0.54] },
        { r: [3.6, 6.2], vy: [42, 64], a: [0.28, 0.50] }
      ][layer];
      function rr(p) { return p[0] + Math.random() * (p[1] - p[0]); }
      return {
        l: layer,
        x: Math.random() * (W + 80) - 40,
        y: anywhere ? Math.random() * H : -20 - Math.random() * 60,
        r: rr(L.r), vy: rr(L.vy), a: rr(L.a),
        warm: layer < 2 && Math.random() < 0.12,
        ox: 0, oy: 0,
        amp: 9 + Math.random() * 19,
        ph: Math.random() * 6.283,
        fq: 0.38 + Math.random() * 0.85,
        rot: Math.random() * 6.283,
        rv: (Math.random() - 0.5) * (layer === 2 ? 1.1 : 0),
        tw: Math.random() * 6.283,
        v: (Math.random() * 3) | 0
      };
    }

    function populate() {
      var base = W <= 900 ? 48 : 84;
      var total = Math.round(base * scale);
      flakes = [];
      for (var i = 0; i < total; i++) {
        var q = i / total;
        flakes.push(spawn(q < 0.52 ? 0 : (q < 0.88 ? 1 : 2), true));
      }
    }

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      driftGradKey = "";
      populate();
    }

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
      if (speed > 4 && now - ptr.lastSpawn > 36 && puffs.length < 34) {
        var nearTop = ny < 54;
        var nearSearch = false;
        if (searchSnowEl && searchSnowEl.style.display !== "none") {
          var sr = searchSnowEl.getBoundingClientRect();
          if (nx >= sr.left - 10 && nx <= sr.right + 10 && ny >= sr.top - 26 && ny <= sr.bottom + 10) {
            nearSearch = true;
            if (!searchSnowEl.classList.contains("compact") && nx > sr.right - 56) {
              searchSnowEl.classList.add("wave");
              clearTimeout(waveTm);
              waveTm = setTimeout(function () { if (searchSnowEl) searchSnowEl.classList.remove("wave"); }, 420);
            }
          }
        }
        if (nearTop || nearSearch) {
          ptr.lastSpawn = now;
          for (var k = 0; k < 3; k++) {
            puffs.push({
              x: nx + (Math.random() - 0.5) * 14,
              y: ny + (Math.random() - 0.5) * 6,
              vx: ptr.vx * 1.4 + (Math.random() - 0.5) * 34,
              vy: -16 - Math.random() * 26 + ptr.vy * 0.4,
              r: 1.4 + Math.random() * 2.1,
              life: 1
            });
          }
        }
      }
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", function () { ptr.active = false; ptr.x = -999; }, { passive: true });

    window.addEventListener("pointerdown", function (e) {
      if (!running) return;
      var cx = e.clientX, cy = e.clientY, best = -1, bd = 1e9;
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        if (f.l !== 2) continue;
        var dx = f.x - cx, dy = f.y - cy, d2 = dx * dx + dy * dy;
        var extra = f.gold ? 18 : 12;
        var R = f.r * 2.0 + (e.pointerType === "mouse" ? extra : extra + 12);
        if (d2 < R * R && d2 < bd) { bd = d2; best = i; }
      }
      if (best >= 0) {
        var cf = flakes[best];
        playNext(cf.x, cf.y);
        if (cf.gold) goldTrail.length = 0;
        flakes[best] = spawn(2, false);
        return;
      }
      if (searchSnowEl && searchSnowEl.style.display !== "none" && !searchSnowEl.classList.contains("compact")) {
        var sm = searchSnowEl.querySelector(".xm-snowman");
        var r = sm && sm.getBoundingClientRect();
        if (r && r.width && cx >= r.left - 8 && cx <= r.right + 8 && cy >= r.top - 8 && cy <= r.bottom + 8) {
          playNext(r.left + r.width / 2, r.top);
          searchSnowEl.classList.add("wave");
          clearTimeout(waveTm);
          waveTm = setTimeout(function () { if (searchSnowEl) searchSnowEl.classList.remove("wave"); }, 520);
          return;
        }
      }
      if (e.pointerType !== "mouse") {
        ptr.x = cx; ptr.y = cy; ptr.active = true;
        setTimeout(function () { ptr.active = false; ptr.x = -999; }, 450);
      }
    }, { passive: true });

    /* El muñeco de nieve saluda al escribir en el buscador */
    document.addEventListener("input", function (e) {
      if (!running || !e.target || e.target.id !== "searchInput" || !searchSnowEl) return;
      searchSnowEl.classList.add("wave");
      clearTimeout(waveTm);
      waveTm = setTimeout(function () { if (searchSnowEl) searchSnowEl.classList.remove("wave"); }, 260);
    }, true);

    function tick(ts) {
      if (!running) return;
      if (!shouldRun()) { stop(); return; }
      var dt = lastT ? Math.min(0.05, (ts - lastT) / 1000) : 0.016;
      lastT = ts;

      /* Autoajuste: si el equipo va lento, baja la cantidad de copos una vez */
      if (scale === 1 && ++frames > 40) {
        if (dt > 0.034) slowFrames++;
        if (frames > 160) { if (slowFrames > 60) { scale = 0.5; populate(); } frames = -1e9; }
      }

      var isLight = document.documentElement.getAttribute("data-theme") === "light";
      var key = isLight ? "l" : "d";
      if (key !== spriteKey) { sprites = makeSprites(isLight); spriteKey = key; driftGradKey = ""; }

      /* Cachear geometría de .panel.glass cada 8 frames para drift y atenuación central */
      if ((driftTick++ & 7) === 0) {
        panelEl = panelEl && document.contains(panelEl) ? panelEl : document.querySelector(".panel.glass");
        var pr = panelEl ? panelEl.getBoundingClientRect() : null;
        if (pr && pr.width > 120) {
          panelBox = { l: pr.left + 22, r: pr.right - 22, t: pr.top + 16, b: pr.bottom - 16 };
          if (pr.top > 6 && pr.top < H - 80) {
            var nb = Math.ceil((pr.width - 44) / BIN);
            if (drift.h.length !== nb) { drift.h = []; for (var z = 0; z < nb; z++) drift.h.push(0); }
            drift.x0 = pr.left + 22; drift.w = nb * BIN; drift.top = pr.top + 2;
          } else { drift.w = 0; }
        } else {
          panelBox = null;
          drift.w = 0;
        }
      }

      ctx.clearRect(0, 0, W, H);
      var t = ts * 0.001;
      goldT -= dt;
      if (goldT <= 0) {
        goldT = 4.2;
        var cand = [];
        for (var q = 0; q < flakes.length; q++) if (flakes[q].l === 2 && flakes[q].y > 50 && flakes[q].y < H - 70) cand.push(flakes[q]);
        for (var q2 = 0; q2 < flakes.length; q2++) flakes[q2].gold = false;
        goldTrail.length = 0;
        if (cand.length) cand[(Math.random() * cand.length) | 0].gold = true;
      }

      /* Viento: brisa suave + ráfagas orgánicas */
      var g1 = Math.sin(t * 0.23), g2 = Math.sin(t * 0.61 + 1.7);
      var gust = g1 * g1 * g1 * 30 + g2 * 9;
      var wind = 5.5 + gust;

      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        var depth = f.l === 0 ? 0.45 : (f.l === 1 ? 0.85 : 1.45);
        if (ptr.active) {
          var dx = f.x - ptr.x, dy = f.y - ptr.y;
          var d2 = dx * dx + dy * dy, R = f.l === 2 ? 125 : 96;
          if (d2 < R * R && d2 > 1) {
            var d = Math.sqrt(d2), k = 1 - d / R;
            f.ox += ((dx / d) * 180 * k - (dy / d) * 65 * k + ptr.vx * 0.55) * dt * depth;
            f.oy += ((dy / d) * 180 * k + (dx / d) * 65 * k + ptr.vy * 0.35) * dt * depth;
          }
        }
        f.ox *= 0.93; f.oy *= 0.93;
        f.y += (f.vy + f.oy) * dt;
        f.x += (wind * depth + f.ox + Math.sin(t * f.fq + f.ph) * f.amp * depth * 0.58) * dt;
        f.rot += f.rv * dt;

        if (f.l < 2 && drift.w && f.x > drift.x0 && f.x < drift.x0 + drift.w) {
          var bi = ((f.x - drift.x0) / BIN) | 0, hh = drift.h[bi] || 0;
          if (f.y >= drift.top - hh && f.y < drift.top - hh + 6 + f.vy * dt && Math.random() < 0.85) {
            var amt = f.l === 1 ? 1.05 : 0.55;
            for (var d3 = -2; d3 <= 2; d3++) {
              var k2 = bi + d3;
              if (k2 >= 0 && k2 < drift.h.length) drift.h[k2] = Math.min(DRIFT_MAX, drift.h[k2] + amt * (1 - Math.abs(d3) * 0.3));
            }
            f.y = H + 30;
          }
        }
        if (f.y > H + 20) {
          if (f.gold) goldTrail.length = 0;
          var nf = spawn(f.l, false);
          nf.x = Math.random() * (W + 80) - 40;
          flakes[i] = f = nf;
        }
        if (f.x < -50) f.x = W + 40; else if (f.x > W + 50) f.x = -40;

        var tw = 0.86 + 0.14 * Math.sin(t * 2.1 + f.tw);
        var alpha = f.a * tw;
        /* Atenuación sutil sobre la zona central de .panel.glass para máxima legibilidad de tarjetas */
        if (!f.gold && panelBox && f.x > panelBox.l && f.x < panelBox.r && f.y > panelBox.t && f.y < panelBox.b) {
          alpha *= (f.l === 2 ? 0.52 : 0.64);
        }

        if (f.l === 2) {
          var s = f.r * 2.3;
          if (f.gold) {
            /* Micro-estela sutil tipo luciérnaga */
            goldTrailT += dt;
            if (goldTrailT >= 0.045) {
              goldTrailT = 0;
              goldTrail.unshift({ x: f.x, y: f.y });
              if (goldTrail.length > 5) goldTrail.pop();
            }
            for (var ti = goldTrail.length - 1; ti >= 0; ti--) {
              var tp = goldTrail[ti], frac = 1 - (ti + 1) / (goldTrail.length + 1);
              ctx.globalAlpha = frac * (isLight ? 0.36 : 0.44);
              ctx.fillStyle = isLight ? "#c98a12" : "#f8d98b";
              ctx.beginPath();
              ctx.arc(tp.x, tp.y, 0.8 + frac * 1.4, 0, 6.283);
              ctx.fill();
            }
            /* Doble halo dorado respirando suavemente (sprite pre-renderizado) */
            var pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
            var hs = s * (2.6 + pulse * 0.75);
            ctx.globalAlpha = (isLight ? 0.55 : 0.72) + pulse * 0.22;
            ctx.drawImage(sprites.goldHalo, f.x - hs / 2, f.y - hs / 2, hs, hs);

            ctx.globalAlpha = Math.min(1, alpha + 0.34);
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.rot);
            ctx.drawImage(sprites.crystal[f.v], -s / 2, -s / 2, s, s);
            ctx.restore();

            /* Anillo fino champán + núcleo marfil luminoso */
            ctx.globalAlpha = 0.34 + 0.38 * pulse;
            ctx.strokeStyle = isLight ? "#b88628" : "#f8d98b";
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(f.x, f.y, s * 0.58 + pulse * 2.8, 0, 6.283);
            ctx.stroke();

            ctx.globalAlpha = 0.96;
            ctx.fillStyle = "#fffdf4";
            ctx.beginPath();
            ctx.arc(f.x, f.y, 2.0, 0, 6.283);
            ctx.fill();
          } else {
            ctx.globalAlpha = Math.min(1, alpha);
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.rot);
            ctx.drawImage(sprites.crystal[f.v], -s / 2, -s / 2, s, s);
            ctx.restore();
          }
        } else {
          var sz = f.r * 2.5;
          ctx.globalAlpha = Math.min(1, alpha);
          var spr = f.warm ? sprites.softWarm : sprites.soft[f.r > 2.2 ? 1 : 0];
          ctx.drawImage(spr, f.x - sz / 2, f.y - sz / 2, sz, sz);
        }
      }

      /* Nieve fina acumulada sobre el borde superior del panel (se limpia con el cursor) */
      if (drift.w) {
        if (ptr.active && Math.abs(ptr.y - drift.top) < 30 && Math.abs(ptr.vx) + Math.abs(ptr.vy) > 3) {
          var c0 = ((ptr.x - drift.x0) / BIN) | 0, wiped = 0;
          for (var m = c0 - 6; m <= c0 + 6; m++) {
            if (m >= 0 && m < drift.h.length && drift.h[m] > 0.35) { wiped += drift.h[m]; drift.h[m] *= 0.72; }
          }
          if (wiped > 2.5 && puffs.length < 36) {
            puffs.push({ x: ptr.x + (Math.random() - 0.5) * 18, y: drift.top - 5, vx: ptr.vx * 1.9 + (Math.random() - 0.5) * 44, vy: -26 - Math.random() * 26, r: 1.6 + Math.random() * 1.8, life: 1 });
          }
        }
        var any = false;
        for (var hq = 0; hq < drift.h.length; hq++) if (drift.h[hq] > 0.25) { any = true; break; }
        if (any) {
          var gKey = key + ":" + Math.round(drift.top);
          if (gKey !== driftGradKey) {
            driftGradKey = gKey;
            driftGrad = ctx.createLinearGradient(0, drift.top - DRIFT_MAX, 0, drift.top + 2);
            if (isLight) {
              driftGrad.addColorStop(0, "rgba(255,255,255,.94)");
              driftGrad.addColorStop(0.65, "rgba(232,243,255,.82)");
              driftGrad.addColorStop(1, "rgba(186,214,244,.38)");
            } else {
              driftGrad.addColorStop(0, "rgba(252,253,255,.9)");
              driftGrad.addColorStop(0.6, "rgba(218,238,255,.68)");
              driftGrad.addColorStop(1, "rgba(176,212,248,.18)");
            }
          }
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.moveTo(drift.x0, drift.top + 1);
          for (var hi = 0; hi < drift.h.length; hi++) {
            var l0 = drift.h[hi - 1 < 0 ? 0 : hi - 1], l1 = drift.h[hi], l2 = drift.h[hi + 1 >= drift.h.length ? hi : hi + 1];
            ctx.lineTo(drift.x0 + hi * BIN + BIN / 2, drift.top - (l0 + l1 * 2 + l2) / 4);
          }
          ctx.lineTo(drift.x0 + drift.w, drift.top + 1);
          ctx.closePath();
          ctx.fillStyle = driftGrad;
          ctx.fill();

          /* Destello especular sutil de 1px en la cresta de nieve */
          ctx.beginPath();
          for (var hs2 = 0; hs2 < drift.h.length; hs2++) {
            var s0 = drift.h[hs2 - 1 < 0 ? 0 : hs2 - 1], s1 = drift.h[hs2], s2 = drift.h[hs2 + 1 >= drift.h.length ? hs2 : hs2 + 1];
            var sx = drift.x0 + hs2 * BIN + BIN / 2;
            var sy = drift.top - (s0 + s1 * 2 + s2) / 4;
            if (hs2 === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
          }
          ctx.strokeStyle = isLight ? "rgba(255,255,255,.92)" : "rgba(255,252,244,.78)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      /* Chispas doradas y notas musicales flotando */
      for (var si = sparks.length - 1; si >= 0; si--) {
        var sp = sparks[si];
        sp.vy += 120 * dt; sp.vx *= 0.97;
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt * 1.1;
        if (sp.life <= 0) { sparks.splice(si, 1); continue; }
        ctx.globalAlpha = Math.min(1, sp.life);
        ctx.fillStyle = sp.r > 1.8 ? "#fff6da" : "#f8d98b";
        ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, 6.283); ctx.fill();
      }
      if (notes.length) {
        ctx.font = "700 24px serif"; ctx.textAlign = "center";
        for (var ni = notes.length - 1; ni >= 0; ni--) {
          var nt = notes[ni];
          nt.y -= 44 * dt; nt.x += Math.sin(t * 4 + ni) * 14 * dt + nt.vx * dt; nt.life -= dt * 0.7;
          if (nt.life <= 0) { notes.splice(ni, 1); continue; }
          ctx.globalAlpha = Math.min(1, nt.life * 1.6);
          ctx.shadowColor = isLight ? "rgba(184,134,40,.45)" : "#f8d98b";
          ctx.shadowBlur = 8;
          ctx.fillStyle = isLight ? "#b88628" : "#f8d98b";
          ctx.fillText(nt.ch, nt.x, nt.y);
          ctx.shadowBlur = 0;
        }
      }
      ctx.globalAlpha = 1;

      /* Polvo de nieve levantado al jugar con los bordes nevados */
      for (var j = puffs.length - 1; j >= 0; j--) {
        var pf = puffs[j];
        pf.vy += 68 * dt;
        pf.vx *= 0.95;
        pf.x += pf.vx * dt;
        pf.y += pf.vy * dt;
        pf.life -= dt * 1.35;
        if (pf.life <= 0) { puffs.splice(j, 1); continue; }
        var ps = pf.r * (1.15 + pf.life) * 2.4;
        ctx.globalAlpha = pf.life * 0.8;
        ctx.drawImage(sprites.soft[1], pf.x - ps / 2, pf.y - ps / 2, ps, ps);
      }
      ctx.globalAlpha = 1;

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
      goldTrail.length = 0;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      canvas.classList.remove("on");
    }

    function sync() { shouldRun() ? start() : stop(); }

    var rsT = 0;
    window.addEventListener("resize", function () { clearTimeout(rsT); rsT = setTimeout(function () { if (running) resize(); }, 120); }, { passive: true });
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
                '<stop offset="0" stop-color="#fffdf7"/><stop offset=".44" stop-color="#f8d98b"/>' +
                '<stop offset=".78" stop-color="#54cea2"/><stop offset="1" stop-color="#d44a60"/>' +
              '</linearGradient>' +
              '<linearGradient id="xmOvHatRed" x1="0" y1="0" x2="1" y2="1">' +
                '<stop offset="0" stop-color="#e24357"/><stop offset="1" stop-color="#8b142c"/>' +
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

      var crumbs = document.getElementById("crumbs");
      if (crumbs) new MutationObserver(decorateHomeIcons).observe(crumbs, { childList: true, subtree: true });
      var homeBtn = document.getElementById("homeBtn");
      if (homeBtn) new MutationObserver(decorateHomeIcons).observe(homeBtn, { childList: true, subtree: true });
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
