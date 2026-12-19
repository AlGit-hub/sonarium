/* Sonarium · Liquid Glass & iOS 27 Motion Engine (JS)
   Interacciones elásticas, gota líquida en controles segmentados, morphing de navegación e iconos SF Symbols.
   100% compositor GPU (transform / opacity), cero reflows síncronos en clics. */
(function () {
  "use strict";
  var GROUPS = ".tabs, .tools-tabs, .lib-tabs, .a11y-seg";
  var ITEMS = ".tab, .tt, .lt, button";

  function motionOK() {
    var m = document.documentElement.getAttribute("data-motion");
    if (m === "reduced") return false;
    if (m !== "full" && window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    return !document.body.classList.contains("lite");
  }

  function springVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    try { if (v && CSS.supports("transition-timing-function", v)) return v; } catch (e) {}
    return fallback || "cubic-bezier(.24,1.12,.36,1)";
  }

  function active(g) { return g.querySelector(".on"); }

  function place(g, instant) {
    var thumb = g.querySelector(":scope > .lg-thumb");
    var el = active(g);
    if (!thumb) return;
    var w = el ? el.offsetWidth : 0;
    if (!el || !w) { thumb.style.opacity = "0"; return; }
    var x = el.offsetLeft;
    var prevX = thumb.__x;

    if (instant) {
      if (thumb.__raf) cancelAnimationFrame(thumb.__raf);
      if (thumb.__wa) { try { thumb.__wa.cancel(); } catch (e) {} thumb.__wa = null; }
      thumb.classList.add("no-anim");
    }
    thumb.style.opacity = "1";
    if (thumb.__w === undefined || Math.abs(thumb.__w - w) > 0.5) {
      thumb.__w = w;
      thumb.style.width = w + "px";
    }
    if (prevX !== x) {
      thumb.__x = x;
      thumb.style.transform = "translate3d(" + x + "px,0,0)";
      /* Estiramiento elástico de gota líquida estilo iOS 27 al deslizar entre pestañas */
      if (!instant && prevX !== undefined && Math.abs(x - prevX) > 2 && thumb.animate && motionOK()) {
        if (thumb.__wa) { try { thumb.__wa.cancel(); } catch (e) {} }
        var midX = prevX + (x - prevX) * 0.58;
        thumb.__wa = thumb.animate([
          { transform: "translate3d(" + prevX + "px,0,0) scale(1, 1)" },
          { transform: "translate3d(" + midX + "px,0,0) scale(1.065, 0.94)", offset: 0.36 },
          { transform: "translate3d(" + x + "px,0,0) scale(1, 1)" }
        ], { duration: 440, easing: springVar("--spring-bouncy", "cubic-bezier(.32,1.38,.48,1)") });
      }
    }
    if (instant) {
      thumb.__raf = requestAnimationFrame(function () {
        thumb.__raf = requestAnimationFrame(function () {
          thumb.__raf = 0;
          thumb.classList.remove("no-anim");
        });
      });
    }
  }

  function setup(g) {
    if (g.__lg && g.querySelector(":scope > .lg-thumb")) { place(g); return; }
    if (g.__lgMo) { try { g.__lgMo.disconnect(); } catch (e) {} }
    if (g.__lgRo) { try { g.__lgRo.disconnect(); } catch (e) {} }
    g.__lg = true;
    var thumb = document.createElement("span");
    thumb.className = "lg-thumb";
    thumb.setAttribute("aria-hidden", "true");
    g.insertBefore(thumb, g.firstChild);
    g.classList.add("lg-ready");
    place(g, true);
    var mo = new MutationObserver(function () { place(g); });
    mo.observe(g, { attributes: true, attributeFilter: ["class"], subtree: true, childList: true });
    g.__lgMo = mo;
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { place(g, true); });
      ro.observe(g);
      g.__lgRo = ro;
    }
  }

  function scan(root) {
    var base = root && root.querySelectorAll ? root : document;
    if (base.matches && base.matches(GROUPS) && base.querySelector(ITEMS)) setup(base);
    base.querySelectorAll(GROUPS).forEach(function (g) {
      if (g.querySelector(ITEMS)) setup(g);
    });
  }


  /* ---- Icono del saludo: sustituye al emoji por un icono vectorial editorial ---- */
  var P = {
    sun:'<circle class="d" cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2.5 12h2M19.5 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
    notes:'<circle class="d" cx="7" cy="18" r="2.6"/><circle class="d" cx="17" cy="16" r="2.6"/><path d="M9.6 18V5.5l10-2V16"/><path d="M9.6 9.5l10-2"/><circle cx="7" cy="18" r="2.6"/><circle cx="17" cy="16" r="2.6"/>',
    cloudsun:'<path class="d" d="M7.5 20h9.5a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8 12.6 3.5 3.5 0 0 0 7.5 20z"/><path d="M12 2.5v1.8M4.6 5.6l1.3 1.3M2.5 11.5h1.8M18.1 5.6l-1.3 1.3"/><path d="M8.5 10.6a4 4 0 0 1 7.2-1.2"/><path d="M7.5 20h9.5a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8 12.6 3.5 3.5 0 0 0 7.5 20z"/>',
    cup:'<path class="d" d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9z"/><path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9z"/><path d="M16 10.5h1.8a2.2 2.2 0 0 1 0 4.4H16"/><path d="M8.5 3.2c0 1.4 1 1.4 1 2.8M12.5 3.2c0 1.4 1 1.4 1 2.8"/>',
    guitar:'<path class="d" d="M11.6 10.6c-1.1-.8-2.6-.6-3.4.4-.5.6-.7 1.3-1.4 1.5-1.5.4-2.7 1.7-2.6 3.4.1 2 1.8 3.6 3.8 3.7 1.7.1 3-1.1 3.4-2.6.2-.7.9-.9 1.5-1.4 1-.8 1.2-2.3.4-3.4z"/><path d="M11.6 10.6c-1.1-.8-2.6-.6-3.4.4-.5.6-.7 1.3-1.4 1.5-1.5.4-2.7 1.7-2.6 3.4.1 2 1.8 3.6 3.8 3.7 1.7.1 3-1.1 3.4-2.6.2-.7.9-.9 1.5-1.4 1-.8 1.2-2.3.4-3.4z"/><path d="M12.5 11.5L18.2 5.8"/><path d="M17.2 4.3l2.5 2.5-1.4 1.4-2.5-2.5z"/><circle class="f" cx="10.4" cy="13.8" r="1.2"/>',
    hand:'<path class="d" d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8l-1.5-1.5a2 2 0 0 0-2.83 2.82l3.6 3.6C6.77 20.4 8.5 21.25 11.3 21.25h2a8 8 0 0 0 8-8V8a2 2 0 1 0-4 0v3z"/><path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
    moon:'<path class="d" d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.8 6.8 0 0 0 9.7 9.7z"/><path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.8 6.8 0 0 0 9.7 9.7z"/>',
    sparkle:'<path class="d" d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 3v3.5M17.25 4.75h3.5"/>'
  };
  var MAP = {"☀":"sun","🎶":"notes","🌤":"cloudsun","☕":"cup","🌻":"sun","🎸":"guitar","👋":"hand","🌙":"moon","✨":"sparkle"};

  function gradDefs() {
    if (document.getElementById("lgGradDefs")) return;
    var d = document.createElement("div");
    d.id = "lgGradDefs"; d.setAttribute("aria-hidden", "true");
    d.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    d.innerHTML = '<svg width="0" height="0"><defs><linearGradient id="lgGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2fd8c4"/><stop offset="1" stop-color="#a78bfa"/></linearGradient></defs></svg>';
    document.body.appendChild(d);
  }

  function fixGreeting() {
    var g = document.getElementById("greeting");
    if (!g || g.querySelector(".lg-gi")) return;
    var t = g.textContent || "";
    var m = /\s*([\u2600\u2615\u2728]|\uD83C[\uDFB6\uDFB8\uDF3B\uDF24\uDF19]|\uD83D\uDC4B)\uFE0F?\s*$/.exec(t);
    if (!m) return;
    var key = MAP[m[1]];
    if (!key) return;
    gradDefs();
    var span = document.createElement("span");
    span.className = "lg-gi"; span.setAttribute("aria-hidden", "true");
    span.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="url(#lgGrad)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + P[key] + "</svg>";
    g.textContent = t.slice(0, m.index);
    g.appendChild(span);
  }


  /* ---- Iconos de controles (24×24 precisión óptica + capa duotone .d en activos/hover) ---- */
  var I = {
    trash:'<path class="d" d="M6.5 7l1 12.2A1.8 1.8 0 0 0 9.3 21h5.4a1.8 1.8 0 0 0 1.8-1.8L17.5 7z"/><path d="M4 7h16"/><path d="M9.5 7V4.8A1.3 1.3 0 0 1 10.8 3.5h2.4a1.3 1.3 0 0 1 1.3 1.3V7"/><path d="M6.5 7l1 12.2A1.8 1.8 0 0 0 9.3 21h5.4a1.8 1.8 0 0 0 1.8-1.8L17.5 7"/><path d="M10 11.2v5.6M14 11.2v5.6"/>',
    down:'<path d="M12 4v11.5"/><path d="M7.5 11L12 15.5L16.5 11"/><path d="M5 19.5h14"/>',
    up:'<path d="M12 19.5V8"/><path d="M7.5 12.5L12 8l4.5 4.5"/><path d="M5 4.5h14"/>',
    doc:'<path class="d" d="M6.5 3.5h7.2l4.3 4.3v12.7H6.5z"/><path d="M6.5 5a1.5 1.5 0 0 1 1.5-1.5h5.7L18 7.8V19a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 19z"/><path d="M13.5 3.5V8H18"/><path d="M9.5 12.5h5M9.5 16h3.5"/>',
    clock:'<circle class="d" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    history:'<circle class="d" cx="12" cy="12" r="7.8"/><path d="M3.8 12a8.2 8.2 0 1 0 2.3-5.7"/><path d="M3.8 4.2v4.3h4.3"/><path d="M12 7.8v4.4l2.8 1.6"/>',
    text:'<path d="M3.5 18L8.2 6l4.7 12M5 14h6.4"/><path d="M15.2 18v-4.8a2.5 2.5 0 0 1 5 0V18M15.2 15.5h5"/>',
    mic:'<rect class="d" x="9" y="3" width="6" height="11" rx="3"/><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.2a6.5 6.5 0 0 0 13 0"/><path d="M12 17.7V21M8.8 21h6.4"/>',
    metro:'<path class="d" d="M6.8 20.5L9.8 4h4.4l3 16.5z"/><path d="M6.8 20.5L9.8 4h4.4l3 16.5z"/><path d="M5.5 20.5h13"/><path class="arm" d="M12 16.5l4.4-8.8"/><circle class="f" cx="15.2" cy="10.2" r="1.2"/>',
    globe:'<circle class="d" cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="8.8"/><path d="M3.4 12h17.2"/><path d="M12 3.2c2.7 2.8 2.7 14.8 0 17.6M12 3.2c-2.7 2.8-2.7 14.8 0 17.6"/>',
    folder:'<path class="d" d="M3.5 7A1.8 1.8 0 0 1 5.3 5.2h4l2 2.3h7.4A1.8 1.8 0 0 1 20.5 9.3v8.4a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8z"/><path d="M3.5 7A1.8 1.8 0 0 1 5.3 5.2h4l2 2.3h7.4A1.8 1.8 0 0 1 20.5 9.3v8.4a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8z"/>',
    timer:'<circle class="d" cx="12" cy="13.5" r="7.2"/><circle cx="12" cy="13.5" r="7.2"/><path d="M12 13.5V9.8"/><path d="M9.5 3.2h5M12 3.2v3M18.3 7.4l1.4-1.4"/>',
    left:'<path d="M18.5 12H5.5"/><path d="M11 6.5L5.5 12l5.5 5.5"/>',
    guitar:P.guitar,
    projector:'<rect class="d" x="3.5" y="7.5" width="17" height="9.5" rx="2.2"/><rect x="3.5" y="7.5" width="17" height="9.5" rx="2.2"/><circle cx="15" cy="12.2" r="2.2"/><path d="M6.8 12.2h3.2M7.2 17v2.2M16.8 17v2.2"/>',
    star:'<path class="d" d="M12 3.6l2.55 5.18 5.72.83-4.14 4.03.98 5.7L12 16.65l-5.11 2.69.98-5.7-4.14-4.03 5.72-.83z"/><path d="M12 3.6l2.55 5.18 5.72.83-4.14 4.03.98 5.7L12 16.65l-5.11 2.69.98-5.7-4.14-4.03 5.72-.83z"/>',
    starF:'<path class="f" d="M12 3.6l2.55 5.18 5.72.83-4.14 4.03.98 5.7L12 16.65l-5.11 2.69.98-5.7-4.14-4.03 5.72-.83z"/>',
    pencil:'<path class="d" d="M4.2 19.8l1.1-4.4L16.3 4.4a1.9 1.9 0 0 1 2.7 2.7L8 18.1z"/><path d="M4.2 19.8l1.1-4.4L16.3 4.4a1.9 1.9 0 0 1 2.7 2.7L8 18.1z"/><path d="M14.2 6.5l3.3 3.3"/>',
    undo:'<path d="M9 14L4.2 9.2L9 4.4"/><path d="M4.5 9.2h10a5.2 5.2 0 0 1 0 10.4H11"/>',
    home:'<path class="d" d="M5.8 10.2L12 4.6l6.2 5.6V19a1.2 1.2 0 0 1-1.2 1.2H7A1.2 1.2 0 0 1 5.8 19z"/><path d="M3.8 11.2L12 4l8.2 7.2"/><path d="M6 9.8V19a1.2 1.2 0 0 0 1.2 1.2h9.6A1.2 1.2 0 0 0 18 19V9.8"/><path d="M10 20.2v-5.2a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5.2"/>',
    x:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    sun:P.sun, moon:P.moon, sparkle:P.sparkle,
    contrast:'<circle class="d" cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="8.8"/><path class="f" d="M12 3.2a8.8 8.8 0 0 1 0 17.6z"/>',
    note:'<circle class="d" cx="7.4" cy="17.8" r="2.5"/><path d="M9.9 17.8V4.8l7.6 2.2v2.4l-7.6-2.2"/><circle cx="7.4" cy="17.8" r="2.5"/>',
    tap:'<path class="d" d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11h3v-1a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-.5a5 5 0 0 1-4-2l-2-2.8a1.5 1.5 0 0 1 2.3-1.8L9 13.5z"/><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11M12 10.5V9.5a1.5 1.5 0 0 1 3 0v1.5M15 11a1.5 1.5 0 0 1 3 0v3.5a6 6 0 0 1-6 6h-.5a5 5 0 0 1-4-2L5.5 14a1.5 1.5 0 0 1 2.3-1.8L9 13.5"/>',
    save:'<path class="d" d="M5 4.5h11l3 3v12H5z"/><path d="M5 5.8A1.3 1.3 0 0 1 6.3 4.5h9.5L19 7.7v10.5a1.3 1.3 0 0 1-1.3 1.3H6.3A1.3 1.3 0 0 1 5 18.2z"/><path d="M8.5 4.5v4.8h6.5V4.5"/><path d="M8 19.5v-5.8h8v5.8"/>',
    link:'<path d="M9.8 14.2a4.2 4.2 0 0 0 5.9 0l2.8-2.8a4.2 4.2 0 0 0-5.9-5.9l-1.2 1.2"/><path d="M14.2 9.8a4.2 4.2 0 0 0-5.9 0l-2.8 2.8a4.2 4.2 0 0 0 5.9 5.9l1.2-1.2"/>',
    notepen:'<path class="d" d="M5.5 4h9.5l3.5 3.5V20h-13z"/><path d="M5.5 5.5A1.5 1.5 0 0 1 7 4h8l3.5 3.5v11A1.5 1.5 0 0 1 17 20H7a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M9 15.8l.8-2.4 4.8-4.8 1.6 1.6-4.8 4.8z"/>',
    print:'<path class="d" d="M7 14h10v6H7z"/><path d="M7.2 9V4.5h9.6V9"/><path d="M7.2 16.5H5.4A1.4 1.4 0 0 1 4 15.1v-4.7A1.4 1.4 0 0 1 5.4 9h13.2a1.4 1.4 0 0 1 1.4 1.4v4.7a1.4 1.4 0 0 1-1.4 1.4h-1.8"/><path d="M7.2 13.5h9.6v6H7.2z"/>',
    play:'<path class="f" d="M7.8 5.6a.8.8 0 0 1 1.22-.68l10.2 6.4a.8.8 0 0 1 0 1.36l-10.2 6.4a.8.8 0 0 1-1.22-.68z"/>',
    pause:'<rect class="f" x="6.5" y="5" width="3.8" height="14" rx="1.2"/><rect class="f" x="13.7" y="5" width="3.8" height="14" rx="1.2"/>',
    stop:'<rect class="f" x="6.2" y="6.2" width="11.6" height="11.6" rx="2.4"/>',
    blackout:'<rect class="f" x="5" y="5" width="14" height="14" rx="3.5"/>',
    win:'<rect class="d" x="3.5" y="5" width="17" height="14" rx="2.2"/><rect x="3.5" y="5" width="17" height="14" rx="2.2"/><path d="M3.5 9.5h17"/>',
    sync:'<path d="M20 11a8 8 0 0 0-14.5-4.6"/><path d="M4.2 4.2v4.3h4.3"/><path d="M4 13a8 8 0 0 0 14.5 4.6"/><path d="M19.8 19.8v-4.3h-4.3"/>',
    bookopen:'<path class="d" d="M4 5.8A1.5 1.5 0 0 1 5.5 4.3H11v14.8H5.5A1.5 1.5 0 0 0 4 20.6zM20 5.8a1.5 1.5 0 0 0-1.5-1.5H13v14.8h5.5a1.5 1.5 0 0 1 1.5 1.5z"/><path d="M4 5.8A1.5 1.5 0 0 1 5.5 4.3H11v14.8H5.5A1.5 1.5 0 0 0 4 20.6z"/><path d="M20 5.8a1.5 1.5 0 0 0-1.5-1.5H13v14.8h5.5a1.5 1.5 0 0 1 1.5 1.5z"/>',
    help:'<circle class="d" cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="8.8"/><path d="M9.6 9.2a2.5 2.5 0 0 1 4.7 1.1c0 1.7-2.3 2.1-2.3 3.5"/><circle class="f" cx="12" cy="17.2" r=".8"/>',
    share:'<path d="M12 14.8V4.2"/><path d="M8.2 8L12 4.2L15.8 8"/><path d="M5.2 13v5a1.8 1.8 0 0 0 1.8 1.8h10a1.8 1.8 0 0 0 1.8-1.8v-5"/>',
    swap:'<path d="M4.5 8.2h14.5M15.2 4.5l3.8 3.7-3.8 3.8"/><path d="M19.5 15.8H5M8.8 12.1L5 15.8l3.8 3.7"/>',
    more:'<circle class="f" cx="6.2" cy="12" r="1.4"/><circle class="f" cx="12" cy="12" r="1.4"/><circle class="f" cx="17.8" cy="12" r="1.4"/>',
    plus:'<path d="M12 5.2v13.6M5.2 12h13.6"/>',
    chevDown:'<path d="M6.5 9.5L12 15l5.5-5.5"/>',
    key:'<circle class="d" cx="8.2" cy="14.5" r="4.2"/><circle cx="8.2" cy="14.5" r="4.2"/><path d="M11.3 11.4L19.5 4.5"/><path d="M16.2 7.3l2.3 2.3"/><path d="M18.3 5.5l2 2"/>',
    lifebuoy:'<circle class="d" cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="3.6"/><path d="M5.8 5.8l3.6 3.6M14.6 14.6l3.6 3.6M18.2 5.8l-3.6 3.6M9.4 14.6l-3.6 3.6"/>',
    books:'<rect class="d" x="4" y="4.5" width="4.5" height="15" rx="1"/><rect class="d" x="10.2" y="4.5" width="4.5" height="15" rx="1"/><rect x="4" y="4.5" width="4.5" height="15" rx="1"/><rect x="10.2" y="4.5" width="4.5" height="15" rx="1"/><path d="M16.5 5.2l3.4 13.8"/>',
    bulb:'<path class="d" d="M8.5 14.2a5.5 5.5 0 1 1 7 0c-.8.7-1.2 1.6-1.3 2.6h-4.4c-.1-1-.5-1.9-1.3-2.6z"/><path d="M8.5 14.2a5.5 5.5 0 1 1 7 0c-.8.7-1.2 1.6-1.3 2.6h-4.4c-.1-1-.5-1.9-1.3-2.6z"/><path d="M9.8 19.6h4.4M10.8 21.8h2.4"/>'
  };
  var CTRL = {"🗑":"trash","⬇":"down","⬆":"up","📄":"doc","🕒":"clock","🕘":"history","🔤":"text","🎤":"mic","🎙":"mic","🎼":"metro",
    "🌐":"globe","📁":"folder","⏱":"timer","←":"left","🎸":"guitar","📽":"projector","☆":"star","★":"starF","✎":"pencil","↩":"undo",
    "🏠":"home","✕":"x","☀":"sun","🌙":"moon","🔆":"sun","✨":"sparkle","🌓":"contrast","♩":"note","♪":"note","👆":"tap","💾":"save","🔗":"link",
    "📝":"notepen","🖨":"print","▶":"play","❚❚":"pause","■":"stop","🪟":"win","⬛":"blackout","⟳":"sync","📖":"bookopen","❔":"help","⇪":"share","⇄":"swap",
    "⋯":"more","▾":"chevDown","🔑":"key","🛟":"lifebuoy","📚":"books","💡":"bulb"};
  var SEL = ".glass-btn, .ic, .tt, .metro-pill, .sp-back, #homeBtn, #playBtn, #stPlay, .icon-btn-wrap, .cp-x, .crumb, .so-t, #readHandle, .theme-row button, .fkey-btn, #capoTip, " +
            ".pick-item[id^='mobile'], .pick-item[data-pick=''], .nb-pick-batch, .fchip[data-ffav], .modal-head h3, #stageBar button, .pj-ctl button, .tab, .lt, .mobile-dock button, .card-actions button";
  var IGNORE = ".lyrics-area, .lg-ic, .lg-xfade-clone, #tpTuner, #metroDots, #bpmVal, #speedVal, #speedBubble, #metroPillBpm, #toast, #printRoot, #lgBg";
  var KEYS = Object.keys(CTRL).sort(function (a, b) { return b.length - a.length; });
  var RE = new RegExp("^\\s*(" + KEYS.join("|") + ")\\uFE0F?[\\s\\u00a0]*", "u");
  var iconizing = false;

  function ensureAriaLabel(el, fallback) {
    if (!el || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")) return;
    if (el.tagName !== "BUTTON" && el.getAttribute("role") !== "button") return;
    var lbl = el.getAttribute("title") || el.getAttribute("data-label") || fallback;
    if (lbl && lbl.trim()) el.setAttribute("aria-label", lbl.trim());
  }

  function iconize(el) {
    iconizing = true;
    try {
    if (el.id === "mobileA11y") {
      var an = el.firstChild;
      if (an && an.nodeType === 3 && /^\s*Aa[\s\u00a0]+/.test(an.nodeValue)) {
        var ar = an.nodeValue.replace(/^\s*Aa[\s\u00a0]+/, "");
        var asp = document.createElement("span");
        asp.className = "lg-ic gap";
        asp.setAttribute("data-ic", "text");
        asp.setAttribute("aria-hidden", "true");
        asp.innerHTML = '<svg viewBox="0 0 24 24">' + I.text + "</svg>";
        el.insertBefore(asp, an);
        an.nodeValue = ar;
        return;
      }
    }
    if (el.id === "mobileNewSong" || el.id === "songSpacesNew" || (el.classList && el.classList.contains("ic") && el.parentElement && el.parentElement.id === "sideNewSong")) {
      var fn = el.firstChild;
      if (fn && fn.nodeType === 3 && /^\s*\+\s*/.test(fn.nodeValue)) {
        var r = fn.nodeValue.replace(/^\s*\+\s*/, "");
        var sp = document.createElement("span");
        sp.className = "lg-ic" + (r.trim() ? " gap" : "");
        sp.setAttribute("data-ic", "plus");
        sp.setAttribute("aria-hidden", "true");
        sp.innerHTML = '<svg viewBox="0 0 24 24">' + I.plus + "</svg>";
        el.insertBefore(sp, fn);
        if (r) fn.nodeValue = r; else { ensureAriaLabel(el, "+"); el.removeChild(fn); }
        return;
      }
    }
    var n = el.firstChild;
    if (!n || n.nodeType !== 3) return;
    var m = RE.exec(n.nodeValue);
    if (!m) return;
    var name = CTRL[m[1]];
    if (!name || !I[name]) return;
    var rest = n.nodeValue.slice(m[0].length);
    var span = document.createElement("span");
    span.className = "lg-ic" + (rest.trim() ? " gap" : "");
    span.setAttribute("data-ic", name);
    span.setAttribute("aria-hidden", "true");
    span.innerHTML = '<svg viewBox="0 0 24 24">' + I[name] + "</svg>";
    el.insertBefore(span, n);
    if (rest) n.nodeValue = rest; else { ensureAriaLabel(el, m[1]); el.removeChild(n); }
    } finally {
      iconizing = false;
    }
  }

  function iconizeIn(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.closest && root.closest(IGNORE)) return;
    var c = root.closest ? root.closest(SEL) : null;
    if (c) iconize(c);
    if (root.matches && root.matches(SEL)) iconize(root);
    var list = root.querySelectorAll(SEL);
    for (var i = 0; i < list.length; i++) iconize(list[i]);
  }

  function watchDom() {
    iconizeIn(document.body);
    var iconQueue = new Set(), needScan = false, raf = 0;
    new MutationObserver(function (recs) {
      if (iconizing) return;
      for (var i = 0; i < recs.length; i++) {
        var r = recs[i];
        if (r.type === "characterData") {
          var p = r.target.parentElement;
          if (p && (!p.closest || !p.closest(IGNORE)) && p.closest && p.closest(SEL)) iconQueue.add(p);
        } else {
          var t = r.target;
          if (!t || t.nodeType !== 1 || (t.closest && t.closest(IGNORE))) continue;
          var added = r.addedNodes;
          for (var j = 0; j < added.length; j++) {
            var n = added[j];
            if (n.nodeType === 1) {
              if (n.classList && (n.classList.contains("lg-ic") || n.classList.contains("lg-thumb") || n.classList.contains("lg-grabber") || n.classList.contains("lg-xfade-clone"))) continue;
              iconQueue.add(n);
              if (n.matches && (n.matches(GROUPS) || n.querySelector && n.querySelector(GROUPS))) needScan = true;
            } else if (n.nodeType === 3 && t.closest && t.closest(SEL)) {
              iconQueue.add(t);
            }
          }
        }
      }
      if (raf || (!iconQueue.size && !needScan)) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        if (iconQueue.size) {
          var items = Array.from(iconQueue);
          iconQueue.clear();
          for (var k = 0; k < items.length; k++) iconizeIn(items[k]);
        }
        if (needScan) {
          needScan = false;
          scan();
        }
      });
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
  }


  /* ---- Coreografía de navegación estilo iOS 27 (SpringBoard Launch & Return + Jerarquía de Carpetas) ---- */
  function zoomNav() {
    var home = document.getElementById("homeScreen"),
        song = document.getElementById("songScreen"),
        grid = document.getElementById("songGrid"),
        songRender = document.getElementById("songRender");
    if (!home || !song || !grid || !song.animate) return;
    var last = null, lastSongId = null, songRect = null, wasOpen = false, lastScrollTop = 0;
    var activeSongAnim = null, activeHomeAnim = null, activeGridAnim = null, activeClone = null;
    var lyricsArea = document.getElementById("lyricsArea");
    if (lyricsArea) {
      lyricsArea.addEventListener("scroll", function () { lastScrollTop = lyricsArea.scrollTop; }, { passive: true });
    }

    function cancelAnim(a) { if (a) { try { a.cancel(); } catch (e) {} } return null; }
    function clearClone() {
      if (activeClone) { try { activeClone.remove(); } catch (e) {} activeClone = null; }
      home.classList.remove("lg-xfade");
    }
    function fresh() { return last && performance.now() - last.t < 700; }

    /* Limpia el atributo direccional de paso entre canciones de un Espacio al terminar */
    if (songRender) {
      songRender.addEventListener("animationend", function (e) {
        if (e.target === songRender && songRender.hasAttribute("data-spdir")) {
          songRender.removeAttribute("data-spdir");
        }
      });
    }

    document.addEventListener("click", function (e) {
      var crumb = e.target.closest && e.target.closest(".crumb");
      if (crumb && crumb.tagName === "BUTTON") {
        last = { rect: null, t: performance.now(), kind: "crumb" };
        return;
      }
      var spChip = e.target.closest && e.target.closest(".space-chip");
      if (spChip) {
        last = { rect: spChip.getBoundingClientRect(), t: performance.now(), kind: "folder" };
        return;
      }
      var c = e.target.closest && e.target.closest(".song-card, .folder-card");
      if (!c || e.target.closest(".card-actions")) return;
      var isFolder = c.classList.contains("folder-card");
      if (!isFolder) lastSongId = c.getAttribute("data-id") || null;
      last = {
        rect: c.getBoundingClientRect(),
        t: performance.now(),
        kind: isFolder ? "folder" : "song"
      };
    }, { capture: true, passive: true });

    function fromTo(elm, rect) {
      var b = elm.getBoundingClientRect();
      if (!b.width || !b.height) return null;
      var s = Math.max(rect.width / b.width, 0.16);
      var dx = rect.left + rect.width / 2 - (b.left + b.width / 2);
      var dy = rect.top + rect.height / 2 - (b.top + b.height / 2);
      return { s: s, dx: dx, dy: dy, b: b };
    }

    /* Abrir canción: transición rápida, simétrica, interrumpible y en una sola capa GPU */
    function openZoom() {
      activeSongAnim = cancelAnim(activeSongAnim);
      activeHomeAnim = cancelAnim(activeHomeAnim);
      clearClone();
      if (!motionOK() || !fresh() || last.kind !== "song") return;
      var m = fromTo(song, last.rect);
      if (!m) return;
      last = null;
      var prev = song.style.overflow;
      song.style.overflow = "hidden";
      song.style.willChange = "transform, opacity";
      var dx = m.dx * 0.24;
      var dy = m.dy * 0.24;
      var s0 = Math.max(m.s, 0.9);
      var ease = "cubic-bezier(.22, 1, .36, 1)";
      var a = song.animate([
        { transform: "translate3d(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px,0) scale(" + s0.toFixed(3) + ")", opacity: 0.01 },
        { transform: "none", opacity: 1 }
      ], { duration: 240, easing: ease });
      activeSongAnim = a;
      var dock = document.getElementById("scrollDock");
      if (dock && dock.animate) {
        var fixedDock = window.innerWidth <= 900;
        dock.animate([
          { transform: fixedDock ? "translate3d(-50%, 14px, 0)" : "translate3d(0, 10px, 0)", opacity: 0 },
          { transform: fixedDock ? "translate3d(-50%, 0, 0)" : "none", opacity: 1 }
        ], { duration: 240, easing: ease });
      }
      a.onfinish = a.oncancel = function () {
        if (activeSongAnim === a) activeSongAnim = null;
        song.style.overflow = prev;
        song.style.willChange = "";
      };
    }

    /* Navegar carpetas y espacios: entrada y salida simétricas, sin doble disparo de .enter */
    function folderZoom() {
      activeGridAnim = cancelAnim(activeGridAnim);
      if (!motionOK() || !fresh() || home.style.display === "none") return;
      var kind = last.kind;
      if (kind !== "folder" && kind !== "crumb") return;
      var ease = "cubic-bezier(.22, 1, .36, 1)";
      grid.classList.remove("enter");
      grid.classList.add("lg-zoom");
      grid.style.willChange = "transform, opacity";
      if (kind === "crumb") {
        last = null;
        var ac = grid.animate([
          { transform: "translate3d(0, -6px, 0) scale(1.032)", opacity: 0.01 },
          { transform: "none", opacity: 1 }
        ], { duration: 220, easing: ease });
        activeGridAnim = ac;
        ac.onfinish = ac.oncancel = function () {
          if (activeGridAnim === ac) activeGridAnim = null;
          grid.style.willChange = "";
          grid.classList.remove("lg-zoom");
        };
        return;
      }
      var m = fromTo(grid, last.rect);
      last = null;
      var startTf = m
        ? "translate3d(" + (m.dx * 0.16).toFixed(1) + "px," + (m.dy * 0.16).toFixed(1) + "px,0) scale(0.94)"
        : "translate3d(0, 8px, 0) scale(0.96)";
      var a = grid.animate([
        { transform: startTf, opacity: 0.01 },
        { transform: "none", opacity: 1 }
      ], { duration: 240, easing: ease });
      activeGridAnim = a;
      a.onfinish = a.oncancel = function () {
        if (activeGridAnim === a) activeGridAnim = null;
        grid.style.willChange = "";
        grid.classList.remove("lg-zoom");
      };
    }

    /* Volver al Cuaderno: repliegue simétrico estilo SpringBoard iOS sin saltos ni re-disparos */
    function closeZoom() {
      activeSongAnim = cancelAnim(activeSongAnim);
      activeHomeAnim = cancelAnim(activeHomeAnim);
      clearClone();
      grid.classList.remove("enter");
      if (!motionOK() || !songRect) return;
      var c = song.cloneNode(true);
      c.removeAttribute("id");
      c.querySelectorAll("[id]").forEach(function (el) { el.removeAttribute("id"); });
      c.setAttribute("aria-hidden", "true");
      c.inert = true;
      c.className = (c.className ? c.className + " " : "") + "lg-xfade-clone";
      var pr = (song.parentElement || home).getBoundingClientRect();
      c.style.cssText = "display:flex;flex-direction:column;left:" + pr.left + "px;top:" + pr.top + "px;width:" + pr.width + "px;height:" + pr.height + "px";
      document.body.appendChild(c);
      activeClone = c;
      var cloneArea = c.querySelector(".lyrics-area");
      if (cloneArea && lastScrollTop > 0) cloneArea.scrollTop = lastScrollTop;

      home.classList.add("lg-xfade");
      grid.classList.add("lg-zoom");

      var endTransform = "scale(0.92)";
      if (lastSongId && window.CSS && CSS.escape) {
        var card = grid.querySelector('.song-card[data-id="' + CSS.escape(lastSongId) + '"]');
        if (card) {
          var cr = card.getBoundingClientRect();
          if (cr.width > 0 && cr.bottom > 0 && cr.top < window.innerHeight) {
            var dx = (cr.left + cr.width / 2 - (pr.left + pr.width / 2)) * 0.24;
            var dy = (cr.top + cr.height / 2 - (pr.top + pr.height / 2)) * 0.24;
            endTransform = "translate3d(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px,0) scale(0.9)";
          }
        }
      }

      if (home.animate) {
        home.style.willChange = "transform, opacity";
        var ha = home.animate([
          { transform: "scale(0.975)", opacity: 0.86 },
          { transform: "none", opacity: 1 }
        ], { duration: 240, easing: "cubic-bezier(.22, 1, .36, 1)" });
        activeHomeAnim = ha;
        ha.onfinish = ha.oncancel = function () {
          if (activeHomeAnim === ha) activeHomeAnim = null;
          home.style.willChange = "";
        };
      }
      var a = c.animate([
        { transform: "none", opacity: 1 },
        { transform: endTransform, opacity: 0 }
      ], { duration: 220, easing: "cubic-bezier(.32, .72, 0, 1)" });
      activeSongAnim = a;
      a.onfinish = a.oncancel = function () {
        if (activeSongAnim === a) activeSongAnim = null;
        if (activeClone === c) activeClone = null;
        c.remove();
        home.classList.remove("lg-xfade");
        grid.classList.remove("lg-zoom");
      };
      songRect = null;
    }

    new MutationObserver(function () {
      var open = song.style.display === "flex";
      if (open && !wasOpen) { lastScrollTop = 0; songRect = song.getBoundingClientRect(); openZoom(); }
      else if (!open && wasOpen) closeZoom();
      wasOpen = open;
    }).observe(song, { attributes: true, attributeFilter: ["style"] });

    new MutationObserver(function () { if (home.style.display !== "none") folderZoom(); })
      .observe(grid, { childList: true });
  }


  /* ---- Fondo decorativo: degradados y puntos estáticos + iconos en GPU ---- */
  var CLEF_D = "M434 2Q464 -103 464 -170Q464 -223 427.0 -257.0Q390 -291 337 -291Q287 -291 250.0 -261.5Q213 -232 213 -190Q213 -160 233.5 -133.5Q254 -107 283.5 -107.0Q313 -107 331.5 -128.5Q350 -150 350 -178Q350 -240 280 -240Q298 -268 338 -268Q353 -268 368.5 -263.5Q384 -259 401.0 -248.0Q418 -237 428.5 -213.5Q439 -190 439 -157Q439 -136 411 -6Q389 -12 356 -12Q259 -12 189.5 60.0Q120 132 120 232Q120 267 131.5 303.0Q143 339 157.5 366.5Q172 394 200.5 428.5Q229 463 248.5 483.5Q268 504 303 539Q280 621 280 689Q280 779 313.0 839.5Q346 900 379 900Q389 900 401.5 887.0Q414 874 426.0 851.0Q438 828 446.5 790.5Q455 753 455 710Q455 551 342 447L368 329Q384 332 397 332Q458 332 500.0 282.5Q542 233 542 162Q542 44 434 2ZM426 746Q426 801 394 801Q358 801 333.0 748.0Q308 695 308 630Q308 588 321 557Q359 580 392.5 639.5Q426 699 426 746ZM498 128Q498 183 466.0 216.0Q434 249 383 249L428 23Q498 52 498 128ZM407 17 361 247Q334 241 311.5 214.0Q289 187 289 158Q289 143 295.0 128.5Q301 114 309.5 104.0Q318 94 327.0 86.0Q336 78 342.0 74.5Q348 71 348 71L340 66Q307 75 277.5 106.0Q248 137 248 184Q248 231 277.5 270.5Q307 310 343 323L325 430Q168 299 168 177Q168 104 223.0 55.0Q278 6 348 6Q365 6 407 17Z";
  var BGI = {
    clef:'<g transform="scale(1 -1)"><path fill="currentColor" stroke="none" d="'+CLEF_D+'"/></g>',
    notes:P.notes, note:I.note, guitar:P.guitar, mic:I.mic, metro:I.metro, sparkle:P.sparkle,
    headphones:'<path d="M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H5.5A1.5 1.5 0 0 1 4 18.5zM20 15h-3v5h1.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
    piano:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7.5 6v12M12 6v12M16.5 6v12M6 6v6.5M9 6v6.5M15 6v6.5M18 6v6.5"/>',
    book:'<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z"/>'
  };
  var BGP = [["clef",6,9,104,-10,0],["notes",86,7,86,10,1.2],["guitar",4,60,104,-18,2.4],["headphones",90,56,92,8,.6],
             ["mic",24,84,74,12,3.1],["metro",72,82,82,-8,1.8],["piano",46,5,92,6,2.9],["note",78,30,58,14,2.2],
             ["sparkle",17,38,46,0,1.4],["book",58,46,70,-10,.9],["sparkle",93,82,44,0,3.6],["note",36,64,54,-14,.3]];

  function buildBg() {
    if (document.getElementById("lgBg")) return;
    var bg = document.createElement("div");
    bg.id = "lgBg"; bg.className = "lg-bg"; bg.setAttribute("aria-hidden", "true");
    var h = "";
    BGP.forEach(function (p) {
      var filled = p[0] === "clef";
      h += '<span class="lg-deco" style="left:' + p[1] + '%;top:' + p[2] + '%;width:' + p[3] + 'px;height:' + p[3] + 'px;--rot:' + p[4] + 'deg;animation-delay:' + p[5] + 's">' +
           '<svg viewBox="' + (filled ? "90 -930 482 1251" : "0 0 24 24") + '"' + (filled ? ' preserveAspectRatio="xMidYMid meet"' : "") + ">" + BGI[p[0]] + "</svg></span>";
    });
    bg.innerHTML = h;
    document.body.insertBefore(bg, document.body.firstChild);
  }


  /* ---- Marca en <body> cuando hay una ventana abierta (activa profundidad iOS 27 y pausa el fondo) ---- */
  function watchModals() {
    var observed = new WeakSet();
    function sync() { document.body.classList.toggle("lg-modal", !!document.querySelector(".modal-veil.open")); }
    var mo = new MutationObserver(sync);
    function hook(v) {
      if (!v || !v.classList || !v.classList.contains("modal-veil") || observed.has(v)) return;
      observed.add(v);
      mo.observe(v, { attributes: true, attributeFilter: ["class"] });
    }
    document.querySelectorAll(".modal-veil").forEach(hook);
    new MutationObserver(function (recs) {
      recs.forEach(function (r) {
        r.addedNodes.forEach(function (n) {
          if (n.nodeType !== 1) return;
          if (n.classList && n.classList.contains("modal-veil")) { hook(n); sync(); }
        });
      });
    }).observe(document.body, { childList: true });
    sync();
  }

  /* ---- Grabber superior y gesto drag-to-dismiss estilo hoja iOS en móvil y tablet ----
     - Solo usa transform/opacity (compositor GPU) y respeta data-motion="reduced".
     - Protege el scroll interno (.modal-body, listas) y formularios (#modalVeil solo desde cabecera/grabber).
     - Bloquea pull-to-refresh de Chrome / Samsung Internet con touch-action:none + preventDefault(). */
  function sheetDrag() {
    function addGrabbers() {
      document.querySelectorAll(".modal-veil:not(#nbVeil) > .modal").forEach(function (m) {
        if (m.querySelector(":scope > .lg-grabber")) return;
        var g = document.createElement("div");
        g.className = "lg-grabber";
        g.setAttribute("aria-hidden", "true");
        g.innerHTML = "<span></span>";
        m.insertBefore(g, m.firstChild);
      });
    }
    addGrabbers();
    new MutationObserver(function (recs) {
      recs.forEach(function (r) {
        r.addedNodes.forEach(function (n) {
          if (n.nodeType === 1 && n.classList && n.classList.contains("modal-veil")) addGrabbers();
        });
      });
    }).observe(document.body, { childList: true });

    var HEAD_ONLY = { modalVeil: 1, nbDelVeil: 1, accountVeil: 1, pdfVeil: 1, spaceVeil: 1 };
    var NO_DRAG_SEL = 'input, textarea, select, [contenteditable="true"], .gd-chips, .swatches, .dur-row, .a11y-seg, .tools-tabs, .lib-tabs, .tabs, .av-grid';
    var st = null;

    /* Guardia anti-cierre accidental por backdrop: exige que el toque/clic empiece
       y termine sobre el velo (evita cierres al arrastrar desde dentro del modal o por tap fantasma). */
    var veilOpenedAt = new WeakMap();
    var downVeil = null;
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        var el = m.target;
        if (el && el.classList && el.classList.contains("modal-veil") && el.classList.contains("open")) {
          if (!veilOpenedAt.has(el)) veilOpenedAt.set(el, performance.now());
        } else if (el && veilOpenedAt.has(el)) {
          veilOpenedAt.delete(el);
        }
      });
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
    document.addEventListener("pointerdown", function (e) {
      downVeil = (e.target && e.target.classList && e.target.classList.contains("modal-veil")) ? e.target : null;
    }, { capture: true, passive: true });
    document.addEventListener("click", function (e) {
      if (!e.isTrusted) return;
      var t = e.target;
      if (!t || !t.classList || !t.classList.contains("modal-veil") || !t.classList.contains("open")) return;
      var opened = veilOpenedAt.get(t) || 0;
      if (downVeil !== t || (performance.now() - opened) < 240) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
      downVeil = null;
    }, { capture: true });

    function hasScrolledAncestor(node, stopAt) {
      var cur = node;
      while (cur && cur !== stopAt && cur.nodeType === 1) {
        if (cur.scrollHeight > cur.clientHeight + 1 && cur.scrollTop > 0) return true;
        cur = cur.parentElement;
      }
      return false;
    }

    function dismissModal(veil, modal, curY) {
      if (document.activeElement && veil.contains(document.activeElement) && document.activeElement.blur) {
        document.activeElement.blur();
      }
      var closeBtn = modal.querySelector('.modal-head button[id*="Close"], .modal-head button[id^="close"]');
      function triggerClose() {
        modal.style.transform = "";
        veil.style.opacity = "";
        if (closeBtn) closeBtn.click();
        else {
          veil.dispatchEvent(new MouseEvent("click", { bubbles: true }));
          if (veil.classList.contains("open")) veil.classList.remove("open");
        }
      }
      if (!motionOK()) {
        triggerClose();
        return;
      }
      var dropY = Math.max((curY || 0) + 120, 180);
      if (modal.animate) {
        var anim = modal.animate([
          { transform: "translate3d(0," + (curY || 0).toFixed(1) + "px,0)", opacity: 1 },
          { transform: "translate3d(0," + dropY.toFixed(1) + "px,0) scale(.96)", opacity: 0 }
        ], { duration: 180, easing: "cubic-bezier(.32,.72,0,1)", fill: "forwards" });
        anim.onfinish = anim.oncancel = function () {
          triggerClose();
          try { anim.cancel(); } catch (e) {}
        };
      } else {
        triggerClose();
      }
    }

    document.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) { st = null; return; }
      var veil = e.target.closest && e.target.closest(".modal-veil.open");
      if (!veil || veil.id === "nbVeil") { st = null; return; }
      var modal = veil.querySelector(":scope > .modal");
      if (!modal) { st = null; return; }
      if (e.target.closest(NO_DRAG_SEL)) { st = null; return; }

      var fromHead = !!e.target.closest(".lg-grabber, .modal-head");
      if (!fromHead) {
        if (HEAD_ONLY[veil.id]) { st = null; return; }
        if (!e.target.closest(".modal-body, .modal-foot")) { st = null; return; }
        if (hasScrolledAncestor(e.target, modal)) { st = null; return; }
      }

      var t = e.touches[0], now = performance.now();
      st = {
        veil: veil, modal: modal, fromHead: fromHead,
        x0: t.clientX, y0: t.clientY, yLock: t.clientY,
        lastY: t.clientY, lastT: now, vy: 0, curY: 0, locked: false
      };
      document.addEventListener("touchmove", onTouchMove, { passive: false });
    }, { passive: true });

    function onTouchMove(e) {
      if (!st || e.touches.length !== 1) return;
      var t = e.touches[0];
      var dx = t.clientX - st.x0, dy = t.clientY - st.y0;

      if (!st.locked) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { st = null; document.removeEventListener("touchmove", onTouchMove); return; }
        if (!st.fromHead && dy < -6) { st = null; document.removeEventListener("touchmove", onTouchMove); return; }
        if (dy > 10 && dy > Math.abs(dx) * 1.4) {
          st.locked = true;
          st.yLock = t.clientY;
          st.lastY = t.clientY;
          st.lastT = performance.now();
          st.modal.classList.add("lg-dragging");
          st.veil.classList.add("lg-dragging");
        } else {
          return;
        }
      }

      if (e.cancelable) e.preventDefault();
      var now = performance.now();
      var dt = now - st.lastT;
      if (dt > 4) {
        st.vy = (t.clientY - st.lastY) / dt;
        st.lastY = t.clientY;
        st.lastT = now;
      }

      var raw = t.clientY - st.yLock;
      var y;
      if (raw >= 0) {
        y = raw <= 120 ? raw : 120 + (raw - 120) * 0.52;
      } else {
        y = -Math.min(26, Math.pow(-raw, 0.68) * 1.5);
      }
      st.curY = y;
      st.modal.style.transform = "translate3d(0," + y.toFixed(1) + "px,0)";
      if (y > 0) {
        var p = Math.min(1, y / 260);
        st.veil.style.opacity = (1 - p * 0.42).toFixed(3);
      } else {
        st.veil.style.opacity = "";
      }
    }

    function finishTouch(cancelled) {
      document.removeEventListener("touchmove", onTouchMove);
      if (!st) return;
      var cur = st; st = null;
      if (!cur.locked) return;
      cur.modal.classList.remove("lg-dragging");
      cur.veil.classList.remove("lg-dragging");
      var shouldDismiss = !cancelled && (cur.curY > 105 || (cur.curY > 52 && cur.vy > 0.72));
      if (shouldDismiss) {
        dismissModal(cur.veil, cur.modal, cur.curY);
      } else {
        /* Rebote elástico natural estilo iOS al soltar sin cerrar (interrumpible) */
        var fromY = cur.curY || 0;
        cur.veil.style.opacity = "";
        cur.modal.style.transform = "";
        if (motionOK() && cur.modal.animate && Math.abs(fromY) > 1) {
          cur.modal.animate([
            { transform: "translate3d(0," + fromY.toFixed(1) + "px,0)" },
            { transform: "translate3d(0,-3px,0)", offset: 0.72 },
            { transform: "none" }
          ], { duration: 280, easing: "cubic-bezier(.22, 1, .36, 1)" });
        }
      }
    }
    document.addEventListener("touchend", function () { finishTouch(false); }, { passive: true });
    document.addEventListener("touchcancel", function () { finishTouch(true); }, { passive: true });
  }

  /* Animación al tocar: sin offsetWidth síncrono para respuesta instantánea al clic */
  function popOnTap() {
    var POP_SEL = "button, .card .fav, .chord-tag, .fchip, .space-chip, .a-chip, .gd-chip, .choice-opt, .pick-item, .tab, .tt, .lt";
    document.addEventListener("click", function (e) {
      if (!motionOK()) return;
      var b = e.target.closest && e.target.closest(POP_SEL);
      if (!b || b.disabled) return;
      clearTimeout(b.__pt);
      if (b.hasAttribute("data-pop")) {
        b.removeAttribute("data-pop");
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            if (b.isConnected) b.setAttribute("data-pop", "1");
          });
        });
      } else {
        b.setAttribute("data-pop", "1");
      }
      b.__pt = setTimeout(function () { b.removeAttribute("data-pop"); }, 680);
    }, { capture: true, passive: true });
  }

  /* Enlaces internos (Términos): en la app instalada se abren en la misma ventana */
  function internalLinks() {
    var standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone;
    if (!standalone) return;
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href="terminos.html"]');
      if (!a || e.defaultPrevented) return;
      e.preventDefault();
      location.href = a.getAttribute("href");
    }, true);
  }

  /* ---- Gesto/botón «Atrás» del celular = volver un nivel dentro de Sonarium ---- */
  function backGesture() {
    if (!window.history || !history.pushState) return;
    var song = document.getElementById("songScreen"), crumbs = document.getElementById("crumbs");
    if (!song) return;
    var have = 0, silent = false, tm = null;
    try { history.replaceState({ sn: 0 }, ""); } catch (e) { return; }

    function openVeils() { return [].slice.call(document.querySelectorAll(".modal-veil.open")); }
    function folderDepth() { return crumbs ? Math.max(0, crumbs.querySelectorAll(".crumb").length - 1) : 0; }
    function songOpen() { return song.style.display === "flex"; }
    function desired() { return openVeils().length + (songOpen() ? 1 : 0) + folderDepth(); }

    function sync() {
      clearTimeout(tm);
      tm = setTimeout(function () {
        var want = desired();
        if (want > have) {
          for (var i = have + 1; i <= want; i++) { try { history.pushState({ sn: i }, ""); } catch (e) {} }
          have = want;
        } else if (want < have) {
          var n = have - want; have = want; silent = true;
          history.go(-n);
          setTimeout(function () { silent = false; }, 600);
        }
      }, 0);
    }

    function stepBack() {
      var v = openVeils();
      if (v.length) {
        var top = v[v.length - 1];
        if (top.id === "nbVeil") {
          var nbClose = document.getElementById("nbClose");
          if (nbClose) nbClose.click(); else top.classList.remove("open");
          return;
        }
        top.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        if (top.classList.contains("open")) top.classList.remove("open");
        return;
      }
      if (songOpen()) { var b = document.getElementById("backBtn"); if (b) b.click(); return; }
      if (crumbs) {
        var cs = crumbs.querySelectorAll(".crumb");
        if (cs.length > 1) { var prev = cs[cs.length - 2]; if (prev.tagName === "BUTTON") prev.click(); }
      }
    }

    window.addEventListener("popstate", function (e) {
      if (silent) { silent = false; have = (e.state && e.state.sn) || 0; return; }
      var idx = (e.state && e.state.sn) || 0;
      if (idx > have) { silent = true; history.go(have - idx); return; }
      var steps = have - idx; have = idx;
      for (var i = 0; i < steps; i++) stepBack();
      sync();
    });

    var mo = new MutationObserver(sync);
    var hooked = new WeakSet();
    function hookVeil(v) {
      if (!v || !v.classList || !v.classList.contains("modal-veil") || hooked.has(v)) return;
      hooked.add(v);
      mo.observe(v, { attributes: true, attributeFilter: ["class"] });
    }
    [].forEach.call(document.querySelectorAll(".modal-veil"), hookVeil);
    new MutationObserver(function (recs) {
      recs.forEach(function (r) {
        r.addedNodes.forEach(function (n) {
          if (n.nodeType === 1 && n.classList && n.classList.contains("modal-veil")) { hookVeil(n); sync(); }
        });
      });
    }).observe(document.body, { childList: true });
    mo.observe(song, { attributes: true, attributeFilter: ["style"] });
    if (crumbs) mo.observe(crumbs, { childList: true });
  }

  /* ---- Pantalla encendida mientras hay una canción abierta ---- */
  function keepAwake() {
    var song = document.getElementById("songScreen");
    if (!song || !navigator.wakeLock) return;
    var lock = null;
    function open() { return song.style.display === "flex"; }
    function want() {
      if (!open() || document.visibilityState !== "visible" || lock) return;
      navigator.wakeLock.request("screen").then(function (l) {
        lock = l;
        l.addEventListener("release", function () { lock = null; });
        if (!open()) { l.release(); }
      }).catch(function () {});
    }
    function drop() { if (lock) { try { lock.release(); } catch (e) {} lock = null; } }
    new MutationObserver(function () { open() ? want() : drop(); }).observe(song, { attributes: true, attributeFilter: ["style"] });
    document.addEventListener("visibilitychange", function () { document.visibilityState === "visible" ? want() : drop(); });
  }

  /* ---- Menú «⋯» de la barra de la canción (móvil) ---- */
  function songMore() {
    var btn = document.getElementById("songMoreBtn"), menu = document.getElementById("songMore"), song = document.getElementById("songScreen");
    if (!btn || !menu) return;
    var box = btn.parentElement;
    function set(on) { box.classList.toggle("more-open", !!on); btn.setAttribute("aria-expanded", on ? "true" : "false"); }
    btn.addEventListener("click", function (e) { e.stopPropagation(); set(!box.classList.contains("more-open")); });
    menu.addEventListener("click", function () { setTimeout(function () { set(false); }, 0); });
    document.addEventListener("click", function (e) { if (box.classList.contains("more-open") && !menu.contains(e.target)) set(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") set(false); });
    window.addEventListener("resize", function () { set(false); });
    if (song) new MutationObserver(function () { if (song.style.display !== "flex") set(false); }).observe(song, { attributes: true, attributeFilter: ["style"] });
  }

  /* ---- Micro-interacciones musicales: rodillo direccional, pulso de acordes y cambio de cifrado ---- */
  function musicalMotion() {
    var songRender = document.getElementById("songRender");

    function roll(el, dir) {
      if (!el || !el.animate || !motionOK()) return;
      var y = dir > 0 ? 9 : -9;
      el.animate([
        { opacity: 0.25, transform: "translate3d(0," + y + "px,0) scale(.92)" },
        { opacity: 1, transform: "none" }
      ], { duration: 240, easing: springVar("--spring-snappy", "cubic-bezier(.2,1.04,.32,1)") });
    }

    var shiftTm = 0;
    function pulseChords() {
      if (!songRender || !motionOK()) return;
      songRender.classList.remove("lg-chord-shift");
      clearTimeout(shiftTm);
      requestAnimationFrame(function () {
        if (!songRender.isConnected) return;
        songRender.classList.add("lg-chord-shift");
        shiftTm = setTimeout(function () { songRender.classList.remove("lg-chord-shift"); }, 380);
      });
    }

    var settleTm = 0;
    function settleLyrics() {
      if (!songRender || !motionOK()) return;
      songRender.classList.remove("lg-settle");
      clearTimeout(settleTm);
      requestAnimationFrame(function () {
        if (!songRender.isConnected) return;
        songRender.classList.add("lg-settle");
        settleTm = setTimeout(function () { songRender.classList.remove("lg-settle"); }, 320);
      });
    }

    var ROLL_MAP = {
      transposeUp: ["keyLabel", 1, true],
      transposeDown: ["keyLabel", -1, true],
      capoUp: ["capoLabel", 1, true],
      capoDown: ["capoLabel", -1, true],
      fontUp: ["fontSizeLabel", 1, false],
      fontDown: ["fontSizeLabel", -1, false],
      bpmUp: ["bpmVal", 1, false],
      bpmDown: ["bpmVal", -1, false]
    };

    document.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest("button");
      if (!btn || btn.disabled) return;
      var cfg = ROLL_MAP[btn.id];
      if (cfg) {
        roll(document.getElementById(cfg[0]), cfg[1]);
        if (cfg[2]) pulseChords();
        return;
      }
      if (btn.id === "notaBtn" || btn.id === "capoTip") {
        roll(document.getElementById("keyLabel"), 1);
        pulseChords();
      } else if (btn.id === "chordsBtn") {
        settleLyrics();
      }
    }, { passive: true });
  }

  /* ---- Brillo especular reactivo al puntero en tarjetas y botones primarios (solo escritorio) ---- */
  function pointerSheen() {
    if (!window.matchMedia || !matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    var activeEl = null, activeRect = null, raf = 0, px = 0, py = 0;
    var SHEEN_SEL = ".song-grid .card:not(.add-card), .glass-btn.primary";

    function clearLit() {
      if (activeEl) { activeEl.classList.remove("lg-lit"); activeEl = null; activeRect = null; }
    }

    document.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || !motionOK()) return;
      var el = e.target.closest && e.target.closest(SHEEN_SEL);
      if (el !== activeEl) {
        if (activeEl) activeEl.classList.remove("lg-lit");
        activeEl = el;
        activeRect = activeEl ? activeEl.getBoundingClientRect() : null;
        if (activeEl) activeEl.classList.add("lg-lit");
      }
      if (!activeEl) return;
      px = e.clientX; py = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        if (!activeEl || !activeEl.isConnected) { clearLit(); return; }
        var r = activeRect || activeEl.getBoundingClientRect();
        if (!r.width || !r.height) return;
        activeEl.style.setProperty("--mx", ((px - r.left) / r.width * 100).toFixed(1) + "%");
        activeEl.style.setProperty("--my", ((py - r.top) / r.height * 100).toFixed(1) + "%");
      });
    }, { passive: true });

    document.addEventListener("pointerleave", clearLit);
    window.addEventListener("blur", clearLit);
    window.addEventListener("scroll", function () { activeRect = null; }, { passive: true, capture: true });
  }

  function init() {
    scan();
    fixGreeting();
    watchDom();
    zoomNav();
    buildBg();
    watchModals();
    sheetDrag();
    popOnTap();
    musicalMotion();
    pointerSheen();
    internalLinks();
    backGesture();
    keepAwake();
    songMore();
    var gEl = document.getElementById("greeting");
    if (gEl) new MutationObserver(fixGreeting).observe(gEl, { childList: true, characterData: true, subtree: true });
    document.addEventListener("transitionend", function (e) {
      if (e.target.classList && e.target.classList.contains("modal-veil")) scan(e.target);
    });
    window.addEventListener("resize", function () {
      document.querySelectorAll(GROUPS).forEach(function (g) { place(g, true); });
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
      document.querySelectorAll(GROUPS).forEach(function (g) { place(g, true); });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
