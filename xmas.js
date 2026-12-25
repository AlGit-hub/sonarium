/* ==========================================================================
   Sonarium · Modo Navideño "Cabaña musical de Nochebuena" (Cozy, Cute & Pro)
   - Guirnalda musical interactiva (péndulo + onda de luz + Noche de paz)
   - Muñequito músico adorable con audífonos, parpadeo y reacciones vivas
   - Mini píldora de temporada + efecto "Globo de nieve" + filtros #Villancicos
   - Nieve mágica (copos, bokeh cálido, estrellitas 4 puntas y estrella dorada)
   - Vigencia anual: 1 de diciembre al 7 de enero inclusive (hora local).
   - Clave de estado anclada al año de diciembre: "sonarium.xmas.<añoDic>".
   - Parámetros de prueba: ?xmas=intro | ?xmas=on | ?xmas=bye | ?xmas=off
   ========================================================================== */
(function () {
  "use strict";

  var CLEF_D = "M434 2Q464 -103 464 -170Q464 -223 427.0 -257.0Q390 -291 337 -291Q287 -291 250.0 -261.5Q213 -232 213 -190Q213 -160 233.5 -133.5Q254 -107 283.5 -107.0Q313 -107 331.5 -128.5Q350 -150 350 -178Q350 -240 280 -240Q298 -268 338 -268Q353 -268 368.5 -263.5Q384 -259 401.0 -248.0Q418 -237 428.5 -213.5Q439 -190 439 -157Q439 -136 411 -6Q389 -12 356 -12Q259 -12 189.5 60.0Q120 132 120 232Q120 267 131.5 303.0Q143 339 157.5 366.5Q172 394 200.5 428.5Q229 463 248.5 483.5Q268 504 303 539Q280 621 280 689Q280 779 313.0 839.5Q346 900 379 900Q389 900 401.5 887.0Q414 874 426.0 851.0Q438 828 446.5 790.5Q455 753 455 710Q455 551 342 447L368 329Q384 332 397 332Q458 332 500.0 282.5Q542 233 542 162Q542 44 434 2ZM426 746Q426 801 394 801Q358 801 333.0 748.0Q308 695 308 630Q308 588 321 557Q359 580 392.5 639.5Q426 699 426 746ZM498 128Q498 183 466.0 216.0Q434 249 383 249L428 23Q498 52 498 128ZM407 17 361 247Q334 241 311.5 214.0Q289 187 289 158Q289 143 295.0 128.5Q301 114 309.5 104.0Q318 94 327.0 86.0Q336 78 342.0 74.5Q348 71 348 71L340 66Q307 75 277.5 106.0Q248 137 248 184Q248 231 277.5 270.5Q307 310 343 323L325 430Q168 299 168 177Q168 104 223.0 55.0Q278 6 348 6Q365 6 407 17Z";

  function hatSvg(gradId) {
    return '<g class="xm-hat-g">' +
      '<path d="M294 -846 C318 -965, 434 -992, 502 -896 C512 -882, 515 -864, 504 -856 C462 -884, 412 -868, 388 -826 Z" fill="url(#' + gradId + ')" stroke="rgba(255,246,226,.34)" stroke-width="6" stroke-linejoin="round"/>' +
      '<path d="M276 -840 C328 -864, 396 -856, 444 -818 C456 -808, 452 -786, 434 -784 C382 -812, 326 -818, 280 -802 C264 -798, 260 -832, 276 -840 Z" fill="#fffdf9" stroke="rgba(220,232,248,.65)" stroke-width="5"/>' +
      '<circle cx="512" cy="-862" r="30" fill="#ffffff" stroke="rgba(220,232,248,.68)" stroke-width="5"/>' +
    '</g>';
  }

  var CRACKS_SVG =
    '<svg class="xm-cracks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs>' +
        '<linearGradient id="xmCrackG" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#fffdf6" stop-opacity=".95"/>' +
          '<stop offset=".48" stop-color="#fde68a" stop-opacity=".88"/>' +
          '<stop offset="1" stop-color="#f5b452" stop-opacity=".82"/>' +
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

  /* Paleta cálida de bombillas de vidrio: miel, champán, rubí suave, menta pino y perla tibia */
  var BULB_PALETTE = [
    { c: "#ffb84d", hi: "#fff3cc", glow: "rgba(255,184,77,.52)" },
    { c: "#f25c73", hi: "#ffd6dd", glow: "rgba(242,92,115,.46)" },
    { c: "#fde68a", hi: "#fffdf0", glow: "rgba(253,230,138,.52)" },
    { c: "#4cd4a3", hi: "#d6fff0", glow: "rgba(76,212,163,.44)" },
    { c: "#fff0cf", hi: "#ffffff", glow: "rgba(255,240,207,.5)" }
  ];

  function bulbSvg(pal, uid) {
    return '<svg viewBox="0 0 20 26" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<defs>' +
        '<radialGradient id="xb' + uid + '" cx="38%" cy="34%" r="65%">' +
          '<stop offset="0" stop-color="' + pal.hi + '"/>' +
          '<stop offset=".55" stop-color="' + pal.c + '"/>' +
          '<stop offset="1" stop-color="' + pal.c + '" stop-opacity=".86"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<circle class="xm-b-halo" cx="10" cy="14.5" r="9.5" fill="' + pal.glow + '"/>' +
      '<rect x="7.6" y="1.5" width="4.8" height="4.2" rx="1.2" fill="#cfa048" stroke="rgba(255,248,224,.5)" stroke-width=".45"/>' +
      '<path class="xm-b-glass" d="M6.4 6.2 C5.2 9, 4.8 14, 7.2 17.8 C8.4 19.6, 11.6 19.6, 12.8 17.8 C15.2 14, 14.8 9, 13.6 6.2 Z" fill="url(#xb' + uid + ')"/>' +
      '<ellipse cx="8.4" cy="10.8" rx="1.2" ry="2.6" fill="#ffffff" opacity=".68" transform="rotate(-10 8.4 10.8)"/>' +
    '</svg>';
  }

  /* Guirnalda musical superior para .panel.glass (mantiene pointer-events: none; hit-test en window) */
  function buildPanelGarland(count) {
    var wire =
      '<svg class="xm-garland-wire" viewBox="0 0 1000 28" preserveAspectRatio="none" aria-hidden="true">' +
        '<path class="xm-wire-path" d="M0 3 Q125 14 250 7 T500 7 T750 7 T1000 3" fill="none" stroke="rgba(220,188,128,.38)" stroke-width="1.25"/>' +
      '</svg>';
    var items = "";
    for (var i = 0; i < count; i++) {
      var pct = ((i + 0.5) / count) * 94 + 3; /* 3%..97% */
      /* Altura suave siguiendo la curva catenaria */
      var phase = ((pct / 25) % 1) * Math.PI;
      var topPx = Math.round(3 + Math.sin(phase) * 5.2);
      var pal = BULB_PALETTE[i % BULB_PALETTE.length];
      var altCls = (i % 2 === 0) ? " b-alt" : " b-alt2";
      items += '<span class="xm-bulb-item' + altCls + '" data-bi="' + i + '" style="left:' + pct.toFixed(2) + '%;top:' + topPx + 'px">' +
        bulbSvg(pal, "p" + i) +
      '</span>';
    }
    return wire + items;
  }

  /* Mini guirnalda curva de 7 bombillas SVG cálidas para todos los modales (.modal.glass) */
  var MODAL_GARLAND_SVG = (function () {
    var xs = [10, 23, 36.5, 50, 63.5, 77, 90];
    var ys = [5.2, 8.6, 10.2, 10.8, 10.2, 8.6, 5.2];
    var defs = "", bulbs = "";
    for (var i = 0; i < xs.length; i++) {
      var pal = BULB_PALETTE[i % BULB_PALETTE.length];
      var x = xs[i] * 4, y = ys[i];
      defs += '<radialGradient id="xmb' + i + '" cx="38%" cy="32%" r="68%">' +
        '<stop offset="0" stop-color="' + pal.hi + '"/>' +
        '<stop offset=".6" stop-color="' + pal.c + '"/>' +
        '<stop offset="1" stop-color="' + pal.c + '" stop-opacity=".85"/>' +
      '</radialGradient>';
      bulbs += '<g transform="translate(' + x + ' ' + y + ')">' +
        '<circle cx="0" cy="6.2" r="7.2" fill="' + pal.glow + '"/>' +
        '<rect x="-2" y="-1" width="4" height="3" rx="1" fill="#cfa048"/>' +
        '<path d="M-2.8 2 C-3.6 4.4, -3.4 7.8, -1.6 9.8 C-.6 10.8, .6 10.8, 1.6 9.8 C3.4 7.8, 3.6 4.4, 2.8 2 Z" fill="url(#xmb' + i + ')"/>' +
        '<ellipse cx="-1" cy="5.2" rx=".8" ry="1.8" fill="#ffffff" opacity=".68"/>' +
      '</g>';
    }
    return '<svg viewBox="0 0 400 22" preserveAspectRatio="xMidYMin meet" aria-hidden="true">' +
      '<defs>' + defs + '</defs>' +
      '<path d="M4 2 Q200 15 396 2" fill="none" stroke="rgba(218,182,118,.44)" stroke-width="1.15"/>' +
      bulbs +
    '</svg>';
  })();

  /* Adorno colgante Liquid Glass (esfera rubí-dorada con péndulo en escritorio > 960px) */
  var ORNAMENT_SVG =
    '<svg viewBox="0 0 32 48" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<defs>' +
        '<radialGradient id="xmOrnBall" cx="34%" cy="30%" r="68%">' +
          '<stop offset="0" stop-color="#ffd4dc"/>' +
          '<stop offset=".35" stop-color="#e2435b"/>' +
          '<stop offset=".8" stop-color="#9e1830"/>' +
          '<stop offset="1" stop-color="#690e20"/>' +
        '</radialGradient>' +
        '<linearGradient id="xmOrnGold" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#fff6d6"/><stop offset=".5" stop-color="#f5c45e"/><stop offset="1" stop-color="#a86e18"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<line x1="16" y1="0" x2="16" y2="16" stroke="rgba(255,222,148,.65)" stroke-width="1.1"/>' +
      '<circle cx="16" cy="17.5" r="2.2" fill="none" stroke="url(#xmOrnGold)" stroke-width="1.2"/>' +
      '<rect x="11.5" y="19.2" width="9" height="4.2" rx="1.5" fill="url(#xmOrnGold)"/>' +
      '<circle cx="16" cy="33" r="11" fill="url(#xmOrnBall)" stroke="rgba(255,232,182,.5)" stroke-width=".9"/>' +
      '<path d="M10.5 29 Q16 33.5 21.5 29" fill="none" stroke="rgba(255,228,158,.58)" stroke-width="1.1" stroke-linecap="round"/>' +
      '<path d="M16 27.2 L17 29.8 L19.6 30.8 L17 31.8 L16 34.4 L15 31.8 L12.4 30.8 L15 29.8 Z" fill="#fff6d6" opacity=".88"/>' +
      '<ellipse cx="12.2" cy="28.2" rx="2.2" ry="3.8" fill="#ffffff" opacity=".36" transform="rotate(-22 12.2 28.2)"/>' +
    '</svg>';

  /* Muñequito músico protagonista (~44x46px) con audífonos, parpadeo, bufanda a rayas y notita dorada */
  var SEARCH_SNOW_HTML =
    '<svg class="xm-search-ridge" viewBox="0 0 320 10" preserveAspectRatio="none" aria-hidden="true">' +
      '<path class="xm-sr-shade" d="M8 9 C42 4, 86 7, 134 5 C182 3, 228 7, 272 4 C292 3, 306 5, 314 9 L314 10 L8 10 Z" fill="rgba(255,226,172,.34)"/>' +
      '<path class="xm-sr-top" d="M10 8.2 C44 3.4, 86 6.2, 134 4.4 C182 2.8, 228 6.2, 272 3.5 C292 2.4, 306 4.4, 312 8.2 L312 9.4 L10 9.4 Z" fill="rgba(255,252,246,.94)"/>' +
    '</svg>' +
    '<svg class="xm-snowman" viewBox="0 0 48 50" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<defs>' +
        '<radialGradient id="xmSmBody" cx="36%" cy="30%" r="70%">' +
          '<stop offset="0" stop-color="#ffffff"/>' +
          '<stop offset=".65" stop-color="#f7f4ef"/>' +
          '<stop offset="1" stop-color="#d8e3f2"/>' +
        '</radialGradient>' +
        '<linearGradient id="xmSmScarf" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#ee455c"/>' +
          '<stop offset=".55" stop-color="#c4223b"/>' +
          '<stop offset="1" stop-color="#8b142c"/>' +
        '</linearGradient>' +
        '<linearGradient id="xmSmGold" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#fff6d4"/>' +
          '<stop offset=".55" stop-color="#f8c85a"/>' +
          '<stop offset="1" stop-color="#d4881c"/>' +
        '</linearGradient>' +
      '</defs>' +
      /* Sombra de contacto */
      '<ellipse cx="24" cy="46.2" rx="12.5" ry="2.6" fill="rgba(12,14,32,.26)"/>' +
      /* Cuerpo inferior esponjoso */
      '<ellipse cx="24" cy="36.5" rx="12.2" ry="9.6" fill="url(#xmSmBody)" stroke="rgba(204,218,238,.72)" stroke-width=".7"/>' +
      /* Botoncitos */
      '<circle cx="24" cy="33.5" r="1.25" fill="#2c3248"/>' +
      '<circle cx="24" cy="38.2" r="1.25" fill="#2c3248"/>' +
      /* Bracitos de ramita */
      '<path d="M12.5 34 L6.4 29.2 M8.8 31.1 L7.2 27.6 M35.5 34 L41.2 28.8 M38.8 31 L40.2 27.2" stroke="#8b5e3c" stroke-width="1.45" stroke-linecap="round"/>' +
      /* Notita musical dorada flotante junto al bracito derecho */
      '<g class="xm-sm-note">' +
        '<path d="M39.5 22.8 V15.4 L44.2 14.1 V20.8" fill="none" stroke="url(#xmSmGold)" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<ellipse cx="38.1" cy="23" rx="2.1" ry="1.5" fill="url(#xmSmGold)" transform="rotate(-18 38.1 23)"/>' +
        '<ellipse cx="42.8" cy="21" rx="2.1" ry="1.5" fill="url(#xmSmGold)" transform="rotate(-18 42.8 21)"/>' +
      '</g>' +
      /* Cabeza + audífonos + rostro adorable (animable) */
      '<g class="xm-sm-head">' +
        /* Diadema de audífonos */
        '<path d="M14.2 18.2 C14.2 8.2, 33.8 8.2, 33.8 18.2" fill="none" stroke="url(#xmSmScarf)" stroke-width="2.6" stroke-linecap="round"/>' +
        /* Cabeza */
        '<circle cx="24" cy="19.5" r="8.8" fill="url(#xmSmBody)" stroke="rgba(204,218,238,.72)" stroke-width=".7"/>' +
        /* Orejeras acogedoras (dorado + peluche crema) */
        '<ellipse cx="14.5" cy="19.4" rx="2.8" ry="3.8" fill="url(#xmSmGold)" stroke="#fff8e2" stroke-width=".7"/>' +
        '<ellipse cx="33.5" cy="19.4" rx="2.8" ry="3.8" fill="url(#xmSmGold)" stroke="#fff8e2" stroke-width=".7"/>' +
        /* Mejillas sonrojadas */
        '<g class="xm-sm-blush">' +
          '<ellipse cx="18.6" cy="21.4" rx="2.1" ry="1.25" fill="#f4728a"/>' +
          '<ellipse cx="29.4" cy="21.4" rx="2.1" ry="1.25" fill="#f4728a"/>' +
        '</g>' +
        /* Ojos que parpadean con brillo cute */
        '<g class="xm-sm-eyes">' +
          '<circle cx="20.6" cy="18.2" r="1.45" fill="#1b2036"/>' +
          '<circle cx="27.4" cy="18.2" r="1.45" fill="#1b2036"/>' +
          '<circle cx="21.1" cy="17.7" r=".48" fill="#ffffff"/>' +
          '<circle cx="27.9" cy="17.7" r=".48" fill="#ffffff"/>' +
        '</g>' +
        /* Nariz zanahoria y sonrisita */
        '<path d="M24 19.6 L28.6 20.6 L24 21.8 Z" fill="#f59e0b"/>' +
        '<path d="M21.4 23.1 Q24 24.8 26.6 23.1" fill="none" stroke="#47516e" stroke-width=".9" stroke-linecap="round"/>' +
      '</g>' +
      /* Bufanda carmesí a rayas doradas */
      '<path d="M16.2 26.6 Q24 29.8 31.8 26.6" fill="none" stroke="url(#xmSmScarf)" stroke-width="3.6" stroke-linecap="round"/>' +
      '<path d="M27.8 27.6 L30.6 35.8" fill="none" stroke="url(#xmSmScarf)" stroke-width="3.2" stroke-linecap="round"/>' +
      '<path d="M19.2 27.6 L19.8 28.9 M24 28.4 L24 29.8 M28.6 27.5 L28 28.8 M28.9 31.2 L30.3 30.8 M29.8 33.8 L31.2 33.4" stroke="#fde68a" stroke-width="1.05" stroke-linecap="round"/>' +
    '</svg>';

  /* Encanto ilustrado luminoso en dorado cálido y crema para #greeting (.xm-gi) */
  var GREET_CHARM_SVG =
    '<svg viewBox="0 0 26 26" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<defs>' +
        '<linearGradient id="xmStarG" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#fffdf4"/>' +
          '<stop offset=".45" stop-color="#fde68a"/>' +
          '<stop offset="1" stop-color="#e8a430"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<path d="M13 1.6 L15.4 9.6 L23.4 12 L15.4 14.4 L13 22.4 L10.6 14.4 L2.6 12 L10.6 9.6 Z" fill="url(#xmStarG)"/>' +
      '<path d="M13 5.5 L14.1 10.9 L19.5 12 L14.1 13.1 L13 18.5 L11.9 13.1 L6.5 12 L11.9 10.9 Z" fill="#ffffff" opacity=".78"/>' +
      '<circle cx="20.4" cy="5.2" r="1.4" fill="#fde68a"/>' +
      '<circle cx="5.4" cy="19.2" r="1.1" fill="#fff4cc"/>' +
    '</svg>';

  /* Ícono SVG globo de nieve para la píldora interactiva de temporada */
  var SNOWGLOBE_ICON_SVG =
    '<svg viewBox="0 0 20 20" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<defs>' +
        '<radialGradient id="xmSgG" cx="35%" cy="30%" r="70%">' +
          '<stop offset="0" stop-color="#ffffff" stop-opacity=".85"/>' +
          '<stop offset=".55" stop-color="#fde68a" stop-opacity=".35"/>' +
          '<stop offset="1" stop-color="#e89a38" stop-opacity=".2"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<circle cx="10" cy="8.8" r="6.8" fill="url(#xmSgG)" stroke="currentColor" stroke-width="1.2"/>' +
      '<path d="M10 5.4 L12.4 9.8 H7.6 Z" fill="#38b88a"/>' +
      '<path d="M10 7.6 L13 11.8 H7 Z" fill="#2a946e"/>' +
      '<circle cx="10" cy="4.8" r="1.05" fill="#fde68a"/>' +
      '<circle cx="6.8" cy="7.5" r=".7" fill="#fff"/>' +
      '<circle cx="13.2" cy="7.2" r=".7" fill="#fff"/>' +
      '<path d="M5.4 15.2 H14.6 L15.4 17.6 H4.6 Z" fill="#c83c54" stroke="rgba(255,244,214,.65)" stroke-width=".6"/>' +
    '</svg>';

  /* Mini campanita dorada SVG para chips #Villancicos */
  var BELL_ICON_SVG =
    '<svg viewBox="0 0 18 18" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<defs>' +
        '<linearGradient id="xmBlG" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#fff6d6"/><stop offset=".55" stop-color="#f5c45e"/><stop offset="1" stop-color="#c47c18"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<path d="M9 2.4 C6.2 2.4, 4.6 4.6, 4.4 7.6 L3.2 12.2 H14.8 L13.6 7.6 C13.4 4.6, 11.8 2.4, 9 2.4 Z" fill="url(#xmBlG)" stroke="rgba(255,255,255,.55)" stroke-width=".6" stroke-linejoin="round"/>' +
      '<circle cx="9" cy="14" r="1.5" fill="#fde68a"/>' +
      '<path d="M6.6 4.4 L11.4 4.4" stroke="#e2435b" stroke-width="1.3" stroke-linecap="round"/>' +
    '</svg>';

  var BOKEH_SPECS = [
    ["8%",  "12%", 230, "rgba(255,196,92,.48)", "8.0s", "0s"],
    ["84%", "10%", 230, "rgba(218,62,86,.38)",  "9.2s", "-2.1s"],
    ["76%", "76%", 240, "rgba(44,168,124,.36)", "9.8s", "-3.4s"],
    ["14%", "80%", 210, "rgba(248,212,126,.38)","8.4s", "-1.2s"],
    ["50%", "5%",  190, "rgba(255,228,164,.36)","7.2s", "-4.0s"],
    ["92%", "48%", 180, "rgba(255,184,82,.32)", "8.9s", "-2.8s"]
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
          '<stop offset="0" stop-color="#fffdf6"/><stop offset=".44" stop-color="#fde68a"/>' +
          '<stop offset=".78" stop-color="#54cea2"/><stop offset="1" stop-color="#e04860"/>' +
        '</linearGradient>' +
        '<linearGradient id="xmSpHatRed" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#ee455c"/><stop offset="1" stop-color="#8b142c"/>' +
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
        '<defs><linearGradient id="xmNbHatRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ee455c"/><stop offset="1" stop-color="#8b142c"/></linearGradient></defs>');
      svg.insertAdjacentHTML("beforeend", hatSvg("xmNbHatRed"));
      var g = svg.querySelector(".xm-hat-g");
      if (g) { g.style.opacity = "1"; g.style.transform = "none"; }
    }
  }

  /* ---------- 2. Guirnalda musical, modales, adorno colgante, muñequito y píldora ---------- */
  var searchSnowEl = null;
  var panelFrostEl = null;
  var ornamentEl = null;
  var seasonPillEl = null;
  var snowApi = null;

  function placeSearchSnow() {
    var inp = document.getElementById("searchInput");
    var bar = inp && inp.parentElement;
    if (!inp || !bar || !searchSnowEl) return;
    if (inp.offsetWidth < 80) { searchSnowEl.style.display = "none"; return; }
    searchSnowEl.style.display = "";
    searchSnowEl.style.left = inp.offsetLeft + "px";
    searchSnowEl.style.top = (inp.offsetTop - 6) + "px";
    searchSnowEl.style.width = inp.offsetWidth + "px";
    searchSnowEl.style.height = "9px";

    /* Garantizar espacio libre arriba del buscador para el muñequito (~44px) */
    var inpR = inp.getBoundingClientRect();
    var headerEl = document.querySelector(".home-header");
    var subEl = document.getElementById("homeSub");
    var topRef = 0;
    if (subEl && subEl.offsetHeight > 0) topRef = Math.max(topRef, subEl.getBoundingClientRect().bottom);
    if (headerEl && headerEl.offsetHeight > 0) topRef = Math.max(topRef, headerEl.getBoundingClientRect().bottom);
    var clearance = topRef ? (inpR.top - topRef) : 44;
    var needCompact = (window.innerWidth <= 720) || (inp.offsetWidth < 180) || (clearance < 24);
    searchSnowEl.classList.toggle("compact", needCompact);
  }

  function placeOrnament() {
    if (!ornamentEl) return;
    var panel = document.querySelector(".panel.glass");
    if (!panel || window.innerWidth <= 960) { ornamentEl.style.display = "none"; return; }
    var pr = panel.getBoundingClientRect();
    var actions = document.querySelector(".home-header .actions");
    if (!actions) { ornamentEl.style.display = "none"; return; }
    var ar = actions.getBoundingClientRect();
    var maxLeft = pr.left + 20;
    document.querySelectorAll(".home-header .greet-row > *, #homeSub, #nbChip").forEach(function (el) {
      if (el.offsetWidth > 0 && el.offsetHeight > 0) {
        var er = el.getBoundingClientRect();
        if (er.top < ar.bottom + 10) maxLeft = Math.max(maxLeft, er.right);
      }
    });
    var gap = ar.left - maxLeft;
    if (gap > 48) {
      var cx = (maxLeft + ar.left) / 2 - pr.left - 14;
      ornamentEl.style.display = "";
      ornamentEl.style.left = Math.round(cx) + "px";
    } else {
      ornamentEl.style.display = "none";
    }
  }

  function getSeasonPillLabel() {
    var now = new Date();
    var m = now.getMonth(), d = now.getDate();
    var en = isEn();
    if (m === 11 && d === 24) return en ? "Christmas Eve" : "Nochebuena";
    if (m === 11 && d === 25) return en ? "Merry Christmas!" : "¡Feliz Navidad!";
    if (m === 11 && d < 24) {
      var left = 25 - d;
      return en ? ("Christmas · " + left + "d") : ("Navidad · " + left + " d");
    }
    if (m === 0 && d >= 6) return en ? "Epiphany" : "Reyes";
    return en ? "Holidays" : "Fiestas";
  }

  function decorateSeasonPill() {
    if (document.getElementById("xmasPill")) return;
    var row = document.querySelector(".home-header .greet-row");
    if (!row) return;
    seasonPillEl = document.createElement("button");
    seasonPillEl.id = "xmasPill";
    seasonPillEl.type = "button";
    seasonPillEl.className = "xm-season-pill";
    seasonPillEl.title = isEn() ? "Shake the snowglobe!" : "¡Agita el globo de nieve!";
    seasonPillEl.innerHTML = SNOWGLOBE_ICON_SVG + '<span>' + getSeasonPillLabel() + '</span>';
    seasonPillEl.addEventListener("click", function () {
      seasonPillEl.classList.remove("shake");
      void seasonPillEl.offsetWidth;
      seasonPillEl.classList.add("shake");
      var r = seasonPillEl.getBoundingClientRect();
      if (snowApi) snowApi.snowglobe(r.left + r.width / 2, r.top + r.height / 2);
    });
    row.appendChild(seasonPillEl);
  }

  function decorateModals() {
    document.querySelectorAll(".modal.glass").forEach(function (modal) {
      if (modal.querySelector(".xm-modal-garland")) return;
      var g = document.createElement("div");
      g.className = "xm-modal-garland";
      g.setAttribute("aria-hidden", "true");
      g.innerHTML = MODAL_GARLAND_SVG;
      modal.insertBefore(g, modal.firstChild);
    });
  }

  function decorateFilterChips() {
    var row = document.getElementById("filterRow");
    if (!row) return;
    row.querySelectorAll(".fchip[data-ftag]").forEach(function (chip) {
      var txt = (chip.getAttribute("data-ftag") || chip.textContent || "").toLowerCase();
      if (/villancic|navidad|christmas|xmas/.test(txt)) {
        chip.classList.add("xm-xmas-chip");
        if (!chip.querySelector(".xm-chip-ic")) {
          var ic = document.createElement("span");
          ic.className = "xm-chip-ic";
          ic.setAttribute("aria-hidden", "true");
          ic.innerHTML = BELL_ICON_SVG;
          chip.insertBefore(ic, chip.firstChild);
        }
      }
    });
  }

  function decoratePanelAndBg() {
    var panel = document.querySelector(".panel.glass");
    if (panel && !panel.querySelector(".xm-panel-frost")) {
      panelFrostEl = document.createElement("div");
      panelFrostEl.className = "xm-panel-frost";
      panelFrostEl.setAttribute("aria-hidden", "true");
      panelFrostEl.innerHTML = buildPanelGarland(window.innerWidth <= 720 ? 10 : 16);
      panel.insertBefore(panelFrostEl, panel.firstChild);
    }
    if (panel && !panel.querySelector(".xm-ornament")) {
      ornamentEl = document.createElement("div");
      ornamentEl.className = "xm-ornament";
      ornamentEl.setAttribute("aria-hidden", "true");
      ornamentEl.innerHTML = ORNAMENT_SVG;
      panel.insertBefore(ornamentEl, panel.firstChild);
    }
    var inp = document.getElementById("searchInput");
    if (inp && inp.parentElement && !document.getElementById("xmasSearchSnow")) {
      searchSnowEl = document.createElement("div");
      searchSnowEl.id = "xmasSearchSnow";
      searchSnowEl.className = "xm-search-snow";
      searchSnowEl.setAttribute("aria-hidden", "true");
      searchSnowEl.innerHTML = SEARCH_SNOW_HTML;
      inp.parentElement.appendChild(searchSnowEl);

      inp.addEventListener("focus", function () {
        if (searchSnowEl) searchSnowEl.classList.add("perk");
      });
      inp.addEventListener("blur", function () {
        if (searchSnowEl) searchSnowEl.classList.remove("perk");
      });

      placeSearchSnow();
      placeOrnament();
      if (window.ResizeObserver) {
        new ResizeObserver(function () { placeSearchSnow(); placeOrnament(); }).observe(inp.parentElement);
        var hdr = document.querySelector(".home-header");
        if (hdr) new ResizeObserver(function () { placeSearchSnow(); placeOrnament(); }).observe(hdr);
      }
      window.addEventListener("resize", function () { placeSearchSnow(); placeOrnament(); }, { passive: true });
    }
    if (!document.getElementById("xmasBokeh")) {
      document.body.insertBefore(buildBokehEl("xm-bokeh", "xmasBokeh"), document.body.firstChild);
    }
    decorateSeasonPill();
    decorateModals();
    decorateFilterChips();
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
          '<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#181b3e"/><stop offset="1" stop-color="#0b0f26"/></linearGradient>' +
          '<linearGradient id="cg" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset=".48" stop-color="#fde68a"/><stop offset="1" stop-color="#4fd1a5"/></linearGradient>' +
          '<linearGradient id="hr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ee455c"/><stop offset="1" stop-color="#8b142c"/></linearGradient>' +
        '</defs>' +
        '<circle cx="32" cy="32" r="30" fill="url(#bg)" stroke="#fde68a" stroke-width="2.2"/>' +
        '<g transform="translate(15 49) scale(0.056 -0.056)"><path fill="url(#cg)" d="' + CLEF_D + '"/></g>' +
        '<path d="M27 16 C31 7, 42 7, 46 14 C42 13, 36 14, 34 18 Z" fill="url(#hr)"/>' +
        '<rect x="25" y="15" width="14" height="4" rx="2" fill="#fffdf9" transform="rotate(8 32 17)"/>' +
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
    sp.innerHTML = GREET_CHARM_SVG;
    g.appendChild(sp);
    g.dataset.xmasApplied = g.textContent;
  }

  /* ---------- 6. Nevada mágica + guirnalda musical + globo de nieve + muñeco ---------- */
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
    var waveTm = 0, happyTm = 0, scale = 1, slowFrames = 0, frames = 0, sprites = null, spriteKey = "";
    var sparks = [], notes = [], goldT = 0, goldTrail = [], goldTrailT = 0;
    var melodyIdx = 0, melodyTm = 0, actx = null;
    var drift = { x0: 0, w: 0, top: 0, h: [] }, driftTick = 0, panelEl = null, gridEl = null;
    var gridBox = null, driftGrad = null, driftGradKey = "";
    var lastBulbHit = {}, lastOrnHit = 0;
    var BIN = 6, DRIFT_MAX = 12;

    /* Noche de paz (nota por nota) */
    var MELODY = [392, 440, 392, 329.6, 392, 440, 392, 329.6, 587.3, 587.3, 493.9, 523.3, 523.3, 392,
                  440, 440, 523.3, 493.9, 440, 392, 440, 392, 329.6];

    function bell(freq, vol) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!actx) actx = new AC();
        if (actx.state === "suspended") actx.resume();
        var now = actx.currentTime, out = actx.createGain();
        out.gain.setValueAtTime(0.0001, now);
        out.gain.exponentialRampToValueAtTime(vol || 0.2, now + 0.008);
        out.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
        out.connect(actx.destination);
        [[1, 1], [2.76, 0.34], [5.4, 0.11]].forEach(function (p) {
          var o = actx.createOscillator(), g = actx.createGain();
          o.type = "sine"; o.frequency.value = freq * p[0]; g.gain.value = p[1];
          o.connect(g); g.connect(out); o.start(now); o.stop(now + 1.75);
        });
      } catch (e) {}
    }

    function playNext(x, y, quiet) {
      var f = MELODY[melodyIdx];
      bell(f, quiet ? 0.13 : 0.2);
      notes.push({ x: x, y: y, vx: (Math.random() - 0.5) * 28, life: 1, ch: Math.random() < 0.5 ? "♪" : "♫" });
      var cnt = quiet ? 7 : 12;
      for (var i = 0; i < cnt; i++) {
        var a = Math.random() * 6.283, v = 35 + Math.random() * 82;
        sparks.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 18, life: 1, r: 1 + Math.random() * 1.7 });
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

    /* Efecto "Globo de nieve": agita la nieve, chispas doradas y acorde arpegiado de campanitas */
    function triggerSnowglobe(cx, cy) {
      var ox = cx || W * 0.5, oy = cy || H * 0.35;
      /* Acorde navideño arpegiado (C5 - E5 - G5 - B5 - C6) */
      [523.3, 659.3, 784.0, 987.8, 1046.5].forEach(function (freq, idx) {
        setTimeout(function () { bell(freq, 0.14); }, idx * 75);
      });
      /* Agitar todos los copos con remolino alegre */
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        var dx = f.x - ox, dy = f.y - oy;
        var ang = Math.atan2(dy, dx) + 1.1;
        var spd = 95 + Math.random() * 140;
        f.ox += Math.cos(ang) * spd;
        f.oy += Math.sin(ang) * spd - 95;
      }
      /* Chispas doradas y notas musicales */
      for (var j = 0; j < 44; j++) {
        var a = Math.random() * 6.283, v = 60 + Math.random() * 210;
        sparks.push({ x: ox + (Math.random() - 0.5) * 40, y: oy + (Math.random() - 0.5) * 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, life: 1.35, r: 1.2 + Math.random() * 2.2 });
      }
      for (var n = 0; n < 4; n++) {
        notes.push({ x: ox + (n - 1.5) * 26, y: oy - 6, vx: (n - 1.5) * 18, life: 1.15, ch: n % 2 ? "♫" : "♪" });
      }
    }
    snowApi = { snowglobe: triggerSnowglobe };

    /* Hit-test de bombillas de la guirnalda (sin perder pointer-events: none en .xm-panel-frost) */
    function hitTestGarland(cx, cy, vx, isClick) {
      if (!panelFrostEl || !running) return false;
      var fr = panelFrostEl.getBoundingClientRect();
      if (cy < fr.top - 8 || cy > fr.bottom + 14 || cx < fr.left || cx > fr.right) return false;
      var bulbs = panelFrostEl.querySelectorAll(".xm-bulb-item");
      var now = performance.now();
      for (var i = 0; i < bulbs.length; i++) {
        var el = bulbs[i];
        var r = el.getBoundingClientRect();
        var bx = r.left + r.width / 2, by = r.top + r.height / 2;
        var rad = isClick ? 20 : 14;
        var dx = cx - bx, dy = cy - by;
        if (dx * dx + dy * dy <= rad * rad) {
          var prev = lastBulbHit[i] || 0;
          if (!isClick && now - prev < 420) return true;
          lastBulbHit[i] = now;

          var cls = (vx < 0) ? "swing-l" : "swing-r";
          el.classList.remove("swing-l", "swing-r", "lit");
          void el.offsetWidth;
          el.classList.add(cls, "lit");
          (function (target) {
            setTimeout(function () { target.classList.remove("lit"); }, 520);
          })(el);

          /* Onda de luz suave hacia las bombillas vecinas */
          [1, 2].forEach(function (step) {
            setTimeout(function () {
              [i - step, i + step].forEach(function (ni) {
                var nb = bulbs[ni];
                if (!nb) return;
                nb.classList.add("lit");
                setTimeout(function () { nb.classList.remove("lit"); }, 340);
              });
            }, step * 75);
          });

          playNext(bx, by + 6, !isClick);
          return true;
        }
      }
      return false;
    }

    function hitTestOrnament(cx, cy, vx, isClick) {
      if (!ornamentEl || ornamentEl.style.display === "none" || !running) return false;
      var r = ornamentEl.getBoundingClientRect();
      if (!r.width) return false;
      var pad = isClick ? 12 : 6;
      if (cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad) {
        var now = performance.now();
        if (!isClick && now - lastOrnHit < 650) return true;
        lastOrnHit = now;
        var cls = (vx < 0) ? "swing-l" : "swing-r";
        ornamentEl.classList.remove("swing-l", "swing-r");
        void ornamentEl.offsetWidth;
        ornamentEl.classList.add(cls);
        playNext(r.left + r.width / 2, r.top + r.height * 0.7, !isClick);
        return true;
      }
      return false;
    }

    /* Sprites pre-renderizados: copos suaves, orbes bokeh, estrellitas 4 puntas, cristales y estrella dorada */
    function makeSprites(light) {
      var c = light ? "118,144,186" : "255,252,246";
      var cw = light ? "204,142,36" : "255,214,122";
      var ci = light ? "102,152,208" : "210,236,255";
      var out = { soft: [], bokehWarm: null, bokehIce: null, star: null, crystal: [], goldHalo: null, goldStar: null };
      function cv(n) { var e = document.createElement("canvas"); e.width = e.height = n; return e; }

      [16, 28].forEach(function (n) {
        var e = cv(n), g = e.getContext("2d"), h = n / 2;
        var gr = g.createRadialGradient(h, h, 0, h, h, h);
        gr.addColorStop(0, light ? "rgba(255,255,255,.98)" : "rgba(" + c + ",.98)");
        gr.addColorStop(0.38, "rgba(" + c + "," + (light ? ".62" : ".68") + ")");
        gr.addColorStop(0.75, "rgba(" + c + ",.18)");
        gr.addColorStop(1, "rgba(" + c + ",0)");
        g.fillStyle = gr; g.fillRect(0, 0, n, n);
        out.soft.push(e);
      });

      /* Orbes bokeh cálido y helado para laterales */
      function mkOrb(rgb) {
        var n = 36, e = cv(n), g = e.getContext("2d"), h = n / 2;
        var gr = g.createRadialGradient(h, h, 0, h, h, h);
        gr.addColorStop(0, "rgba(255,252,240,.86)");
        gr.addColorStop(0.4, "rgba(" + rgb + ",.46)");
        gr.addColorStop(1, "rgba(" + rgb + ",0)");
        g.fillStyle = gr; g.fillRect(0, 0, n, n);
        return e;
      }
      out.bokehWarm = mkOrb(cw);
      out.bokehIce = mkOrb(ci);

      /* Estrellita twinkling de 4 puntas */
      (function () {
        var n = 28, e = cv(n), g = e.getContext("2d"), h = n / 2;
        var gr = g.createRadialGradient(h, h, 0, h, h, h);
        gr.addColorStop(0, "rgba(" + cw + ",.42)");
        gr.addColorStop(1, "rgba(" + cw + ",0)");
        g.fillStyle = gr; g.fillRect(0, 0, n, n);
        g.translate(h, h);
        g.fillStyle = light ? "#c98a12" : "#fff7dc";
        g.beginPath();
        g.moveTo(0, -h * 0.72); g.quadraticCurveTo(0, 0, h * 0.72, 0);
        g.quadraticCurveTo(0, 0, 0, h * 0.72); g.quadraticCurveTo(0, 0, -h * 0.72, 0);
        g.quadraticCurveTo(0, 0, 0, -h * 0.72);
        g.fill();
        out.star = e;
      })();

      /* Doble halo cálido + estrella/copo dorado musical inconfundible */
      (function () {
        var n = 72, e = cv(n), g = e.getContext("2d"), h = n / 2;
        var gr = g.createRadialGradient(h, h, 0, h, h, h);
        gr.addColorStop(0, "rgba(255,253,242,.95)");
        gr.addColorStop(0.22, "rgba(255,214,116,.68)");
        gr.addColorStop(0.5, "rgba(240,176,66,.26)");
        gr.addColorStop(0.8, "rgba(240,176,66,.06)");
        gr.addColorStop(1, "rgba(240,176,66,0)");
        g.fillStyle = gr; g.fillRect(0, 0, n, n);
        out.goldHalo = e;
      })();

      (function () {
        var n = 48, e = cv(n), g = e.getContext("2d"), h = n / 2;
        g.translate(h, h);
        g.fillStyle = light ? "#d48c14" : "#fde68a";
        g.strokeStyle = "#fffdf6";
        g.lineWidth = 1.1;
        g.beginPath();
        for (var k = 0; k < 8; k++) {
          var rad = (k % 2 === 0) ? h * 0.76 : h * 0.24;
          var ang = (k * Math.PI) / 4 - Math.PI / 2;
          var x = Math.cos(ang) * rad, y = Math.sin(ang) * rad;
          if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.closePath();
        g.fill(); g.stroke();
        g.fillStyle = "#ffffff";
        g.beginPath(); g.arc(0, 0, 2.4, 0, Math.PI * 2); g.fill();
        out.goldStar = e;
      })();

      /* Cristales hexagonales delicados */
      for (var v = 0; v < 3; v++) {
        var n = 44, e = cv(n), g = e.getContext("2d"), h = n / 2;
        var halo = g.createRadialGradient(h, h, 0, h, h, h);
        halo.addColorStop(0, "rgba(" + c + ",.26)");
        halo.addColorStop(1, "rgba(" + c + ",0)");
        g.fillStyle = halo; g.fillRect(0, 0, n, n);
        g.translate(h, h);
        g.strokeStyle = "rgba(" + c + ",.94)";
        g.lineCap = "round";
        for (var a = 0; a < 6; a++) {
          g.save(); g.rotate(a * Math.PI / 3);
          g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h * 0.72); g.stroke();
          var br = [0.4, 0.54, 0.34][v], bl = [0.24, 0.18, 0.28][v];
          g.lineWidth = 0.9;
          g.beginPath();
          g.moveTo(0, -h * br); g.lineTo(-h * bl * 0.78, -h * (br + bl * 0.68));
          g.moveTo(0, -h * br); g.lineTo(h * bl * 0.78, -h * (br + bl * 0.68));
          g.stroke();
          g.restore();
        }
        g.fillStyle = "#fffdf7";
        g.beginPath(); g.arc(0, 0, 1.5, 0, Math.PI * 2); g.fill();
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
      var L = [
        { r: [1.3, 2.3], vy: [14, 24], a: [0.30, 0.52] },
        { r: [2.2, 3.6], vy: [26, 42], a: [0.46, 0.72] },
        { r: [4.5, 7.6], vy: [44, 66], a: [0.44, 0.68] }
      ][layer];
      function rr(p) { return p[0] + Math.random() * (p[1] - p[0]); }
      var kind = "soft";
      if (layer === 2) kind = "crystal";
      else if (Math.random() < 0.14) kind = "star";
      else if (Math.random() < 0.18) kind = Math.random() < 0.65 ? "bokehWarm" : "bokehIce";

      return {
        l: layer,
        k: kind,
        x: Math.random() * (W + 80) - 40,
        y: anywhere ? Math.random() * H : -20 - Math.random() * 60,
        r: rr(L.r), vy: rr(L.vy), a: rr(L.a),
        ox: 0, oy: 0,
        amp: 10 + Math.random() * 20,
        ph: Math.random() * 6.283,
        fq: 0.4 + Math.random() * 0.88,
        rot: Math.random() * 6.283,
        rv: (Math.random() - 0.5) * (layer === 2 ? 1.2 : 0),
        tw: Math.random() * 6.283,
        v: (Math.random() * 3) | 0
      };
    }

    function populate() {
      var base = W <= 900 ? 54 : 94;
      var total = Math.round(base * scale);
      flakes = [];
      for (var i = 0; i < total; i++) {
        var q = i / total;
        flakes.push(spawn(q < 0.48 ? 0 : (q < 0.86 ? 1 : 2), true));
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

      hitTestGarland(nx, ny, ptr.vx, false);
      hitTestOrnament(nx, ny, ptr.vx, false);

      var now = performance.now();
      var speed = Math.abs(ptr.vx) + Math.abs(ptr.vy);
      if (searchSnowEl && searchSnowEl.style.display !== "none" && !searchSnowEl.classList.contains("compact")) {
        var sr = searchSnowEl.getBoundingClientRect();
        var overSm = (nx >= sr.right - 66 && nx <= sr.right + 10 && ny >= sr.top - 48 && ny <= sr.bottom + 10);
        if (overSm) {
          searchSnowEl.classList.add("perk");
        } else if (document.activeElement && document.activeElement.id !== "searchInput") {
          searchSnowEl.classList.remove("perk");
        }
      }

      if (speed > 4 && now - ptr.lastSpawn > 36 && puffs.length < 36) {
        var nearTop = ny < 56;
        var nearSearch = false;
        if (searchSnowEl && searchSnowEl.style.display !== "none") {
          var sr2 = searchSnowEl.getBoundingClientRect();
          if (nx >= sr2.left - 10 && nx <= sr2.right + 10 && ny >= sr2.top - 44 && ny <= sr2.bottom + 10) nearSearch = true;
        }
        if (nearTop || nearSearch) {
          ptr.lastSpawn = now;
          for (var k = 0; k < 3; k++) {
            puffs.push({
              x: nx + (Math.random() - 0.5) * 14,
              y: ny + (Math.random() - 0.5) * 6,
              vx: ptr.vx * 1.4 + (Math.random() - 0.5) * 34,
              vy: -16 - Math.random() * 26 + ptr.vy * 0.4,
              r: 1.5 + Math.random() * 2.1,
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
      var cx = e.clientX, cy = e.clientY;
      if (hitTestGarland(cx, cy, ptr.vx || 1, true)) return;
      if (hitTestOrnament(cx, cy, ptr.vx || 1, true)) return;

      /* Atrapar la estrella/copo dorado o cristales cercanos */
      var best = -1, bd = 1e9;
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        if (f.l !== 2) continue;
        var dx = f.x - cx, dy = f.y - cy, d2 = dx * dx + dy * dy;
        var extra = f.gold ? 22 : 12;
        var R = f.r * 2.1 + (e.pointerType === "mouse" ? extra : extra + 12);
        if (d2 < R * R && d2 < bd) { bd = d2; best = i; }
      }
      if (best >= 0) {
        var cf = flakes[best];
        playNext(cf.x, cf.y, false);
        if (cf.gold) goldTrail.length = 0;
        flakes[best] = spawn(2, false);
        return;
      }

      /* Clic/toque al muñequito músico */
      if (searchSnowEl && searchSnowEl.style.display !== "none" && !searchSnowEl.classList.contains("compact")) {
        var sm = searchSnowEl.querySelector(".xm-snowman");
        var r = sm && sm.getBoundingClientRect();
        if (r && r.width && cx >= r.left - 8 && cx <= r.right + 8 && cy >= r.top - 8 && cy <= r.bottom + 8) {
          playNext(r.left + r.width / 2, r.top, false);
          searchSnowEl.classList.add("happy");
          clearTimeout(happyTm);
          happyTm = setTimeout(function () { if (searchSnowEl) searchSnowEl.classList.remove("happy"); }, 680);
          return;
        }
      }

      if (e.pointerType !== "mouse") {
        ptr.x = cx; ptr.y = cy; ptr.active = true;
        setTimeout(function () { ptr.active = false; ptr.x = -999; }, 450);
      }
    }, { passive: true });

    /* Doble clic en zona vacía del fondo o panel -> Efecto "Globo de nieve" */
    window.addEventListener("dblclick", function (e) {
      if (!running) return;
      var t = e.target;
      if (t && t.closest && t.closest("button, a, input, select, textarea, .card, .fchip, .modal, .mobile-dock, .scrollbar-dock")) return;
      triggerSnowglobe(e.clientX, e.clientY);
    }, { passive: true });

    /* Al escribir en el buscador: saltito alegre del muñequito + nubecita de nieve */
    document.addEventListener("input", function (e) {
      if (!running || !e.target || e.target.id !== "searchInput" || !searchSnowEl) return;
      searchSnowEl.classList.add("wave");
      clearTimeout(waveTm);
      waveTm = setTimeout(function () { if (searchSnowEl) searchSnowEl.classList.remove("wave"); }, 280);
      if (!searchSnowEl.classList.contains("compact") && puffs.length < 38) {
        var sm = searchSnowEl.querySelector(".xm-snowman");
        var r = sm && sm.getBoundingClientRect();
        if (r && r.width) {
          for (var k = 0; k < 4; k++) {
            puffs.push({
              x: r.left + r.width * 0.5 + (Math.random() - 0.5) * 16,
              y: r.bottom - 4,
              vx: (Math.random() - 0.5) * 44,
              vy: -22 - Math.random() * 24,
              r: 1.6 + Math.random() * 1.8,
              life: 0.9
            });
          }
        }
      }
    }, true);

    function tick(ts) {
      if (!running) return;
      if (!shouldRun()) { stop(); return; }
      var dt = lastT ? Math.min(0.05, (ts - lastT) / 1000) : 0.016;
      lastT = ts;

      if (scale === 1 && ++frames > 40) {
        if (dt > 0.034) slowFrames++;
        if (frames > 160) { if (slowFrames > 60) { scale = 0.5; populate(); } frames = -1e9; }
      }

      var isLight = document.documentElement.getAttribute("data-theme") === "light";
      var key = isLight ? "l" : "d";
      if (key !== spriteKey) { sprites = makeSprites(isLight); spriteKey = key; driftGradKey = ""; }

      /* Cachear geometría de .panel.glass (para drift) y #songGrid (para atenuación de lectura) cada 8 frames */
      if ((driftTick++ & 7) === 0) {
        panelEl = panelEl && document.contains(panelEl) ? panelEl : document.querySelector(".panel.glass");
        gridEl = gridEl && document.contains(gridEl) ? gridEl : document.getElementById("songGrid");
        var pr = panelEl ? panelEl.getBoundingClientRect() : null;
        if (pr && pr.width > 120 && pr.top > 6 && pr.top < H - 80) {
          var nb = Math.ceil((pr.width - 44) / BIN);
          if (drift.h.length !== nb) { drift.h = []; for (var z = 0; z < nb; z++) drift.h.push(0); }
          drift.x0 = pr.left + 22; drift.w = nb * BIN; drift.top = pr.top + 3;
        } else { drift.w = 0; }
        var gr = gridEl ? gridEl.getBoundingClientRect() : null;
        gridBox = (gr && gr.width > 80 && gr.height > 40) ? { l: gr.left, r: gr.right, t: gr.top, b: gr.bottom } : null;
      }

      ctx.clearRect(0, 0, W, H);
      var t = ts * 0.001;
      goldT -= dt;
      if (goldT <= 0) {
        goldT = 4.6;
        var cand = [];
        for (var q = 0; q < flakes.length; q++) if (flakes[q].l === 2 && flakes[q].y > 50 && flakes[q].y < H - 70) cand.push(flakes[q]);
        for (var q2 = 0; q2 < flakes.length; q2++) flakes[q2].gold = false;
        goldTrail.length = 0;
        if (cand.length) cand[(Math.random() * cand.length) | 0].gold = true;
      }

      var g1 = Math.sin(t * 0.23), g2 = Math.sin(t * 0.61 + 1.7);
      var gust = g1 * g1 * g1 * 30 + g2 * 9;
      var wind = 5.5 + gust;

      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        var depth = f.l === 0 ? 0.45 : (f.l === 1 ? 0.85 : 1.45);
        if (ptr.active) {
          var dx = f.x - ptr.x, dy = f.y - ptr.y;
          var d2 = dx * dx + dy * dy, R = f.l === 2 ? 128 : 98;
          if (d2 < R * R && d2 > 1) {
            var d = Math.sqrt(d2), k = 1 - d / R;
            f.ox += ((dx / d) * 185 * k - (dy / d) * 68 * k + ptr.vx * 0.55) * dt * depth;
            f.oy += ((dy / d) * 185 * k + (dx / d) * 68 * k + ptr.vy * 0.35) * dt * depth;
          }
        }
        f.ox *= 0.93; f.oy *= 0.93;
        f.y += (f.vy + f.oy) * dt;
        f.x += (wind * depth + f.ox + Math.sin(t * f.fq + f.ph) * f.amp * depth * 0.58) * dt;
        f.rot += f.rv * dt;

        if (f.l < 2 && drift.w && f.x > drift.x0 && f.x < drift.x0 + drift.w) {
          var bi = ((f.x - drift.x0) / BIN) | 0, hh = drift.h[bi] || 0;
          if (f.y >= drift.top - hh && f.y < drift.top - hh + 6 + f.vy * dt && Math.random() < 0.88) {
            var amt = f.l === 1 ? 1.35 : 0.72;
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

        var tw = f.k === "star" ? (0.45 + 0.55 * Math.sin(t * 4.2 + f.tw)) : (0.86 + 0.14 * Math.sin(t * 2.1 + f.tw));
        var alpha = f.a * tw;
        /* Atenuar suavemente solo sobre el área de lectura de tarjetas (#songGrid) */
        if (!f.gold && gridBox && f.x > gridBox.l && f.x < gridBox.r && f.y > gridBox.t && f.y < gridBox.b) {
          alpha *= (f.l === 2 ? 0.52 : 0.65);
        }

        if (f.l === 2) {
          var s = f.r * 2.35;
          if (f.gold) {
            goldTrailT += dt;
            if (goldTrailT >= 0.04) {
              goldTrailT = 0;
              goldTrail.unshift({ x: f.x, y: f.y });
              if (goldTrail.length > 6) goldTrail.pop();
            }
            for (var ti = goldTrail.length - 1; ti >= 0; ti--) {
              var tp = goldTrail[ti], frac = 1 - (ti + 1) / (goldTrail.length + 1);
              ctx.globalAlpha = frac * (isLight ? 0.48 : 0.58);
              ctx.fillStyle = isLight ? "#c98a12" : "#fde68a";
              ctx.beginPath();
              ctx.arc(tp.x, tp.y, 1.0 + frac * 1.6, 0, 6.283);
              ctx.fill();
            }
            var pulse = 0.5 + 0.5 * Math.sin(t * 4.6);
            var hs = s * (2.8 + pulse * 0.85);
            ctx.globalAlpha = (isLight ? 0.62 : 0.82) + pulse * 0.18;
            ctx.drawImage(sprites.goldHalo, f.x - hs / 2, f.y - hs / 2, hs, hs);

            var gs = s * 1.35;
            ctx.globalAlpha = 0.96;
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.rot * 0.7);
            ctx.drawImage(sprites.goldStar, -gs / 2, -gs / 2, gs, gs);
            ctx.restore();
          } else {
            ctx.globalAlpha = Math.min(1, alpha);
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.rot);
            ctx.drawImage(sprites.crystal[f.v], -s / 2, -s / 2, s, s);
            ctx.restore();
          }
        } else if (f.k === "star") {
          var stSz = f.r * 3.8;
          ctx.globalAlpha = Math.min(1, alpha);
          ctx.drawImage(sprites.star, f.x - stSz / 2, f.y - stSz / 2, stSz, stSz);
        } else if (f.k === "bokehWarm" || f.k === "bokehIce") {
          var bkSz = f.r * 4.2;
          ctx.globalAlpha = Math.min(1, alpha * 0.72);
          ctx.drawImage(f.k === "bokehWarm" ? sprites.bokehWarm : sprites.bokehIce, f.x - bkSz / 2, f.y - bkSz / 2, bkSz, bkSz);
        } else {
          var sz = f.r * 2.6;
          ctx.globalAlpha = Math.min(1, alpha);
          ctx.drawImage(sprites.soft[f.r > 2.3 ? 1 : 0], f.x - sz / 2, f.y - sz / 2, sz, sz);
        }
      }

      /* Nieve mullida acumulada en el borde superior del panel (se limpia con polvo + chispas) */
      if (drift.w) {
        if (ptr.active && Math.abs(ptr.y - drift.top) < 34 && Math.abs(ptr.vx) + Math.abs(ptr.vy) > 3) {
          var c0 = ((ptr.x - drift.x0) / BIN) | 0, wiped = 0;
          for (var m = c0 - 6; m <= c0 + 6; m++) {
            if (m >= 0 && m < drift.h.length && drift.h[m] > 0.35) { wiped += drift.h[m]; drift.h[m] *= 0.72; }
          }
          if (wiped > 2.2 && puffs.length < 38) {
            puffs.push({ x: ptr.x + (Math.random() - 0.5) * 18, y: drift.top - 5, vx: ptr.vx * 1.9 + (Math.random() - 0.5) * 44, vy: -26 - Math.random() * 26, r: 1.7 + Math.random() * 1.9, life: 1 });
            if (Math.random() < 0.45) {
              sparks.push({ x: ptr.x, y: drift.top - 4, vx: (Math.random() - 0.5) * 40, vy: -24 - Math.random() * 24, life: 0.85, r: 1.2 });
            }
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
              driftGrad.addColorStop(0, "rgba(255,255,255,.97)");
              driftGrad.addColorStop(0.62, "rgba(232,240,252,.86)");
              driftGrad.addColorStop(1, "rgba(180,198,228,.4)");
            } else {
              driftGrad.addColorStop(0, "rgba(255,252,246,.95)");
              driftGrad.addColorStop(0.6, "rgba(240,236,228,.72)");
              driftGrad.addColorStop(1, "rgba(214,224,244,.22)");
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

          ctx.beginPath();
          for (var hs2 = 0; hs2 < drift.h.length; hs2++) {
            var s0 = drift.h[hs2 - 1 < 0 ? 0 : hs2 - 1], s1 = drift.h[hs2], s2 = drift.h[hs2 + 1 >= drift.h.length ? hs2 : hs2 + 1];
            var sx = drift.x0 + hs2 * BIN + BIN / 2;
            var sy = drift.top - (s0 + s1 * 2 + s2) / 4;
            if (hs2 === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
          }
          ctx.strokeStyle = isLight ? "rgba(148,174,212,.52)" : "rgba(255,248,232,.86)";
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
        ctx.fillStyle = sp.r > 1.8 ? "#fff6d8" : "#fde68a";
        ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, 6.283); ctx.fill();
      }
      if (notes.length) {
        ctx.font = "700 24px serif"; ctx.textAlign = "center";
        for (var ni = notes.length - 1; ni >= 0; ni--) {
          var nt = notes[ni];
          nt.y -= 44 * dt; nt.x += Math.sin(t * 4 + ni) * 14 * dt + nt.vx * dt; nt.life -= dt * 0.7;
          if (nt.life <= 0) { notes.splice(ni, 1); continue; }
          ctx.globalAlpha = Math.min(1, nt.life * 1.6);
          ctx.shadowColor = isLight ? "rgba(196,134,28,.45)" : "#fde68a";
          ctx.shadowBlur = 8;
          ctx.fillStyle = isLight ? "#b87a14" : "#fde68a";
          ctx.fillText(nt.ch, nt.x, nt.y);
          ctx.shadowBlur = 0;
        }
      }
      ctx.globalAlpha = 1;

      /* Polvo de nieve levantado al jugar */
      for (var j = puffs.length - 1; j >= 0; j--) {
        var pf = puffs[j];
        pf.vy += 68 * dt;
        pf.vx *= 0.95;
        pf.x += pf.vx * dt;
        pf.y += pf.vy * dt;
        pf.life -= dt * 1.35;
        if (pf.life <= 0) { puffs.splice(j, 1); continue; }
        var ps = pf.r * (1.15 + pf.life) * 2.4;
        ctx.globalAlpha = pf.life * 0.82;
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
                '<stop offset="0" stop-color="#fffdf6"/><stop offset=".44" stop-color="#fde68a"/>' +
                '<stop offset=".78" stop-color="#54cea2"/><stop offset="1" stop-color="#e04860"/>' +
              '</linearGradient>' +
              '<linearGradient id="xmOvHatRed" x1="0" y1="0" x2="1" y2="1">' +
                '<stop offset="0" stop-color="#ee455c"/><stop offset="1" stop-color="#8b142c"/>' +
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

      var filterRow = document.getElementById("filterRow");
      if (filterRow) new MutationObserver(decorateFilterChips).observe(filterRow, { childList: true, subtree: true });
      var homeSub = document.getElementById("homeSub");
      if (homeSub) new MutationObserver(function () { placeSearchSnow(); placeOrnament(); }).observe(homeSub, { childList: true, subtree: true, characterData: true });
      setTimeout(function () { placeSearchSnow(); placeOrnament(); }, 350);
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
