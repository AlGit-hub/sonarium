const { chromium } = require("playwright");
const T = (ok, m) => console.log((ok ? "✔ " : "✘ ") + m);

async function openAt(browser, isoDate, storage, query = "") {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", e => errs.push(e.message));
  await p.route(/fonts\./, r => r.abort());
  await p.addInitScript(([iso, st]) => {
    const fixed = new Date(iso).valueOf();
    const OrigDate = Date;
    class FakeDate extends OrigDate {
      constructor(...args) {
        if (args.length === 0) super(fixed);
        else super(...args);
      }
      static now() { return fixed; }
    }
    window.Date = FakeDate;
    for (const [k, v] of Object.entries(st || {})) localStorage.setItem(k, v);
  }, [isoDate, storage]);
  await p.goto("http://localhost:8766/index.html" + query);
  await p.waitForTimeout(450);
  return { ctx, p, errs };
}

(async () => {
  const b = await chromium.launch();

  // 1. Primera visita en temporada (23 dic 2026) -> apertura 1 vez + clave sonarium.xmas.2026
  const r1 = await openAt(b, "2026-12-23T14:00:00");
  const s1 = await r1.p.evaluate(() => ({
    xmas: window.SonariumXmas,
    attr: document.documentElement.getAttribute("data-xmas"),
    veil: !!document.getElementById("xmasVeil"),
    isIntro: !!document.querySelector("#xmasVeil.intro"),
    snow: !!document.getElementById("xmasSnow"),
    fav: !!document.getElementById("xmasIcon"),
    shards: document.querySelectorAll("#xmasVeil .xm-shard").length,
    cracks: !!document.querySelector("#xmasVeil .xm-cracks"),
    man: document.querySelector('link[rel="manifest"]')?.getAttribute("href"),
    apple: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"),
    saved: localStorage.getItem("sonarium.xmas.2026")
  }));
  T(s1.xmas && s1.xmas.mode === "intro" && s1.attr === "1" && s1.isIntro && s1.shards === 5 && s1.cracks && /manifest-xmas/.test(s1.man) && /apple-touch-icon-xmas/.test(s1.apple) && s1.saved === "seen" && s1.snow && s1.fav,
    "1. primera visita en temporada (23 dic): hielo quebradizo (5 placas+grietas) + PWA manifest/apple-touch-icon navideños + nieve + clave sonarium.xmas.2026=seen");
  await r1.ctx.close();

  // 2. Segunda visita en temporada (27 dic 2026) -> sin repetir apertura
  const r2 = await openAt(b, "2026-12-27T18:00:00", { "sonarium.xmas.2026": "seen" });
  const s2 = await r2.p.evaluate(() => ({
    mode: window.SonariumXmas && window.SonariumXmas.mode,
    attr: document.documentElement.getAttribute("data-xmas"),
    veil: !!document.getElementById("xmasVeil"),
    splashHat: !!document.querySelector("#splash .xm-hat-g")
  }));
  T(s2.mode === "on" && s2.attr === "1" && !s2.veil && s2.splashHat,
    "2. segunda visita (27 dic): sin repetir apertura, look navideño y gorrito en splash activos");
  await r2.ctx.close();

  // 3. Cambio de año (1 ene 2027) -> sigue leyendo sonarium.xmas.2026 (NO repite apertura)
  const r3 = await openAt(b, "2027-01-01T00:05:00", { "sonarium.xmas.2026": "seen" });
  const s3 = await r3.p.evaluate(() => ({
    xmas: window.SonariumXmas,
    veil: !!document.getElementById("xmasVeil")
  }));
  T(s3.xmas.seasonKey === "sonarium.xmas.2026" && s3.xmas.mode === "on" && !s3.veil,
    "3. 1 ene 2027: anclado a sonarium.xmas.2026, sigue activo y NO repite apertura");
  await r3.ctx.close();

  // 4. 8 ene 2027 00:05 -> despedida 1 vez y vuelve a normal
  const r4 = await openAt(b, "2027-01-08T00:05:00", { "sonarium.xmas.2026": "seen" });
  const s4 = await r4.p.evaluate(() => ({
    xmas: window.SonariumXmas,
    isBye: !!document.querySelector("#xmasVeil.bye"),
    saved: localStorage.getItem("sonarium.xmas.2026")
  }));
  T(s4.xmas.mode === "bye" && s4.isBye && s4.saved === "farewell_done",
    "4. 8 ene 2027: dispara despedida 1 vez y guarda farewell_done");
  await r4.ctx.close();

  // 5. 15 feb 2027 (38 días después) para usuario que vivió la temporada -> despedida 1 vez
  const r5 = await openAt(b, "2027-02-15T12:00:00", { "sonarium.xmas.2026": "seen" });
  const s5 = await r5.p.evaluate(() => ({
    xmas: window.SonariumXmas,
    isBye: !!document.querySelector("#xmasVeil.bye"),
    saved: localStorage.getItem("sonarium.xmas.2026")
  }));
  T(s5.xmas.mode === "bye" && s5.isBye && s5.saved === "farewell_done",
    "5. 15 feb 2027 (+38 días): dispara despedida 1 vez para quien vivió la temporada");
  await r5.ctx.close();

  // 6. 15 feb 2027 para usuario nuevo (sin estado previo) -> normal sin despedida
  const r6 = await openAt(b, "2027-02-15T12:00:00", {});
  const s6 = await r6.p.evaluate(() => ({
    xmas: window.SonariumXmas,
    attr: document.documentElement.getAttribute("data-xmas"),
    veil: !!document.getElementById("xmasVeil"),
    snow: !!document.getElementById("xmasSnow")
  }));
  T(s6.xmas.mode === "off" && !s6.attr && !s6.veil && !s6.snow,
    "6. 15 feb 2027 usuario nuevo: app normal sin despedida ni nieve");
  await r6.ctx.close();

  // 7. Parámetros de prueba URL (?xmas=bye) sin ensuciar localStorage
  const r7 = await openAt(b, "2026-12-23T14:00:00", {}, "?xmas=bye");
  const s7 = await r7.p.evaluate(() => ({
    isBye: !!document.querySelector("#xmasVeil.bye"),
    saved: localStorage.getItem("sonarium.xmas.2026")
  }));
  T(s7.isBye && s7.saved === null,
    "7. ?xmas=bye muestra despedida en vista previa sin escribir en localStorage");
  await r7.ctx.close();

  // 8. Inmersión completa: nieve en .panel.glass sin bloquear toques, bokeh, #nbVeil navideño y techito nevado (escritorio + móvil)
  const r8 = await openAt(b, "2026-12-23T14:00:00", { "sonarium.xmas.2026": "seen" });
  await r8.p.setViewportSize({ width: 390, height: 844 });
  await r8.p.waitForTimeout(300);
  const s8 = await r8.p.evaluate(() => {
    const frost = document.querySelector(".xm-panel-frost");
    const panel = document.querySelector(".panel.glass");
    const fr = frost ? frost.getBoundingClientRect() : null;
    const pr = panel ? panel.getBoundingClientRect() : null;
    const nbGrid = document.querySelector("#nbVeil .nb-grid");
    return {
      frostOk: !!frost && getComputedStyle(frost).pointerEvents === "none" && fr && pr && fr.top >= pr.top - 1 && fr.left >= pr.left - 1 && fr.right <= pr.right + 1,
      bokehOk: !!document.getElementById("xmasBokeh") && getComputedStyle(document.getElementById("xmasBokeh")).pointerEvents === "none",
      nbHat: !!document.querySelector("#nbVeil .nb-clef .xm-hat-g"),
      nbBokeh: !!document.querySelector("#nbVeil .xm-nb-bokeh"),
      nbPad: nbGrid ? parseFloat(getComputedStyle(nbGrid).paddingTop) : 0,
      roofSnow: document.querySelectorAll('[data-ic="home"] .xm-roof-snow').length
    };
  });
  T(s8.frostOk && s8.bokehOk && s8.nbHat && s8.nbBokeh && s8.nbPad >= 18 && s8.roofSnow >= 1,
    "8. inmersión total móvil/escritorio: nieve .panel.glass sin recorte/toque + bokeh + #nbVeil (gorrito, bokeh, padding>=18px) + techito nevado (" + s8.roofSnow + ")");
  await r8.ctx.close();

  const allErrs = [...r1.errs, ...r2.errs, ...r3.errs, ...r4.errs, ...r5.errs, ...r6.errs, ...r7.errs, ...r8.errs];
  console.log("errs", allErrs);
  await b.close();
  if (allErrs.length) process.exit(1);
})();
