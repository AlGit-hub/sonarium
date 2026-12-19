(async function(){
  "use strict";

  /* ---------------- almacenamiento grande: IndexedDB (con localStorage como plan B) ----------------
     Los cuadernos pueden pesar mucho más de lo que cabe en localStorage (~5 MB). Aquí se guardan en IndexedDB,
     con una copia en memoria para leer al instante. Si IndexedDB no existe o falla, todo sigue como antes. */
  const KV = { ok:false, cache:new Map(), db:null, pend:new Map(), timer:0, warned:false };
  const KV_RE = /^cancionero\.(estado\.v3|cuaderno\.)/;
  function kvInit(){
    return new Promise(resolve => {
      let done = false, late = false;
      const fin = () => { if(!done){ done = true; resolve(); } };
      setTimeout(() => { late = true; fin(); }, 4000);   // nunca bloquea el arranque
      try{
        if(!window.indexedDB) return fin();
        const rq = indexedDB.open("sonarium", 1);
        rq.onupgradeneeded = () => { try{ rq.result.createObjectStore("kv"); }catch(e){} };
        rq.onerror = rq.onblocked = () => fin();
        rq.onsuccess = () => {
          const db = rq.result;
          if(late){ try{ db.close(); }catch(e){} return; }
          try{
            const tx = db.transaction("kv", "readonly"), cur = tx.objectStore("kv").openCursor();
            const tmp = new Map();
            cur.onsuccess = () => { const c = cur.result; if(c){ tmp.set(c.key, c.value); c.continue(); } };
            tx.onerror = tx.onabort = () => fin();
            tx.oncomplete = () => {
              // lo que aún esté en localStorage es igual o más nuevo (plan B anterior): se pasa a IndexedDB
              const moving = [];
              try{
                for(let i = 0; i < localStorage.length; i++){
                  const k = localStorage.key(i);
                  if(KV_RE.test(k)){ const v = localStorage.getItem(k); if(v !== null){ tmp.set(k, v); moving.push(k); } }
                }
              }catch(e){}
              const finish = () => { if(late){ try{ db.close(); }catch(e){} return; } KV.db = db; tmp.forEach((v, k) => KV.cache.set(k, v)); KV.ok = true; fin(); };
              if(!moving.length) return finish();
              try{
                const w = db.transaction("kv", "readwrite"), os = w.objectStore("kv");
                moving.forEach(k => os.put(tmp.get(k), k));
                w.oncomplete = () => { moving.forEach(k => { try{ localStorage.removeItem(k); }catch(e){} }); finish(); };
                w.onerror = w.onabort = () => fin();   // no se pudo pasar: se sigue con localStorage, sin perder nada
              }catch(e){ fin(); }
            };
          }catch(e){ fin(); }
        };
      }catch(e){ fin(); }
    });
  }
  function kvGet(k){
    if(KV.ok && KV.cache.has(k)) return KV.cache.get(k);
    try{ return localStorage.getItem(k); }catch(e){ return null; }
  }
  function kvFlush(){
    clearTimeout(KV.timer); KV.timer = 0;
    if(!KV.ok || !KV.pend.size) return;
    const batch = KV.pend; KV.pend = new Map();
    const fallback = () => {
      batch.forEach((v, k) => { try{ if(v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }catch(e){} });
      if(!KV.warned){ KV.warned = true; try{ toast("No se pudo guardar bien en este dispositivo (¿poco espacio?). Exporta tu repertorio para no perder cambios."); }catch(_){} }
    };
    try{
      const tx = KV.db.transaction("kv", "readwrite"), os = tx.objectStore("kv");
      batch.forEach((v, k) => { if(v === null) os.delete(k); else os.put(v, k); });
      tx.onerror = tx.onabort = fallback;
    }catch(e){ fallback(); }
  }
  function kvSet(k, v){
    if(!KV.ok){ localStorage.setItem(k, v); return; }
    KV.cache.set(k, v); KV.pend.set(k, v);
    if(!KV.timer) KV.timer = setTimeout(kvFlush, 120);
  }
  function kvDel(k){
    try{ localStorage.removeItem(k); }catch(e){}
    if(!KV.ok) return;
    KV.cache.delete(k); KV.pend.set(k, null);
    if(!KV.timer) KV.timer = setTimeout(kvFlush, 120);
  }
  addEventListener("pagehide", kvFlush);
  document.addEventListener("visibilitychange", () => { if(document.visibilityState === "hidden") kvFlush(); });
  await kvInit();
  try{ if(navigator.storage && navigator.storage.persist) navigator.storage.persist(); }catch(e){}

  const DAY_MS = 24*60*60*1000;
  const TRASH_DAYS = 12;
  const STORAGE_KEY = "cancionero.repertorio.v2";

  const PALETTE = [
    { name:"Turquesa", hex:"#2fd8c4" },
    { name:"Violeta",  hex:"#a78bfa" },
    { name:"Ámbar",    hex:"#f3b451" },
    { name:"Rosa",     hex:"#fb7185" },
    { name:"Cielo",    hex:"#60a5fa" },
    { name:"Lima",     hex:"#a3e635" },
    { name:"Magenta",  hex:"#e879f9" },
    { name:"Coral",    hex:"#fb923c" }
  ];

  const SAMPLE_SONGS = [
    {
      id: "demo-2",
      title: "Canción de práctica",
      artist: "Ejemplo — bórrala cuando quieras",
      key: "Am",
      color: PALETTE[1].hex,
      body:
`[Am]Esta es una canción de [F]ejemplo,
para que [C]veas cómo se ven los [G]acordes.

[F]Edítala o bórrala [C]cuando quieras,
y agrega las [G]tuyas [Am]aquí.`
    }
  ];

  /* Canciones incluidas con la página. Se agregan UNA sola vez a tu repertorio;
     después puedes editarlas o borrarlas y no vuelven a aparecer.
     Para sumar más desde el código, agrega un objeto con un id nuevo y único. */
  const BUILTIN_SONGS = [];   // ya no se agregan canciones extra a usuarios nuevos
  const SEEDED_KEY = "cancionero.seeded.v1";
  function mergeBuiltins(list){
    let seeded = [];
    try{ seeded = JSON.parse(localStorage.getItem(SEEDED_KEY)) || []; }catch(e){}
    BUILTIN_SONGS.forEach(b => {
      if(!seeded.includes(b.id)){
        list.push(Object.assign({}, b, { updatedAt: 1 }));
        seeded.push(b.id);
      }
    });
    try{ localStorage.setItem(SEEDED_KEY, JSON.stringify(seeded)); }catch(e){}
    return list;
  }

  /* ---------------- visitas (cuántas veces se abrió en este dispositivo) ---------------- */
  const VISITS_KEY = "sonarium.visitas";
  const visits = (function(){
    let n = 0;
    try{
      n = parseInt(localStorage.getItem(VISITS_KEY), 10) || 0;
      if(!sessionStorage.getItem("sonarium.visitaContada")){
        n++; localStorage.setItem(VISITS_KEY, String(n)); sessionStorage.setItem("sonarium.visitaContada", "1");
      }
    }catch(e){}
    return n;
  })();

  /* ---------------- cuadernos: índice local (qué cuadernos hay y cuál está abierto) ---------------- */
  const NB_KEY = "sonarium.cuadernos", NB_MAIN = "main", NB_MAX = 10;
  const nbx = (function(){
    try{ const o = JSON.parse(localStorage.getItem(NB_KEY)); if(o && o.v === 1 && o.main && Array.isArray(o.items)) return o; }catch(e){}
    return { v:1, active:"main", unlocked:false, main:{ name:"Mi cuaderno", icon:"house", c:7, updatedAt:0 }, items:[] };
  })();
  const nbStateKey = id => id === NB_MAIN ? "cancionero.estado.v3" : "cancionero.cuaderno." + id;
  let nbActive = NB_MAIN;
  let mainMeta = null;   // meta del cuaderno principal mientras está abierto otro (ahí viven las preferencias de la cuenta)
  (function(){
    // sin sesión guardada no hay cuadernos extra: se abre el principal
    let has = false; try{ has = !!(localStorage.getItem("sonarium.sesion") || sessionStorage.getItem("sonarium.sesion")); }catch(e){}
    const ok = nbx.active === NB_MAIN || nbx.items.some(x => x.id === nbx.active && !x.deletedAt && !x.purged);
    nbActive = (has && ok) ? nbx.active : NB_MAIN;
  })();
  // Nombre del cuaderno abierto cuando la cuenta tiene 2 o más cuadernos activos (si no, null)
  function activeNbLabel(){
    if(!(typeof cloud !== "undefined" && cloud && cloud.user && nbx.unlocked)) return null;
    const alive = nbx.items.filter(x => !x.deletedAt && !x.purged);
    if(alive.length < 1) return null;
    const cur = nbActive === NB_MAIN ? nbx.main : (alive.find(x => x.id === nbActive) || nbx.main);
    return (cur && cur.name) || "Mi cuaderno";
  }

  /* ---------------- estado ---------------- */
  let songs = [], folders = [], spaces = [], tombs = [], meta = {};
  let loc = { type:"folder", id:null };       // dónde estás en el explorador
  let activeId = null;
  let songCtx = null;   // si la canción se abrió desde un espacio: { spaceId }
  let semitoneShift = 0;
  let editingId = null;
  let pendingDeleteId = null;
  let selectedColor = PALETTE[0].hex;
  let autoScroll = { playing:false, raf:null, lastTs:0, speed:4 };
  const lastSig = new Map();

  const STATE_KEY = "cancionero.estado.v3";   // cuaderno principal (los demás: ver nbStateKey)
  const SPACE_OPTIONS = [
    { h:12,  label:"12 horas" },
    { h:24,  label:"1 día" },
    { h:48,  label:"2 días" },
    { h:168, label:"1 semana" },
    { h:336, label:"2 semanas" },
    { h:720, label:"1 mes" }
  ];

  /* Carpetas iniciales (se crean una sola vez; puedes renombrarlas, moverlas o borrarlas) */
  const LITURGY_TREE = [
    { id:"f-eucaristia", name:"Celebración Eucarística", children:[
      "Entrada","Acto Penitencial","Gloria","Aclamación al Evangelio","Profesión de Fe",
      "Santo","Padre Nuestro","Paz","Comunión","María" ] },
    { id:"f-liturgicos", name:"Tiempos litúrgicos", children:[
      "Adviento","Navidad","Cuaresma","Semana Santa","Pascua" ] },
    { id:"f-espiritu-santo", name:"Espíritu Santo" },
    { id:"f-vocacion", name:"Vocación" },
    { id:"f-mision", name:"Misión" },
    { id:"f-difuntos", name:"Difuntos" }
  ];
  function slug(s){
    return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  }
  const SEED_FOLDER_IDS = ["f-mis-canciones"], SEED_SONG_IDS = ["demo-2"];
  function seedFolders(){
    folders.push({ id:"f-mis-canciones", name:"Mis canciones", parentId:null, ord:0, color:PALETTE[0].hex, updatedAt:1 });
    meta.seedFolders = true;
  }
  // Plantilla opcional: Eucaristía, tiempos litúrgicos, etc. (se agrega desde «📁 Carpeta»)
  function addLiturgyTemplate(){
    let ord = nextOrd(null), added = 0;
    LITURGY_TREE.forEach((g, gi) => {
      const color = PALETTE[(gi + 1) % PALETTE.length].hex;
      if(!folderById(g.id)){ folders.push({ id:g.id, name:g.name, parentId:null, ord:ord++, color }); added++; }
      (g.children || []).forEach((n, i) => {
        const id = g.id + "-" + slug(n);
        if(!folderById(id)){ folders.push({ id, name:n, parentId:g.id, ord:i, color }); added++; }
      });
    });
    persist();
    openFolder(null);
    toast(added ? "Carpetas de la liturgia agregadas" : "Esas carpetas ya existen");
  }
  // ¿Este dispositivo solo tiene lo que trae la app de fábrica (nada propio)?
  function isPristine(st){
    return !(st.spaces || []).length && !(st.tombs || []).length &&
      (st.songs || []).every(x => SEED_SONG_IDS.includes(x.id) && (x.updatedAt || 0) <= 1) &&
      (st.folders || []).every(f => SEED_FOLDER_IDS.includes(f.id) && (f.updatedAt || 0) <= 1);
  }
  function uid(p){ return p + Date.now().toString(36) + Math.random().toString(36).slice(2,6); }

  /* ---------------- almacenamiento local ---------------- */
  function loadState(){
    let st = null;
    try{ const raw = kvGet(nbStateKey(nbActive)); if(raw) st = JSON.parse(raw); }catch(e){ console.warn("Estado ilegible", e); }
    if(!st && nbActive !== NB_MAIN) st = { songs:[], folders:[], spaces:[], tombs:[], meta:{ seedFolders:true } };
    if(!st){
      let old = null;
      try{
        const raw = localStorage.getItem(STORAGE_KEY);
        if(raw){ const p = JSON.parse(raw); if(Array.isArray(p)) old = p; }
      }catch(e){}
      st = { songs: old || SAMPLE_SONGS.slice(), folders:[], spaces:[], tombs:[], meta:{} };
    }
    songs = st.songs || []; folders = st.folders || []; spaces = st.spaces || [];
    tombs = st.tombs || []; meta = st.meta || {};
    [songs, folders, spaces].forEach(arr => arr.forEach(o => { if(!o.updatedAt) o.updatedAt = 1; }));
    if(nbActive !== NB_MAIN) meta.seedFolders = true;
    if(!meta.seedFolders) seedFolders();
    if(nbActive === NB_MAIN) mergeBuiltins(songs);
    snapshotSigs();
    writeLocal();
  }
  function currentState(){ return { v:3, songs, folders, spaces, tombs, meta }; }
  let quotaWarnAt = 0;
  function writeLocal(){
    try{ kvSet(nbStateKey(nbActive), JSON.stringify(currentState())); }
    catch(e){
      console.warn("No se pudo guardar", e);
      if(Date.now() - quotaWarnAt > 60000){ quotaWarnAt = Date.now(); try{ toast("No se pudo guardar en este dispositivo (¿poco espacio?). Exporta tu repertorio para no perder cambios."); }catch(_){} }
    }
  }
  function sigOf(o){ const c = Object.assign({}, o); delete c.updatedAt; return JSON.stringify(c); }
  function snapshotSigs(){
    lastSig.clear();
    [["s",songs],["f",folders],["e",spaces]].forEach(([k, arr]) => arr.forEach(o => lastSig.set(k + ":" + o.id, sigOf(o))));
  }
  // Marca como "modificado ahora" lo que cambió y deja una lápida de lo que se borró,
  // para que al sincronizar entre dispositivos los cambios no se pisen.
  function stamp(){
    const now = Date.now();
    const cur = new Map();
    [["s",songs],["f",folders],["e",spaces]].forEach(([k, arr]) => arr.forEach(o => {
      const key = k + ":" + o.id, sig = sigOf(o);
      cur.set(key, sig);
      if(lastSig.get(key) !== sig) o.updatedAt = now;
    }));
    lastSig.forEach((_, key) => {
      if(!cur.has(key)){
        const k = key[0], id = key.slice(2);
        const t = tombs.find(x => x.k === k && x.id === id);
        if(t) t.at = now; else tombs.push({ k, id, at: now });
      }
    });
    const limit = now - 90*DAY_MS;
    tombs = tombs.filter(t => t.at > limit);
    lastSig.clear(); cur.forEach((v, k) => lastSig.set(k, v));
  }
  function persist(opts){
    stamp();
    writeLocal();
    if(!(opts && opts.noSync)){ cloud.dirty.add(nbActive); cloudPushSoon(); }
  }
  function applyState(st){
    songs = st.songs; folders = st.folders; spaces = st.spaces; tombs = st.tombs; meta = st.meta;
    snapshotSigs();
    writeLocal();
  }

  function pickPrefs(x, y){
    if(!x) return y || undefined;
    if(!y) return x;
    return (y.at || 0) > (x.at || 0) ? y : x;
  }
  function mergeStates(a, b){
    const tm = new Map();
    [...(a.tombs || []), ...(b.tombs || [])].forEach(t => {
      const key = t.k + ":" + t.id, p = tm.get(key);
      if(!p || t.at > p.at) tm.set(key, t);
    });
    function pick(k, la, lb){
      const m = new Map();
      [...la, ...lb].forEach(o => {
        const p = m.get(o.id);
        if(!p || (o.updatedAt || 0) > (p.updatedAt || 0)) m.set(o.id, o);
      });
      return [...m.values()].filter(o => { const t = tm.get(k + ":" + o.id); return !t || (o.updatedAt || 0) > t.at; });
    }
    const limit = Date.now() - 90*DAY_MS;
    return {
      v:3,
      songs: pick("s", a.songs || [], b.songs || []),
      folders: pick("f", a.folders || [], b.folders || []),
      spaces: pick("e", a.spaces || [], b.spaces || []),
      tombs: [...tm.values()].filter(t => t.at > limit),
      meta: { seedFolders: !!((a.meta && a.meta.seedFolders) || (b.meta && b.meta.seedFolders)), prefs: pickPrefs(a.meta && a.meta.prefs, b.meta && b.meta.prefs) }
    };
  }
  function canon(st){
    const byId = (x, y) => (x.id < y.id ? -1 : 1);
    return JSON.stringify({
      s: [...st.songs].sort(byId), f: [...st.folders].sort(byId), e: [...st.spaces].sort(byId),
      t: [...st.tombs].sort((x, y) => (x.k + x.id < y.k + y.id ? -1 : 1)), m: st.meta
    });
  }

  function cleanupTrash(){
    const now = Date.now();
    const before = songs.length;
    songs = songs.filter(s => !s.trashedAt || (now - s.trashedAt) < TRASH_DAYS*DAY_MS);
    if(songs.length !== before){
      const aliveIds = new Set(songs.map(s => s.id));
      spaces.forEach(sp => { if(Array.isArray(sp.songIds)) sp.songIds = sp.songIds.filter(id => aliveIds.has(id)); });
      persist();
    }
  }
  function purgeExpiredSpaces(){
    const now = Date.now(), n = spaces.length;
    spaces = spaces.filter(s => !s.expiresAt || s.expiresAt > now);
    if(spaces.length !== n){
      if(loc.type === "space" && !spaces.find(s => s.id === loc.id)) loc = { type:"folder", id:null };
      persist();
      return true;
    }
    return false;
  }

  /* ---------------- carpetas: utilidades ---------------- */
  const folderById = id => folders.find(f => f.id === id);
  function effParent(f){ return f.parentId && folderById(f.parentId) ? f.parentId : null; }
  function effFolder(s){ return s.folderId && folderById(s.folderId) ? s.folderId : null; }
  function childFolders(pid){
    return folders.filter(f => effParent(f) === (pid || null))
      .sort((a, b) => ((a.ord || 0) - (b.ord || 0)) || a.name.localeCompare(b.name, "es"));
  }
  function folderPath(id){
    const out = []; let cur = folderById(id), guard = 0;
    while(cur && guard++ < 30){ out.unshift(cur); cur = cur.parentId ? folderById(cur.parentId) : null; }
    return out;
  }
  function isDescendant(id, ancestorId){
    let cur = folderById(id), guard = 0;
    while(cur && guard++ < 30){ if(cur.id === ancestorId) return true; cur = cur.parentId ? folderById(cur.parentId) : null; }
    return false;
  }
  function countSongsRec(fid){
    let n = songs.filter(s => !s.trashedAt && effFolder(s) === fid).length;
    childFolders(fid).forEach(c => { n += countSongsRec(c.id); });
    return n;
  }
  function nextOrd(pid){
    const sib = childFolders(pid);
    return sib.length ? Math.max(...sib.map(f => f.ord || 0)) + 1 : 0;
  }
  function pathLabel(fid){
    return fid ? folderPath(fid).map(f => f.name).join(" › ") : "";
  }

  /* ---------------- favoritas y etiquetas ---------------- */
  const filt = { fav:false, tag:null, key:null };
  const tagsOf = s => Array.isArray(s.tags) ? s.tags : [];
  const tagKey = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function parseTags(str){
    const seen = new Set(), out = [];
    String(str || "").split(/[,;\n]/).forEach(t => {
      t = t.replace(/^#+/, "").trim().slice(0, 24); if(!t) return;
      const k = tagKey(t); if(seen.has(k)) return; seen.add(k); out.push(t);
    });
    return out.slice(0, 8);
  }
  function filterActive(){ return !!(filt.fav || filt.tag || filt.key); }
  const keyOf = s => s.key ? (shiftKeyLabel(s.key, s.semi || 0) || "").trim() : "";
  /* búsqueda: ignora tildes y mayúsculas, acepta varias palabras y mira también la letra */
  const nrm = s => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const searchCache = new Map();
  function searchIndex(s){
    const stamp = (s.updatedAt || 0) + ":" + (s.body || "").length + ":" + s.title + "|" + (s.artist || "") + "|" + tagsOf(s).join(",");
    let c = searchCache.get(s.id);
    if(c && c.stamp === stamp) return c;
    const parts = [];
    (s.body || "").split("\n").forEach(l => {
      if(/^\s*\{[^}]*\}\s*$/.test(l)) return;
      const t = parseLine(l).lyric.trim(); if(t) parts.push(t);
    });
    const lyr = parts.join(" · ");
    c = { stamp, title: nrm(s.title), artist: nrm(s.artist || ""), head: nrm(s.title + " " + (s.artist || "") + " " + tagsOf(s).join(" ")), lyr, lyrN: lyr.split("").map(nrm).join("") };
    searchCache.set(s.id, c);
    return c;
  }
  const searchWords = q => nrm(q).split(/\s+/).filter(Boolean);
  function songMatches(s, words){ if(!words.length) return true; const c = searchIndex(s); return words.every(w => c.head.includes(w) || c.lyrN.includes(w)); }
  // fragmento de la letra donde aparece lo buscado (solo si no coincidió en título/artista/etiquetas)
  function snippetFor(s, q){
    const words = searchWords(q); if(!words.length) return "";
    const c = searchIndex(s);
    if(words.every(w => c.head.includes(w)) || c.lyrN.length !== c.lyr.length) return "";
    let pos = -1;
    words.forEach(w => { const i = c.lyrN.indexOf(w); if(i >= 0 && (pos < 0 || i < pos)) pos = i; });
    if(pos < 0) return "";
    const a = Math.max(0, pos - 30), b = Math.min(c.lyr.length, pos + 70), marks = [];
    words.forEach(w => { let i = a; while((i = c.lyrN.indexOf(w, i)) >= 0 && i < b){ marks.push([i, i + w.length]); i += w.length; } });
    marks.sort((x, y) => x[0] - y[0]);
    let out = "", cur = a;
    marks.forEach(([m0, m1]) => { if(m0 < cur) return; out += escapeHtml(c.lyr.slice(cur, m0)) + "<mark>" + escapeHtml(c.lyr.slice(m0, m1)) + "</mark>"; cur = m1; });
    out += escapeHtml(c.lyr.slice(cur, b));
    return (a > 0 ? "…" : "") + out + (b < c.lyr.length ? "…" : "");
  }
  function activeSongs(filterText){
    const words = searchWords(filterText);
    return songs.filter(s => !s.trashedAt
      && (!filt.fav || s.fav)
      && (!filt.tag || tagsOf(s).some(t => tagKey(t) === filt.tag))
      && (!filt.key || keyOf(s) === filt.key)
      && songMatches(s, words));
  }
  function toggleFav(id){
    const s = songs.find(x => x.id === id); if(!s) return;
    s.fav = !s.fav; if(!s.fav) delete s.fav;
    persist();
    toast(s.fav ? "★ Agregada a favoritas" : "Quitada de favoritas");
    updateFavBtn();
    if(activeId === null) renderHome(false);
  }
  function updateFavBtn(){
    const b = document.getElementById("favBtn"); if(!b) return;
    const s = songs.find(x => x.id === activeId), on = !!(s && s.fav);
    b.textContent = on ? "★" : "☆"; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    b.title = on ? "Quitar de favoritas" : "Marcar como favorita";
  }
  function renderSongTags(song){
    const box = document.getElementById("songTags"); if(!box) return;
    box.innerHTML = tagsOf(song).map(t => '<span class="a-chip tg">#' + escapeHtml(t) + '</span>').join("");
  }
  let keyPopEl = null, keyPopCounts = [];
  function closeKeyPop(){
    if(keyPopEl){ keyPopEl.hidden = true; keyPopEl.classList.remove("open"); }
    const btn = document.querySelector('#filterRow [data-fkeymenu]');
    if(btn) btn.setAttribute("aria-expanded", "false");
  }
  function openKeyPop(anchor){
    if(!keyPopCounts.length) return;
    if(!keyPopEl){
      keyPopEl = document.createElement("div");
      keyPopEl.id = "keyPop";
      keyPopEl.className = "fkey-pop";
      keyPopEl.setAttribute("role", "menu");
      keyPopEl.setAttribute("aria-label", "Filtrar por tono");
      keyPopEl.hidden = true;
      document.body.appendChild(keyPopEl);
      keyPopEl.addEventListener("click", (e) => {
        const b = e.target.closest("button"); if(!b) return;
        if(b.dataset.fkey === "") filt.key = null;
        else if(b.dataset.fkey) filt.key = (filt.key === b.dataset.fkey) ? null : b.dataset.fkey;
        closeKeyPop();
        renderHome(true);
      });
      document.addEventListener("click", (e) => {
        if(!keyPopEl || keyPopEl.hidden) return;
        if(keyPopEl.contains(e.target) || (e.target.closest && e.target.closest("[data-fkeymenu]"))) return;
        closeKeyPop();
      });
      document.addEventListener("keydown", (e) => { if(e.key === "Escape" && keyPopEl && !keyPopEl.hidden) closeKeyPop(); });
      window.addEventListener("resize", closeKeyPop);
      const home = document.getElementById("homeScreen");
      if(home) home.addEventListener("scroll", closeKeyPop, { passive: true });
    }
    if(!keyPopEl.hidden){ closeKeyPop(); return; }
    keyPopEl.innerHTML =
      '<div class="fkey-head"><span>Filtrar por tono</span>' +
      (filt.key ? '<button type="button" class="fkey-all" data-fkey="">Todos</button>' : '') + '</div>' +
      '<div class="fkey-grid">' +
      keyPopCounts.map(([k, n]) => '<button type="button" role="menuitemradio" aria-checked="' + (filt.key === k) + '" class="fchip' + (filt.key === k ? " on" : "") + '" data-fkey="' + attr(k) + '"><span>' + escapeHtml(k) + '</span><i>' + n + '</i></button>').join("") +
      '</div>';
    keyPopEl.hidden = false;
    keyPopEl.classList.remove("open");
    const r = anchor.getBoundingClientRect();
    const w = Math.min(310, window.innerWidth - 16);
    keyPopEl.style.width = w + "px";
    const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    keyPopEl.style.left = left + "px";
    const h = keyPopEl.offsetHeight;
    const top = (r.bottom + 8 + h > window.innerHeight - 12 && r.top - h - 8 > 8) ? (r.top - h - 8) : (r.bottom + 8);
    keyPopEl.style.top = top + "px";
    keyPopEl.classList.add("open");
    anchor.setAttribute("aria-expanded", "true");
  }
  function renderFilterRow(){
    const box = document.getElementById("filterRow"); if(!box) return;
    closeKeyPop();
    const live = songs.filter(s => !s.trashedAt);
    const nFav = live.filter(s => s.fav).length;
    const counts = new Map();
    live.forEach(s => tagsOf(s).forEach(t => { const k = tagKey(t), c = counts.get(k) || { name:t, n:0 }; c.n++; counts.set(k, c); }));
    const kc = new Map(); live.forEach(s => { const k = keyOf(s); if(k) kc.set(k, (kc.get(k) || 0) + 1); });
    keyPopCounts = kc.size >= 2 ? [...kc.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) : [];
    if(!nFav && !counts.size && !keyPopCounts.length && !filterActive()){ box.innerHTML = ""; box.style.display = "none"; return; }
    box.style.display = "";
    const tags = [...counts.entries()].sort((a, b) => b[1].n - a[1].n || a[1].name.localeCompare(b[1].name, "es")).slice(0, 14);
    const keyBtn = keyPopCounts.length
      ? '<button type="button" class="fchip fkey-btn' + (filt.key ? " on" : "") + '" data-fkeymenu="1" aria-haspopup="menu" aria-expanded="false">' +
        (filt.key ? '♪ ' + escapeHtml(filt.key) + (kc.get(filt.key) ? ' <i>' + kc.get(filt.key) + '</i>' : '') : '♪ Tono') +
        '<span class="fkey-car" aria-hidden="true">▾</span></button>'
      : "";
    box.innerHTML = '<button class="fchip' + (filt.fav ? " on" : "") + '" data-ffav="1">★ Favoritas' + (nFav ? ' <i>' + nFav + '</i>' : '') + '</button>' +
      tags.map(([k, c]) => '<button class="fchip' + (filt.tag === k ? " on" : "") + '" data-ftag="' + attr(k) + '">#' + escapeHtml(c.name) + ' <i>' + c.n + '</i></button>').join("") +
      keyBtn +
      (filterActive() ? '<button class="fchip clear" data-fclear="1">✕ Quitar filtro</button>' : "");
  }
  document.getElementById("filterRow").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if(!b) return;
    if(b.dataset.fkeymenu){ openKeyPop(b); return; }
    if(b.dataset.ffav) filt.fav = !filt.fav;
    else if(b.dataset.ftag) filt.tag = (filt.tag === b.dataset.ftag) ? null : b.dataset.ftag;
    else if(b.dataset.fkey) filt.key = (filt.key === b.dataset.fkey) ? null : b.dataset.fkey;
    else if(b.dataset.fclear){ filt.fav = false; filt.tag = null; filt.key = null; }
    renderHome(true);
  });
  function trashedSongs(){
    return songs.filter(s => s.trashedAt).sort((a,b)=>b.trashedAt-a.trashedAt);
  }

  /* ---------------- nube (Firebase / Firestore, como RoboKids) ----------------
     Sin Firebase Auth: usuario + clave. La clave nunca se guarda; con ella se
     derivan (PBKDF2) un verificador y una llave AES. En Firestore solo queda el
     cuaderno CIFRADO, así que aunque alguien lea el documento no ve tus canciones. */
  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyCG3DMy4FzaHwRctJdKEi4pGZCXZpRZKjw",
    authDomain: "sonarium9608.firebaseapp.com",
    projectId: "sonarium9608",
    storageBucket: "sonarium9608.firebasestorage.app",
    messagingSenderId: "764212974164",
    appId: "1:764212974164:web:2fbbac363a7479b02393c1",
    measurementId: "G-JTDSL6N8JP"
  };
  const FB_COLLECTION = "cuadernos";
  // App Check (reCAPTCHA Enterprise / Fraud Defense): la «clave del sitio» (pública). Vacía = desactivado.
  const APPCHECK_SITE_KEY = "6LcfsCsuAAAAAOK3PWIpAKEaUnSEft1GZJ381bbi";
  const FB_VERSION = "10.12.2";
  const RULES_TEXT =
`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Sonarium: tu cuaderno principal. Lo que no aparece aquí queda bloqueado.
    // Protección contra sobrescrituras: cada escritura debe traer «permiso», un valor
    // que solo conoce quien tiene la clave, y fija el «sello» del siguiente permiso.
    match /cuadernos/{usuario} {
      allow get: if true;
      allow list: if false;
      allow delete: if false;

      allow create: if usuario.matches('^[a-z0-9._-]{3,24}$')
        && request.resource.data.keys().hasOnly(['usuario','sal','verificador','kp','kr','sr','datos','comp','version','actualizado','seq','sello'])
        && request.resource.data.usuario == usuario
        && request.resource.data.sal is string && request.resource.data.sal.size() < 64
        && request.resource.data.verificador is string && request.resource.data.verificador.size() < 64
        && credsOk(request.resource.data)
        && request.resource.data.datos is string && request.resource.data.datos.size() < 900000
        && (!('sello' in request.resource.data)
            || (request.resource.data.seq == 0 && request.resource.data.sello is string && request.resource.data.sello.size() == 64));

      // Clave (sal/verificador), llavero (kp), recuperación (kr/sr): solo cambian con permiso válido.
      // Las cuentas antiguas sin sello no pueden cambiarlos hasta actualizarse.
      allow update: if request.resource.data.keys().hasOnly(['usuario','sal','verificador','kp','kr','sr','datos','comp','version','actualizado','seq','sello','permiso'])
        && request.resource.data.usuario == resource.data.usuario
        && request.resource.data.sal is string && request.resource.data.sal.size() < 64
        && request.resource.data.verificador is string && request.resource.data.verificador.size() < 64
        && credsOk(request.resource.data)
        && ('sello' in resource.data
            || (request.resource.data.sal == resource.data.sal
                && request.resource.data.verificador == resource.data.verificador
                && !('kp' in request.resource.data) && !('kr' in request.resource.data) && !('sr' in request.resource.data)))
        && request.resource.data.datos is string && request.resource.data.datos.size() < 900000
        && selloValido();

      function credsOk(n) {
        return (!('kp' in n) || (n.kp is string && n.kp.size() < 200))
          && (!('kr' in n) || (n.kr is string && n.kr.size() < 200))
          && (!('sr' in n) || (n.sr is string && n.sr.size() < 64));
      }

      // Cuentas antiguas (sin sello) se actualizan una vez; después exigen permiso.
      function selloValido() {
        let n = request.resource.data;
        let p = resource.data;
        return !('sello' in p)
          ? (!('sello' in n) || (n.seq == 0 && !('permiso' in n) && n.sello is string && n.sello.size() == 64))
          : (n.seq == p.seq + 1
             && n.permiso is string && n.permiso.size() == 64
             && hashing.sha256(n.permiso).toHexString().lower() == p.sello
             && n.sello is string && n.sello.size() == 64);
      }

      // Cuadernos adicionales (y su índice): mismo sistema de permiso.
      match /libros/{id} {
        allow get: if true;
        allow list: if false;
        allow delete: if false;

        allow create: if usuario.matches('^[a-z0-9._-]{3,24}$')
          && id.matches('^[a-z0-9]{6,20}$')
          && exists(/databases/$(database)/documents/cuadernos/$(usuario))
          && request.resource.data.keys().hasOnly(['datos','comp','version','actualizado','seq','sello'])
          && request.resource.data.datos is string && request.resource.data.datos.size() < 900000
          && request.resource.data.seq == 0
          && request.resource.data.sello is string && request.resource.data.sello.size() == 64;

        allow update: if request.resource.data.keys().hasOnly(['datos','comp','version','actualizado','seq','sello','permiso'])
          && request.resource.data.datos is string && request.resource.data.datos.size() < 900000
          && request.resource.data.seq == resource.data.seq + 1
          && request.resource.data.permiso is string && request.resource.data.permiso.size() == 64
          && hashing.sha256(request.resource.data.permiso).toHexString().lower() == resource.data.sello
          && request.resource.data.sello is string && request.resource.data.sello.size() == 64;
      }
    }

    // Biblioteca compartida: cualquiera lee y puede publicar canciones nuevas (una por título+artista).
    // Nadie puede editar ni borrar desde la app; los retiros se hacen desde la consola de Firebase.
    match /biblioteca/{id} {
      allow get: if true;
      allow list: if request.query.limit <= 50;
      allow update, delete: if false;
      allow create: if id.matches('^[a-f0-9]{20}$')
        && request.resource.data.keys().hasOnly(['titulo','artista','tono','cuerpo','etiquetas','tokens','autor','creado','derechos'])
        && request.resource.data.titulo is string && request.resource.data.titulo.size() > 0 && request.resource.data.titulo.size() <= 120
        && request.resource.data.artista is string && request.resource.data.artista.size() <= 160
        && request.resource.data.tono is string && request.resource.data.tono.size() <= 12
        && request.resource.data.cuerpo is string && request.resource.data.cuerpo.size() > 0 && request.resource.data.cuerpo.size() <= 20000
        && request.resource.data.etiquetas is list && request.resource.data.etiquetas.size() <= 8
        && request.resource.data.tokens is list && request.resource.data.tokens.size() <= 16
        && request.resource.data.autor is string && request.resource.data.autor.size() <= 30
        && request.resource.data.derechos == true
        && request.resource.data.creado == request.time;
    }

    // Enlaces cortos para compartir un Espacio: un código al azar apunta al contenido.
    match /compartidos/{code} {
      allow get: if true;
      allow list, update, delete: if false;
      allow create: if code.matches('^[a-z0-9]{8}$')
        && request.resource.data.keys().hasOnly(['datos','creado'])
        && request.resource.data.datos is string && request.resource.data.datos.size() < 200000
        && request.resource.data.creado == request.time;
    }

    // Reportes de la biblioteca: solo se pueden crear (los lees tú en la consola).
    match /reportes/{rid} {
      allow read, update, delete: if false;
      allow create: if request.resource.data.keys().hasOnly(['cancion','motivo','creado'])
        && request.resource.data.cancion is string && request.resource.data.cancion.size() <= 40
        && request.resource.data.motivo is string && request.resource.data.motivo.size() <= 300
        && request.resource.data.creado == request.time;
    }
  }
}`;

  const cloud = { user:null, aesKey:null, keyB64:null, sal:null, verifier:null,
                  db:null, fs:null, status:"off", msg:"", timer:null, busy:false, again:false, againAll:false, lastSync:0,
                  wkey:null, wB64:null, dirty:new Set(), needAll:true, kp:null, kr:null, sr:null, hasRec:true };
  const SESSION_KEY = "sonarium.sesion";
  const LOCK_KEY = "sonarium.intentos";
  const MAX_FAILS = 5, LOCK_MS = 5*60*1000;
  const te = new TextEncoder(), td = new TextDecoder();

  function cfgOk(){ return !!(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId); }
  async function fbLoad(){
    if(cloud.db) return;
    if(!cfgOk()) throw new Error("Falta pegar el firebaseConfig en el código (ver «Configurar Firebase»).");
    const base = "https://www.gstatic.com/firebasejs/" + FB_VERSION + "/";
    const appMod = await import(base + "firebase-app.js");
    const fs = await import(base + "firebase-firestore.js");
    cloud.fs = fs;
    const app = appMod.initializeApp(FIREBASE_CONFIG);
    // App Check: comprueba que las peticiones vienen de Sonarium y no de un programa ajeno
    if(APPCHECK_SITE_KEY){
      try{
        if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
        const ac = await import(base + "firebase-app-check.js");
        ac.initializeAppCheck(app, { provider: new ac.ReCaptchaEnterpriseProvider(APPCHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
      }catch(e){ console.warn("App Check no se pudo iniciar", e); }
    }
    // si la conexión continua está bloqueada (extensiones, antivirus, algunas redes), Firestore cambia solo a un método más compatible
    try{ cloud.db = fs.initializeFirestore(app, { experimentalAutoDetectLongPolling: true }); }
    catch(e){ cloud.db = fs.getFirestore(app); }
  }
  function b64e(u8){
    let s = ""; const CH = 0x8000;
    for(let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    return btoa(s);
  }
  function b64d(str){
    const s = atob(str), u = new Uint8Array(s.length);
    for(let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  async function kdf(clave, salU8){
    const km = await crypto.subtle.importKey("raw", te.encode(clave), "PBKDF2", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name:"PBKDF2", salt:salU8, iterations:150000, hash:"SHA-256" }, km, 768));
  }
  const hmacFrom = u8 => crypto.subtle.importKey("raw", u8, { name:"HMAC", hash:"SHA-256" }, false, ["sign"]);
  const hexOf = u8 => [...u8].map(x => x.toString(16).padStart(2, "0")).join("");
  // «permiso» n del documento: solo lo puede calcular quien conoce la clave
  async function permisoDe(docId, n){ return hexOf(new Uint8Array(await crypto.subtle.sign("HMAC", cloud.wkey, te.encode(docId + ":" + n)))); }
  async function selloDe(docId, n){ return hexOf(new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode(await permisoDe(docId, n))))); }
  function aesFrom(u8){ return crypto.subtle.importKey("raw", u8, "AES-GCM", false, ["encrypt","decrypt"]); }
  /* ---- «llavero» de la cuenta: la clave de datos y la de escritura van envueltas con la clave y con el código de recuperación ---- */
  const REC_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  async function pbk(texto, salU8, bits){
    const km = await crypto.subtle.importKey("raw", te.encode(texto), "PBKDF2", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name:"PBKDF2", salt:salU8, iterations:150000, hash:"SHA-256" }, km, bits));
  }
  async function wrapBundle(bundle, kekU8){
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name:"AES-GCM", iv }, await aesFrom(kekU8), bundle));
    const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
    return b64e(out);
  }
  async function unwrapBundle(b64, kekU8){
    const u = b64d(b64);
    return new Uint8Array(await crypto.subtle.decrypt({ name:"AES-GCM", iv:u.subarray(0, 12) }, await aesFrom(kekU8), u.subarray(12)));
  }
  function newRecCode(){
    const b = crypto.getRandomValues(new Uint8Array(20));   // 160 bits → 32 caracteres
    let bits = 0, acc = 0, s = "";
    for(const x of b){ acc = (acc << 8) | x; bits += 8; while(bits >= 5){ s += REC_ABC[(acc >>> (bits - 5)) & 31]; bits -= 5; } acc &= (1 << bits) - 1; }
    return s.match(/.{4}/g).join("-");
  }
  const normRec = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");   // tolera espacios, guiones y minúsculas
  function recOk(s){ return s.length === 32 && [...s].every(c => REC_ABC.includes(c)); }
  async function viaStream(u8, Ctor){
    return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new Ctor("gzip"))).arrayBuffer());
  }
  async function packState(st){
    let raw = te.encode(JSON.stringify(st)), comp = 0;
    if(window.CompressionStream){ raw = await viaStream(raw, CompressionStream); comp = 1; }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name:"AES-GCM", iv }, cloud.aesKey, raw));
    const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
    return { datos: b64e(out), comp };
  }
  async function unpackState(datos, comp){
    const u = b64d(datos);
    let raw = new Uint8Array(await crypto.subtle.decrypt({ name:"AES-GCM", iv:u.subarray(0,12) }, cloud.aesKey, u.subarray(12)));
    if(comp) raw = await viaStream(raw, DecompressionStream);
    return JSON.parse(td.decode(raw));
  }

  function setStatus(s, msg){
    cloud.status = s; cloud.msg = msg || "";
    if(typeof updateAccountChip === "function") updateAccountChip();
  }
  function cloudPushSoon(delay){
    if(!cloud.user) return;
    clearTimeout(cloud.timer);
    cloud.timer = setTimeout(() => cloudSync(), delay === undefined ? 1500 : delay);
  }
  /* ---- escritura con permiso encadenado ---- */
  async function cloudWrite(ref, docId, prev, body, isMain){
    const data = Object.assign({}, body);
    if(isMain){
      // las credenciales del documento (clave, llavero, recuperación) nunca se pisan desde un dispositivo: se conservan las de la nube
      data.usuario = cloud.user;
      data.sal = prev && prev.sal ? prev.sal : cloud.sal;
      data.verificador = prev && prev.verificador ? prev.verificador : cloud.verifier;
      ["kp","kr","sr"].forEach(k => { const v = prev ? prev[k] : cloud[k]; if(v) data[k] = v; });
    }
    if(cloud.wkey){
      const upgrade = !prev || prev.sello === undefined;
      const seq = upgrade ? 0 : (prev.seq || 0) + 1;
      data.seq = seq;
      data.sello = await selloDe(docId, seq + 1);
      if(!upgrade) data.permiso = await permisoDe(docId, seq);
    } else if(prev && prev.sello !== undefined){
      throw new Error("Cierra sesión y vuelve a entrar para seguir sincronizando (tu cuenta ahora tiene protección extra).");
    }
    await cloud.fs.setDoc(ref, data);
    if(isMain) cloud.hasRec = !!data.kr;
  }
  const emptyState = st => !(st.songs || []).length && !(st.folders || []).length && !(st.spaces || []).length && !(st.tombs || []).length;
  function nbReadStored(id){
    try{
      const raw = kvGet(nbStateKey(id)); if(!raw) return null;
      const o = JSON.parse(raw);
      return { v:3, songs:o.songs || [], folders:o.folders || [], spaces:o.spaces || [], tombs:o.tombs || [], meta:o.meta || {} };
    }catch(e){ return null; }
  }
  function nbWriteStored(id, st){ try{ kvSet(nbStateKey(id), JSON.stringify(st)); }catch(e){ console.warn("No se pudo guardar", e); } }

  // Sincroniza UN cuaderno (el principal vive en cuadernos/{usuario}; los demás en cuadernos/{usuario}/libros/{id})
  async function syncNotebook(id, replace){
    const { doc, getDoc } = cloud.fs;
    const isMain = id === NB_MAIN;
    const ref = isMain ? doc(cloud.db, FB_COLLECTION, cloud.user) : doc(cloud.db, FB_COLLECTION, cloud.user, "libros", id);
    const docId = isMain ? "u:" + cloud.user : "l:" + cloud.user + ":" + id;
    const snap = await getDoc(ref);
    const active = id === nbActive;
    const local = active ? currentState() : nbReadStored(id);
    let remote = null, merged = local;
    const d = snap.exists() ? snap.data() : null;
    if(d){
      if(isMain && d.verificador !== cloud.verifier) throw new Error("Tu clave se cambió en otro dispositivo. Cierra sesión y vuelve a entrar con la clave nueva.");
      if(isMain) cloud.hasRec = !!d.kr;
      if(!replace || !local){
        try{ remote = await unpackState(d.datos, d.comp); }
        catch(e){ throw new Error("No pude leer el cuaderno de la nube (datos dañados). Puedes reemplazarlo con lo de este dispositivo desde tu cuenta."); }
        if(!local) merged = remote;
        else if(replace) merged = local;
        else merged = (isMain ? isPristine(local) : emptyState(local)) ? remote : mergeStates(local, remote);
      }
    }
    if(!merged) return;
    if(!local || canon(merged) !== canon(local)){
      if(active){ applyState(merged); refreshAfterSync(); }
      else {
        nbWriteStored(id, merged);
        if(isMain){ mainMeta = merged.meta || {}; applyChordsPref(); if(typeof updateAccountChip === "function") updateAccountChip(); }
      }
    }
    if(replace || !remote || canon(merged) !== canon(remote)){
      const pk = await packState(merged);
      if(pk.datos.length > 880000) throw new Error("Un cuaderno es demasiado grande para la nube (límite ~1 MB).");
      await cloudWrite(ref, docId, d, { datos:pk.datos, comp:pk.comp, version:3, actualizado:Date.now() }, isMain);
    }
    cloud.dirty.delete(id);
  }

  // Índice de cuadernos (nombres, íconos, papelera): documento cifrado «indice»
  const idxData = () => ({ v:1, main:nbx.main, items:nbx.items });
  const idxCanon = o => JSON.stringify({ m:o.main, i:[...o.items].sort((x, y) => x.id < y.id ? -1 : 1) });
  function idxMerge(a, b){
    const m = new Map();
    [...a.items, ...b.items].forEach(it => { const p = m.get(it.id); if(!p || (it.updatedAt || 0) > (p.updatedAt || 0)) m.set(it.id, it); });
    const limit = Date.now() - 60*DAY_MS;
    return { v:1, main: ((b.main && b.main.updatedAt) || 0) > ((a.main && a.main.updatedAt) || 0) ? b.main : a.main,
             items:[...m.values()].filter(it => !it.purged || (it.updatedAt || 0) > limit) };
  }
  async function syncIndex(replace){
    const { doc, getDoc } = cloud.fs;
    const ref = doc(cloud.db, FB_COLLECTION, cloud.user, "libros", "indice");
    const docId = "l:" + cloud.user + ":indice";
    const snap = await getDoc(ref);
    const d = snap.exists() ? snap.data() : null;
    let remote = null, merged = idxData();
    if(d && !replace){
      try{ remote = await unpackState(d.datos, d.comp); }catch(e){ throw new Error("No pude leer tus cuadernos de la nube."); }
      merged = idxMerge(idxData(), remote);
    }
    if(idxCanon(merged) !== idxCanon(idxData())){
      nbx.main = merged.main; nbx.items = merged.items;
      if(nbx.items.some(x => !x.purged)) nbx.unlocked = true;
      nbSaveIdx();
    }
    if(nbx.items.some(x => !x.purged) && !nbx.unlocked){ nbx.unlocked = true; nbSaveIdx(); }
    const used = nbx.items.length || nbx.main.updatedAt;
    if(used && (replace || !remote || idxCanon(merged) !== idxCanon(remote))){
      const pk = await packState(merged);
      await cloudWrite(ref, docId, d, { datos:pk.datos, comp:pk.comp, version:1, actualizado:Date.now() }, false);
    }
    cloud.dirty.delete("idx");
  }

  async function cloudSync(opts){
    if(!cloud.user) return;
    if(cloud.busy){ cloud.again = true; if(opts && (opts.all || opts.replace)) cloud.againAll = true; return; }
    cloud.busy = true; setStatus("sync");
    const replace = !!(opts && opts.replace);
    const all = replace || !!(opts && opts.all) || cloud.needAll;
    try{
      if(!navigator.onLine) throw new Error("Sin conexión");
      await fbLoad();
      for(let attempt = 0; ; attempt++){
        try{
          if(all || nbActive === NB_MAIN || cloud.dirty.has(NB_MAIN)) await syncNotebook(NB_MAIN, replace);
          if(cloud.wkey && (all || nbx.unlocked || cloud.dirty.has("idx"))){
            await syncIndex(replace);
            const ids = new Set(cloud.dirty); ids.delete(NB_MAIN); ids.delete("idx");
            if(nbActive !== NB_MAIN) ids.add(nbActive);
            if(all) nbx.items.forEach(x => { if(!x.purged) ids.add(x.id); });
            for(const id of ids){
              if(id === "idx") continue;
              const it = nbx.items.find(x => x.id === id);
              if(!it || it.purged) continue;
              await syncNotebook(id, replace);
            }
            await nbAfterSync();
          }
          break;
        }catch(e){
          // otro dispositivo escribió justo antes: se vuelve a leer y se intenta de nuevo una vez
          if(attempt === 0 && e && e.code === "permission-denied"){ await new Promise(r => setTimeout(r, 400)); continue; }
          throw e;
        }
      }
      cloud.needAll = false;
      cloud.lastSync = Date.now();
      setStatus("ok");
    }catch(e){
      console.warn("Sync", e);
      const off = !navigator.onLine || /offline|network|unavailable|Failed to fetch/i.test(String(e && e.message));
      setStatus(off ? "offline" : "error", off ? "Sin conexión; se sincronizará al volver." : (e && e.code === "permission-denied" ? "La nube rechazó el cambio (otro dispositivo lo modificó a la vez). Toca «Sincronizar ahora»." : (e && e.message) || String(e)));
    }finally{
      cloud.busy = false;
      if(cloud.again){ const aa = cloud.againAll; cloud.again = false; cloud.againAll = false; if(aa) cloud.needAll = true; cloudPushSoon(300); }
    }
  }
  function refreshAfterSync(){
    applyChordsPref();
    if(loc.type === "space" && !spaces.find(s => s.id === loc.id)) loc = { type:"folder", id:null };
    if(loc.type === "folder" && loc.id && !folderById(loc.id)) loc = { type:"folder", id:null };
    if(activeId === null && typeof renderHome === "function") renderHome(false);
  }

  function normUser(u){ return (u || "").trim().toLowerCase(); }
  function lockInfo(u){
    try{ const o = JSON.parse(localStorage.getItem(LOCK_KEY)) || {}; return o[u] || { n:0, until:0 }; }catch(e){ return { n:0, until:0 }; }
  }
  function setLock(u, v){
    try{
      const o = JSON.parse(localStorage.getItem(LOCK_KEY)) || {};
      if(v) o[u] = v; else delete o[u];
      localStorage.setItem(LOCK_KEY, JSON.stringify(o));
    }catch(e){}
  }
  async function startSession(user, salB64, verifier, keyBytes, wBytes, remember){
    cloud.user = user; cloud.sal = salB64; cloud.verifier = verifier;
    cloud.keyB64 = b64e(keyBytes);
    cloud.aesKey = await aesFrom(keyBytes);
    cloud.wB64 = b64e(wBytes); cloud.wkey = await hmacFrom(wBytes); cloud.needAll = true;
    const payload = JSON.stringify({ u:user, s:salB64, v:verifier, k:cloud.keyB64, w:cloud.wB64 });
    try{
      localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY);
      (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, payload);
    }catch(e){}
  }
  async function restoreSession(){
    let raw = null;
    try{ raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY); }catch(e){}
    if(!raw) return;
    try{
      const o = JSON.parse(raw);
      cloud.user = o.u; cloud.sal = o.s; cloud.verifier = o.v; cloud.keyB64 = o.k;
      cloud.aesKey = await aesFrom(b64d(o.k));
      if(o.w){ cloud.wB64 = o.w; cloud.wkey = await hmacFrom(b64d(o.w)); }
      cloud.needAll = true;
      setStatus("sync");
      cloudSync();
    }catch(e){ endSession(false); }
  }
  function endSession(wipe, dropBooks){
    clearTimeout(cloud.timer);
    if(typeof BK !== "undefined" && BK) clearTimeout(BK.timer);
    cloud.user = null; cloud.aesKey = null; cloud.keyB64 = null; cloud.sal = null; cloud.verifier = null;
    cloud.wkey = null; cloud.wB64 = null; cloud.dirty.clear(); cloud.kp = cloud.kr = cloud.sr = null; cloud.hasRec = true;
    try{ localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); }catch(e){}
    const wasOther = nbActive !== NB_MAIN;
    if(wasOther){
      writeLocal();
      nbActive = NB_MAIN; nbx.active = NB_MAIN; mainMeta = null; nbSaveIdx();
      if(typeof BK !== "undefined" && BK){ BK.lastData = ""; BK.last = 0; }
      loadState(); applyChordsPref(); loc = { type:"folder", id:null };
      filt.fav = false; filt.tag = null; filt.key = null;
      if(el && el.searchInput) el.searchInput.value = "";
    }
    if(wipe){
      try{
        kvDel(STATE_KEY); localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(SEEDED_KEY);
        nbx.items.forEach(x => kvDel(nbStateKey(x.id)));
        localStorage.removeItem(NB_KEY);
      }catch(e){}
      nbx.items = []; nbx.unlocked = false; nbx.active = NB_MAIN; nbx.main = { name:"Mi cuaderno", icon:"house", c:7, updatedAt:0 };
      songs = []; folders = []; spaces = []; tombs = []; meta = {};
      if(typeof BK !== "undefined" && BK){ BK.lastData = ""; BK.last = 0; }
      loadState();
      applyChordsPref();
      loc = { type:"folder", id:null };
      filt.fav = false; filt.tag = null; filt.key = null;
      if(el && el.searchInput) el.searchInput.value = "";
    }
    if(dropBooks && !wipe){
      // «Cerrar sesión»: los cuadernos extra son de la cuenta (siguen en la nube) y no deben pasar a quien inicie sesión después en este equipo
      try{ nbx.items.forEach(x => kvDel(nbStateKey(x.id))); }catch(e){}
      nbx.items = []; nbx.unlocked = false; nbx.active = NB_MAIN; nbx.main = { name:"Mi cuaderno", icon:"house", c:7, updatedAt:0 };
      nbSaveIdx();
    }
    if(wasOther || wipe){
      document.documentElement.style.removeProperty("--accent");
      document.documentElement.style.removeProperty("--accent-soft");
      if(activeId !== null && typeof goHome === "function") goHome();
      else if(typeof renderHome === "function") renderHome(true);
      if(typeof updateTrashBadge === "function") updateTrashBadge();
    }
    if(typeof updateAccountChip === "function") updateAccountChip();
    if(typeof nbUpdateUI === "function") nbUpdateUI();
    setStatus("off");
  }
  async function authSubmit(mode, usuarioRaw, clave, remember, chords, avatar){
    const usuario = normUser(usuarioRaw);
    if(!/^[a-z0-9._-]{3,24}$/.test(usuario)) throw new Error("El usuario debe tener 3 a 24 caracteres: letras, números, punto, guion o guion bajo.");
    if((clave || "").length < 6) throw new Error("La clave debe tener al menos 6 caracteres.");
    if(mode === "create" && chords !== true && chords !== false) throw new Error("Elige si quieres ver los acordes o solo la letra.");
    if(mode === "create" && !avById(avatar)) throw new Error("Elige tu avatar.");
    const li = lockInfo(usuario);
    if(li.until > Date.now()) throw new Error("Demasiados intentos. Espera " + Math.ceil((li.until - Date.now())/60000) + " min.");
    if(!window.crypto || !crypto.subtle) throw new Error("Este navegador/contexto no permite cifrado. Abre la página con Live Server o desde https.");
    await fbLoad();
    const { doc, getDoc } = cloud.fs;
    const snap = await getDoc(doc(cloud.db, FB_COLLECTION, usuario));
    if(mode === "login"){
      if(!snap.exists()) throw new Error("Esa cuenta no existe. Usa «Crear cuenta».");
      const d = snap.data();
      const bits = await kdf(clave, b64d(d.sal));
      const ver = b64e(bits.slice(0, 32));
      if(ver !== d.verificador){
        const n = li.n + 1;
        setLock(usuario, n >= MAX_FAILS ? { n:0, until: Date.now() + LOCK_MS } : { n, until:0 });
        throw new Error("Usuario o clave incorrectos.");
      }
      setLock(usuario, null);
      let dek = bits.slice(32, 64), wk = bits.slice(64, 96);
      if(d.kp){   // cuentas con llavero: las claves de datos están envueltas con la clave
        try{ const b = await unwrapBundle(d.kp, bits.slice(32, 64)); dek = b.slice(0, 32); wk = b.slice(32, 64); }
        catch(e){ throw new Error("No pude abrir tu cuenta (datos dañados). Prueba con tu clave de recuperación."); }
      }
      await startSession(usuario, d.sal, ver, dek, wk, remember);
      cloud.hasRec = !!d.kr;
      if(!d.kr) acc.suggestRec = true;
    } else {
      if(snap.exists()) throw new Error("Ese usuario ya existe. Elige otro o inicia sesión.");
      const salU8 = crypto.getRandomValues(new Uint8Array(16));
      const bits = await kdf(clave, salU8);
      const bundle = crypto.getRandomValues(new Uint8Array(64));
      const code = newRecCode(), srU8 = crypto.getRandomValues(new Uint8Array(16));
      const kp = await wrapBundle(bundle, bits.slice(32, 64));
      const kr = await wrapBundle(bundle, await pbk(normRec(code), srU8, 256));
      await startSession(usuario, b64e(salU8), b64e(bits.slice(0, 32)), bundle.slice(0, 32), bundle.slice(32, 64), remember);
      cloud.kp = kp; cloud.kr = kr; cloud.sr = b64e(srU8); cloud.hasRec = true;
      acc.newCode = code;
      meta.prefs = { chords, avatar, at: Date.now() };
      persist({ noSync:true });
      applyChordsPref();
    }
    await cloudSync();
    if(cloud.status === "error") throw new Error(cloud.msg || "No se pudo sincronizar.");
  }

  /* ---------------- cambiar clave / recuperación ---------------- */
  function saveSessionPayload(){
    const payload = JSON.stringify({ u:cloud.user, s:cloud.sal, v:cloud.verifier, k:cloud.keyB64, w:cloud.wB64 });
    try{
      if(localStorage.getItem(SESSION_KEY) !== null) localStorage.setItem(SESSION_KEY, payload);
      else sessionStorage.setItem(SESSION_KEY, payload);
    }catch(e){}
  }
  // reescribe sal / verificador / llavero del documento principal usando el permiso encadenado
  async function writeCreds(patch){
    if(!cloud.user || !cloud.wkey) throw new Error("Cierra sesión y vuelve a entrar para usar esta opción.");
    if(!navigator.onLine) throw new Error("Necesitas conexión a internet para esto.");
    let n = 0; while(cloud.busy && n++ < 60) await new Promise(r => setTimeout(r, 250));
    cloud.busy = true;
    try{
      await fbLoad();
      const { doc, getDoc, setDoc } = cloud.fs;
      const ref = doc(cloud.db, FB_COLLECTION, cloud.user), docId = "u:" + cloud.user;
      const snap = await getDoc(ref);
      if(!snap.exists()) throw new Error("No encontré tu cuenta en la nube.");
      const prev = snap.data();
      if(prev.sello === undefined) throw new Error("Primero toca «Sincronizar ahora» (tu cuenta necesita actualizarse) y vuelve a intentarlo.");
      if(prev.verificador !== cloud.verifier) throw new Error("Tu clave se cambió en otro dispositivo. Cierra sesión y vuelve a entrar.");
      const data = Object.assign({}, prev, patch, { actualizado:Date.now() });
      const seq = (prev.seq || 0) + 1;
      data.seq = seq; data.sello = await selloDe(docId, seq + 1); data.permiso = await permisoDe(docId, seq);
      await setDoc(ref, data);
    } finally {
      cloud.busy = false;
      if(cloud.again){ cloud.again = false; cloudPushSoon(300); }
    }
  }
  async function checkPassword(clave){
    const li = lockInfo(cloud.user);
    if(li.until > Date.now()) throw new Error("Demasiados intentos. Espera " + Math.ceil((li.until - Date.now())/60000) + " min.");
    const bits = await kdf(clave || "", b64d(cloud.sal));
    if(b64e(bits.slice(0, 32)) !== cloud.verifier){
      const k = li.n + 1;
      setLock(cloud.user, k >= MAX_FAILS ? { n:0, until: Date.now() + LOCK_MS } : { n:k, until:0 });
      throw new Error("La clave actual no es correcta.");
    }
    setLock(cloud.user, null);
  }
  const bundleNow = () => { const b = new Uint8Array(64); b.set(b64d(cloud.keyB64)); b.set(b64d(cloud.wB64), 32); return b; };
  async function changePassword(actual, nueva){
    if((nueva || "").length < 6) throw new Error("La clave nueva debe tener al menos 6 caracteres.");
    await checkPassword(actual);
    const salU8 = crypto.getRandomValues(new Uint8Array(16)), bits = await kdf(nueva, salU8);
    const kp = await wrapBundle(bundleNow(), bits.slice(32, 64));
    const sal = b64e(salU8), ver = b64e(bits.slice(0, 32));
    await writeCreds({ sal, verificador:ver, kp });
    cloud.sal = sal; cloud.verifier = ver; cloud.kp = kp; saveSessionPayload();
  }
  async function makeRecovery(actual){
    await checkPassword(actual);
    const code = newRecCode(), srU8 = crypto.getRandomValues(new Uint8Array(16));
    const kr = await wrapBundle(bundleNow(), await pbk(normRec(code), srU8, 256));
    await writeCreds({ kr, sr:b64e(srU8) });
    cloud.kr = kr; cloud.sr = b64e(srU8); cloud.hasRec = true;
    return code;
  }
  async function resetWithRecovery(usuarioRaw, codeRaw, nueva){
    const usuario = normUser(usuarioRaw), code = normRec(codeRaw);
    if(!usuario) throw new Error("Escribe tu usuario.");
    if(!recOk(code)) throw new Error("La clave de recuperación tiene 32 letras y números (sin O, I, 0 ni 1), en grupos de 4.");
    if((nueva || "").length < 6) throw new Error("La clave nueva debe tener al menos 6 caracteres.");
    const li = lockInfo(usuario);
    if(li.until > Date.now()) throw new Error("Demasiados intentos. Espera " + Math.ceil((li.until - Date.now())/60000) + " min.");
    if(!window.crypto || !crypto.subtle) throw new Error("Este navegador/contexto no permite cifrado.");
    await fbLoad();
    const { doc, getDoc } = cloud.fs;
    const snap = await getDoc(doc(cloud.db, FB_COLLECTION, usuario));
    if(!snap.exists()) throw new Error("Esa cuenta no existe.");
    const d = snap.data();
    if(!d.kr || !d.sr) throw new Error("Esta cuenta no tiene clave de recuperación. Sin ella no se puede restablecer la clave.");
    let bundle;
    try{ bundle = await unwrapBundle(d.kr, await pbk(code, b64d(d.sr), 256)); }
    catch(e){
      const k = li.n + 1;
      setLock(usuario, k >= MAX_FAILS ? { n:0, until: Date.now() + LOCK_MS } : { n:k, until:0 });
      throw new Error("Esa clave de recuperación no coincide con la cuenta.");
    }
    setLock(usuario, null);
    const salU8 = crypto.getRandomValues(new Uint8Array(16)), bits = await kdf(nueva, salU8);
    const kp = await wrapBundle(bundle, bits.slice(32, 64));
    const sal = b64e(salU8), ver = b64e(bits.slice(0, 32));
    await startSession(usuario, d.sal, d.verificador, bundle.slice(0, 32), bundle.slice(32, 64), true);
    try{
      await writeCreds({ sal, verificador:ver, kp });
    }catch(e){ endSession(false); throw e; }
    cloud.sal = sal; cloud.verifier = ver; cloud.kp = kp; cloud.kr = d.kr; cloud.sr = d.sr; cloud.hasRec = true; saveSessionPayload();
    await cloudSync();
  }

  /* ---------------- transposición de acordes ---------------- */
  const SHARPS = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
  const FLATS  = ["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"];
  const NOTE_RE = /^([A-G])(#|b)?/;

  function noteIndex(note){
    let n = SHARPS.indexOf(note);
    if(n === -1) n = FLATS.indexOf(note);
    return n;
  }
  // Acordes escritos en notación latina («Re/Fa#», «Sol», «Sib») → letras (D/F#, G, Bb). «Fadd9»/«Faug» son inglés y se respetan.
  function esToEn(chord){
    return String(chord).replace(/(^|\/)(Sol|Do|Re|Mi|Fa(?!dd|ug)|La|Si)/g, (m, p, n) => p + ES_ROOTS[n.toLowerCase()]);
  }
  function transposeChord(chord, shift){
    chord = esToEn(chord);
    if(!shift) return chord;
    return chord.split("/").map(part => transposeSingle(part, shift)).join("/");
  }
  function transposeSingle(part, shift){
    const m = part.match(NOTE_RE);
    if(!m) return part;
    const root = m[0];
    const rest = part.slice(root.length);
    const usesFlat = root.includes("b");
    const idx = noteIndex(root);
    if(idx === -1) return part;
    let newIdx = (idx + shift) % 12;
    if(newIdx < 0) newIdx += 12;
    const table = usesFlat ? FLATS : SHARPS;
    let out = table[newIdx];
    // nombres de uso común: Bb y Eb siempre; Ab en acordes mayores (G#m se queda como G#m)
    if(!usesFlat && (newIdx === 10 || newIdx === 3 || (newIdx === 8 && !/^m(?!aj)/.test(rest)))) out = FLATS[newIdx];
    return out + rest;
  }
  const NOTE_ES = { C:"Do", D:"Re", E:"Mi", F:"Fa", G:"Sol", A:"La", B:"Si" };
  function useLatin(){ try{ return localStorage.getItem("sonarium.notacion") === "latin"; }catch(e){ return false; } }
  function toNotation(ch){
    if(!useLatin() || !ch) return ch;
    return esToEn(ch).replace(/(^|\/)([A-G])/g, (m, p, n) => p + NOTE_ES[n]);
  }
  function shiftKeyLabel(key, shift){
    if(!key) return "";
    return toNotation(transposeChord(normChord(String(key).trim()), shift));
  }

  /* ---------------- parseo de letra con acordes ---------------- */
  function parseLine(line){
    const chords = [];
    let lyric = "";
    let i = 0;
    while(i < line.length){
      if(line[i] === "["){
        const end = line.indexOf("]", i);
        if(end !== -1){
          chords.push({ pos: lyric.length, text: line.slice(i+1, end) });
          i = end + 1;
          continue;
        }
      }
      lyric += line[i];
      i++;
    }
    return { chords, lyric };
  }
  function splitInlineDirectives(lines){
    const out = [], DIR = "\\{\\s*(?:soc|eoc|start_of_chorus|end_of_chorus)\\s*(?::[^}]*)?\\}";
    const reHead = new RegExp("^\\s*(" + DIR + ")\\s*", "i"), reTail = new RegExp("\\s*(" + DIR + ")\\s*$", "i");
    lines.forEach(l => {
      if(/^\s*\{[^}]*\}\s*$/.test(l)){ out.push(l); return; }
      let rest = l, m; const head = [], tail = [];
      while((m = reHead.exec(rest))){ head.push(m[1]); rest = rest.slice(m[0].length); }
      while((m = reTail.exec(rest))){ tail.unshift(m[1]); rest = rest.slice(0, m.index); }
      head.forEach(x => out.push(x));
      if(rest.trim() !== "" || !(head.length || tail.length)) out.push(rest);
      tail.forEach(x => out.push(x));
    });
    return out;
  }
  function renderSongBody(body, shift){
    const lines = splitInlineDirectives(body.split("\n"));
    const isDir = (ln) => /^\s*\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/i.exec(ln);
    const hasLyricAhead = (startIdx) => {
      for(let j = startIdx + 1; j < lines.length; j++){
        const raw = lines[j];
        if(isDir(raw)) break;
        if(raw.trim() === "") continue;
        if(parseLine(raw).lyric.trim() !== "") return true;
      }
      return false;
    };
    let html = "", inChorus = false;
    const closeChorus = () => { if(inChorus){ html += "</div>"; inChorus = false; } };
    lines.forEach((rawLine, idx) => {
      /* directivas ChordPro: {soc}…{eoc} = coro, {c: texto} = etiqueta; las demás se ocultan */
      const dm = isDir(rawLine);
      if(dm){
        const d = dm[1].toLowerCase(), arg = (dm[2] || "").trim();
        if(d === "soc" || d === "start_of_chorus"){
          closeChorus(); inChorus = true;
          html += '<div class="chorus">' + '<div class="sec-label">' + escapeHtml(arg || "Coro") + '</div>';
        } else if(d === "eoc" || d === "end_of_chorus"){
          closeChorus();
        } else if(d === "sov" || d === "start_of_verse" || d === "sob" || d === "start_of_bridge" || d === "c" || d === "comment" || d === "ci" || d === "comment_italic" || d === "cb" || d === "comment_box"){
          const lbl = arg || (/verse/.test(d) || d === "sov" ? "Estrofa" : (/bridge/.test(d) || d === "sob" ? "Puente" : ""));
          if(lbl){
            const inst = !hasLyricAhead(idx) ? " inst-only" : "";
            html += '<div class="sec-label solo' + inst + '">' + escapeHtml(lbl) + '</div>';
          }
        }
        return;
      }
      if(rawLine.trim() === ""){
        html += `<div class="song-line blank"></div>`;
        return;
      }
      const { chords, lyric } = parseLine(rawLine);
      let chordHtml = "";
      chords.forEach(c => {
        const shown = toNotation(transposeChord(normChord(c.text), shift));
        chordHtml += `<span class="chord-tag" data-ch="${escapeHtml(transposeChord(normChord(c.text), shift)).replace(/"/g, "&quot;")}" style="left:calc(${c.pos}ch / 0.875);">${escapeHtml(shown)}</span>`;
      });
      const chordsOnly = chords.length > 0 && lyric.trim() === "";
      const lyricClass = lyric.trim() === "" ? "lyric-text faded" : "lyric-text";
      html += `<div class="song-line${chords.length ? "" : " nc"}${chordsOnly ? " chords-only" : ""}">${chordHtml}<span class="${lyricClass}">${escapeHtml(lyric) || "&nbsp;"}</span></div>`;
    });
    closeChorus();
    return html;
  }
  function escapeHtml(str){
    return String(str == null ? "" : str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  }
  function safeColor(c, fb){
    return /^#[0-9a-f]{6}$/i.test(String(c || "")) ? String(c) : (fb || PALETTE[0].hex);
  }
  function hexToRgba(hex, alpha){
    const h = safeColor(hex).replace('#','');
    const r = parseInt(h.substring(0,2),16);
    const g = parseInt(h.substring(2,4),16);
    const b = parseInt(h.substring(4,6),16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
  function daysLeft(trashedAt){
    const remainMs = TRASH_DAYS*DAY_MS - (Date.now() - trashedAt);
    return Math.max(0, Math.ceil(remainMs / DAY_MS));
  }

  /* ---------------- refs DOM ---------------- */
  const el = {
    homeScreen: document.getElementById("homeScreen"),
    songScreen: document.getElementById("songScreen"),
    songGrid: document.getElementById("songGrid"),
    searchInput: document.getElementById("searchInput"),
    songTitle: document.getElementById("songTitle"),
    songArtist: document.getElementById("songArtist"),
    keyLabel: document.getElementById("keyLabel"),
    songRender: document.getElementById("songRender"),
    lyricsArea: document.getElementById("lyricsArea"),
    scrollDock: document.getElementById("scrollDock"),
    playBtn: document.getElementById("playBtn"),
    speedRange: document.getElementById("speedRange"),
    modalVeil: document.getElementById("modalVeil"),
    modalTitle: document.getElementById("modalTitle"),
    fieldTitle: document.getElementById("fieldTitle"),
    fieldArtist: document.getElementById("fieldArtist"),
    fieldKey: document.getElementById("fieldKey"),
    fieldBody: document.getElementById("fieldBody"),
    swatches: document.getElementById("swatches"),
    confirmVeil: document.getElementById("confirmVeil"),
    confirmText: document.getElementById("confirmText"),
    trashVeil: document.getElementById("trashVeil"),
    trashList: document.getElementById("trashList"),
    trashBadge: document.getElementById("trashBadge"),
    accentBlob: document.getElementById("accentBlob"),
    crumbs: document.getElementById("crumbs"),
    spacesStrip: document.getElementById("spacesStrip"),
  };

  /* ---------------- swatches del modal ---------------- */
  function buildSwatches(){
    el.swatches.innerHTML = "";
    PALETTE.forEach(c => {
      const s = document.createElement("button");
      s.type = "button";
      s.className = "swatch" + (c.hex === selectedColor ? " selected" : "");
      s.style.background = c.hex;
      s.title = c.name;
      s.setAttribute("aria-label", "Color " + c.name);
      s.setAttribute("aria-pressed", String(c.hex === selectedColor));
      s.addEventListener("click", () => {
        selectedColor = c.hex; buildSwatches();
        const again = [...el.swatches.querySelectorAll("button.swatch")].find(b => b.title === c.name);
        if(again) again.focus();   // el foco no se pierde al reconstruir los colores
      });
      el.swatches.appendChild(s);
    });
    const customWrap = document.createElement("label");
    customWrap.className = "swatch custom-swatch";
    const isCustom = !PALETTE.some(c => c.hex === selectedColor);
    if(isCustom){ customWrap.style.background = selectedColor; customWrap.classList.add("selected"); customWrap.textContent = ""; }
    else customWrap.textContent = "+";
    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.setAttribute("aria-label", "Elegir un color personalizado");
    colorInput.value = selectedColor;
    colorInput.style.opacity = 0;
    colorInput.style.position = "absolute";
    colorInput.style.width = "1px";
    colorInput.style.height = "1px";
    colorInput.addEventListener("input", (e) => {
      selectedColor = safeColor(e.target.value);
      el.swatches.querySelectorAll("button.swatch").forEach(b => {
        b.classList.remove("selected");
        b.setAttribute("aria-pressed", "false");
      });
      customWrap.style.background = selectedColor;
      customWrap.classList.add("selected");
      const txt = customWrap.firstChild;
      if(txt && txt.nodeType === 3) txt.nodeValue = "";
    });
    customWrap.appendChild(colorInput);
    el.swatches.appendChild(customWrap);
  }

  /* ---------------- util de tiempo ---------------- */
  function fmtLeft(ms){
    if(ms <= 0) return "vencido";
    const m = Math.floor(ms/60000), h = Math.floor(m/60), d = Math.floor(h/24);
    if(h >= 48) return d + " días";
    if(h >= 1) return h + " h " + String(m % 60).padStart(2,"0") + " min";
    return Math.max(1, m) + " min";
  }
  function fmtDate(ts){
    return new Date(ts).toLocaleString("es-CO", { weekday:"short", day:"numeric", month:"short", hour:"numeric", minute:"2-digit" });
  }
  function attr(s){ return escapeHtml(String(s)).replace(/"/g, "&quot;"); }
  function toast(msg){
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2400);
  }

  /* ---------------- render HOME (explorador) ---------------- */
  const FOLDER_SVG = '<svg viewBox="0 0 34 28" aria-hidden="true"><path d="M2 5a3 3 0 0 1 3-3h9l4 4h11a3 3 0 0 1 3 3v15a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  function renderCrumbs(){
    const q = el.searchInput.value.trim();
    const sep = '<span class="sep">›</span>';
    const parts = [];
    const atRoot = loc.type === "folder" && !loc.id && !q && !filterActive();
    const rootName = escapeHtml(activeNbLabel() || "Cuaderno");
    parts.push(atRoot ? '<span class="crumb current">🏠 ' + rootName + '</span>'
                      : '<button class="crumb" data-crumb="">🏠 ' + rootName + '</button>');
    if(q || filterActive()){
      const lbl = q ? 'Resultados de «' + escapeHtml(q) + '»' : (filt.fav ? "★ Favoritas" : (filt.key && !filt.tag ? "Tono " + escapeHtml(filt.key) : "Etiqueta")) + (filt.key && (filt.fav || filt.tag) ? " · Tono " + escapeHtml(filt.key) : "") + (filt.tag ? ' #' + escapeHtml((songs.map(tagsOf).flat().find(t => tagKey(t) === filt.tag)) || filt.tag) : "");
      parts.push(sep, '<span class="crumb current">' + lbl + '</span>');
    } else if(loc.type === "space"){
      const sp = spaces.find(s => s.id === loc.id);
      parts.push(sep, '<span class="crumb current">⏱ ' + escapeHtml(sp ? sp.name : "Espacio") + '</span>');
    } else if(loc.id){
      const path = folderPath(loc.id);
      path.forEach((f, i) => {
        parts.push(sep, i === path.length - 1
          ? '<span class="crumb current">' + escapeHtml(f.name) + '</span>'
          : '<button class="crumb" data-crumb="' + attr(f.id) + '">' + escapeHtml(f.name) + '</button>');
      });
    }
    el.crumbs.innerHTML = parts.join("");
  }

  // Subtítulo: bienvenida las primeras 2 visitas; después, contadores (los que valen 0 no se muestran).
  function renderSub(){
    const p = document.getElementById("homeSub");
    if(!p) return;
    if(visits <= 2){
      p.innerHTML = '<span>Bienvenido a <strong>Sonarium</strong>. Elige una canción o crea una nueva.</span>';
      return;
    }
    const nS = songs.filter(s => !s.trashedAt).length, nF = folders.length, nE = spaces.length;
    const pl = (n, a, b) => n + " " + (n === 1 ? a : b);
    const parts = [];
    if(nS) parts.push(["var(--accent)", pl(nS, "canción", "canciones")]);
    if(nF) parts.push([PALETTE[1].hex, pl(nF, "carpeta", "carpetas")]);
    if(nE) parts.push([PALETTE[2].hex, pl(nE, "espacio", "espacios")]);
    p.innerHTML = parts.map(x => '<span class="stat" style="--c:' + x[0] + '"><i></i>' + x[1] + '</span>').join("");
  }

  function renderSpacesStrip(){
    const q = el.searchInput.value.trim();
    if(!spaces.length || q){ el.spacesStrip.innerHTML = ""; el.spacesStrip.style.display = "none"; return; }
    const now = Date.now();
    el.spacesStrip.style.display = "flex";
    el.spacesStrip.innerHTML = '<span class="strip-label">Espacios temporales</span>' +
      [...spaces].sort((a, b) => a.expiresAt - b.expiresAt).map(sp => {
        const n = (sp.songIds || []).filter(id => songs.some(s => s.id === id && !s.trashedAt)).length;
        const left = sp.expiresAt - now;
        return '<button class="space-chip' + (loc.type === "space" && loc.id === sp.id ? " active" : "") +
          (left < 3600000 ? " soon" : "") + '" data-space="' + attr(sp.id) + '">' +
          '<span class="sn">' + escapeHtml(sp.name) + '</span>' +
          '<span class="sl">' + n + ' · ' + fmtLeft(left) + '</span></button>';
      }).join("");
  }

  const HANDLE_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>';
  function songCardHtml(s, i, o){
    o = o || {};
    const color = safeColor(s.color);
    const acts = o.inSpace
      ? '<button data-act="unspace" class="d" title="Quitar del espacio">✕</button><button class="drag-handle" type="button" title="Arrastra para cambiar el orden" aria-label="Cambiar el orden">' + HANDLE_SVG + '</button>'
      : '<button data-act="fav" class="fav' + (s.fav ? ' on' : '') + '" title="' + (s.fav ? 'Quitar de favoritas' : 'Marcar como favorita') + '">' + (s.fav ? '★' : '☆') + '</button><button data-act="space" title="Agregar a un espacio temporal">⏱</button><button data-act="move" title="Mover a otra carpeta">📁</button><button data-act="del" class="d" title="Eliminar">✕</button>';
    const sub = (o.snippet ? '<div class="snip">' + o.snippet + '</div>' : "") + (o.path ? '<div class="path">' + escapeHtml(o.path) + '</div>' : "");
    return '<div class="card song-card"' + (o.inSpace ? '' : ' draggable="true"') + ' data-id="' + attr(s.id) + '" style="--i:' + Math.min(i, 14) +
      ';--c:' + color + ';color:' + color + ';border-color:' + hexToRgba(color, 0.35) + ';">' +
      '<span class="dot" style="background:' + color + ';"></span><div class="glow" style="background:' + color + ';"></div>' +
      '<div class="txt" data-nt><div class="t">' + (o.num ? '<span class="ord">' + o.num + '</span>' : "") + (s.fav ? '<span class="star" aria-label="Favorita">★</span>' : "") + escapeHtml(s.title) + '</div>' +
      '<div class="a">' + escapeHtml(artistLabel(s.artist)) + '</div>' + sub + '</div>' +
      '<div class="card-actions">' + acts + '</div></div>';
  }
  function folderCardHtml(f, i){
    const color = safeColor(f.color);
    const nSub = childFolders(f.id).length, nSongs = countSongsRec(f.id);
    const meta = (nSub ? nSub + (nSub === 1 ? " carpeta · " : " carpetas · ") : "") + nSongs + (nSongs === 1 ? " canción" : " canciones");
    return '<div class="card folder-card" draggable="true" data-folder="' + attr(f.id) + '" style="--i:' + Math.min(i, 14) +
      ';--c:' + color + ';color:' + color + ';border-color:' + hexToRgba(color, 0.32) + ';">' +
      '<span class="fico">' + FOLDER_SVG + '</span><div class="glow" style="background:' + color + ';"></div>' +
      '<div class="txt"><div class="t" data-nt>' + escapeHtml(f.name) + '</div><div class="a">' + meta + '</div></div>' +
      '<div class="card-actions"><button data-act="rename" title="Cambiar nombre">✎</button>' +
      '<button data-act="move" title="Mover a otra carpeta">📁</button>' +
      '<button data-act="del" class="d" title="Eliminar carpeta">✕</button></div></div>';
  }

  function spaceHeadHtml(sp){
    const left = sp.expiresAt - Date.now();
    const chips = SPACE_OPTIONS.filter(o => o.h <= 336).map(o =>
      '<button class="mini" data-ext="' + o.h + '">+ ' + o.label + '</button>').join("");
    return '<div class="space-head">' +
      '<div class="sh-top"><div><div class="sh-title" data-nt>⏱ ' + escapeHtml(sp.name) + '</div>' +
      '<div class="sh-sub">Vence en <strong>' + fmtLeft(left) + '</strong> · ' + fmtDate(sp.expiresAt).replace(/\.$/, "") +
      '. Al vencer solo se quita el espacio; las canciones se quedan en tu cuaderno.<br>Se tocan en este orden: arrastra <b>≡</b> para cambiarlo.</div></div>' +
      '<div class="sh-actions"><button class="glass-btn primary" data-sact="share">⇪ Compartir</button><button class="glass-btn" data-sact="add">+ Agregar canciones</button>' +
      '<button class="glass-btn" data-sact="edit">✎ Editar</button>' +
      '<button class="glass-btn danger" data-sact="del">Eliminar espacio</button></div></div>' +
      '<div class="sh-ext"><span>Extender el uso:</span>' + chips + '</div></div>';
  }

  const ICON_LIST = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  const ICON_GRID = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg>';
  function isListView(){
    let v = null;
    try{ v = localStorage.getItem("sonarium.vista"); }catch(e){}
    if(v === "list") return true;
    if(v === "grid") return false;
    return window.matchMedia && window.matchMedia("(max-width:640px)").matches;
  }
  function applyViewMode(){
    const list = isListView();
    el.songGrid.classList.toggle("list", list || (loc.type === "space" && !el.searchInput.value.trim()));
    ["viewBtn", "mobileView"].forEach(id => {
      const b = document.getElementById(id);
      if(b){ b.innerHTML = list ? ICON_GRID : ICON_LIST; b.title = list ? "Ver en cuadrícula" : "Ver en lista"; }
    });
  }
  /* ---------------- varios artistas en una canción ---------------- */
  // Se separan con coma, punto y coma, "y", "&", "/" o "feat.". Ej.: "Hermana Glenda y Jésed, Ana Gabriel"
  function splitArtists(str){
    const seen = new Set(), out = [];
    String(str || "").split(/\s*(?:[,;&\/]|\s+y\s+|\s+(?:feat|ft)\.?\s+)\s*/i).forEach(n => {
      n = n.trim(); if(!n) return;
      const k = n.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      if(!seen.has(k)){ seen.add(k); out.push(n); }
    });
    return out;
  }
  const artistKey = n => n.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  function artistLabel(str){ const a = splitArtists(str); return a.length > 1 ? a.join(" · ") : (str || ""); }
  // Orden por artista: la canción aparece bajo cada uno de sus artistas, con un rótulo por grupo.
  function songsHtml(list, i0, optsFn){
    const sorted = sortSongs(list);
    let i = i0, html = "";
    if(getSort() !== "artista"){
      sorted.forEach(s => { html += songCardHtml(s, i++, optsFn ? optsFn(s) : undefined); });
      return html;
    }
    const groups = new Map(), none = [];
    sorted.forEach(s => {
      const names = splitArtists(s.artist);
      if(!names.length){ none.push(s); return; }
      names.forEach(n => {
        const k = artistKey(n);
        if(!groups.has(k)) groups.set(k, { name:n, songs:[] });
        groups.get(k).songs.push(s);
      });
    });
    const col = (a, b) => a.localeCompare(b, "es", { sensitivity:"base" });
    const ordered = [...groups.values()].sort((a, b) => col(a.name, b.name));
    if(none.length) ordered.push({ name:"Sin artista", songs:none, none:true });
    ordered.forEach(g => {
      html += '<div class="artist-head' + (g.none ? ' none' : '') + '"><span>' + escapeHtml(g.name) + '</span><i>' + g.songs.length + '</i></div>';
      g.songs.forEach(s => { html += songCardHtml(s, i++, optsFn ? optsFn(s) : undefined); });
    });
    return html;
  }
  // Resultados de búsqueda por secciones: coincide con el título → con el artista (o etiquetas) → con la letra
  function searchSectionsHtml(list, i0, q, optsFn){
    const words = searchWords(q);
    const secs = [["Por título", []], ["Por artista", []], ["En la letra", []]];
    list.forEach(sg => {
      const c = searchIndex(sg);
      if(words.every(w => c.title.includes(w))) secs[0][1].push(sg);
      else if(words.every(w => c.artist.includes(w) || c.head.includes(w))) secs[1][1].push(sg);
      else secs[2][1].push(sg);
    });
    let i = i0, html = "";
    secs.forEach(([name, arr]) => {
      if(!arr.length) return;
      html += '<div class="artist-head search-head"><span>' + name + '</span><i>' + arr.length + '</i></div>';
      sortSongs(arr).forEach(sg => { html += songCardHtml(sg, i++, optsFn ? optsFn(sg) : undefined); });
    });
    return html;
  }
  const SORT_KEY = "sonarium.orden";
  function getSort(){ try{ const v = localStorage.getItem(SORT_KEY); return (v === "alfa" || v === "artista") ? v : "recientes"; }catch(e){ return "recientes"; } }
  function sortSongs(list){
    const mode = getSort(), out = [...list];
    const col = (a, b) => (a || "").localeCompare(b || "", "es", { sensitivity:"base" });
    if(mode === "alfa") out.sort((a, b) => col(a.title, b.title));
    else if(mode === "artista") out.sort((a, b) => {
      const ea = !(a.artist || "").trim(), eb = !(b.artist || "").trim();
      if(ea !== eb) return ea ? 1 : -1;
      return col(a.artist, b.artist) || col(a.title, b.title);
    });
    else out.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return out;
  }
  function renderHome(animate){
    purgeExpiredSpaces();
    document.getElementById("sortSel").value = getSort();
    applyViewMode();
    const q = el.searchInput.value.trim().toLowerCase();
    renderCrumbs();
    renderFilterRow();
    renderSub();
    renderSpacesStrip();
    let html = "", i = 0;

    if(q || filterActive()){
      const fl = filterActive() ? [] : folders.filter(f => searchWords(q).every(w => nrm(f.name).includes(w)));
      const sl = activeSongs(q);
      fl.forEach(f => { html += folderCardHtml(f, i++); });
      const opts = s => ({ path: pathLabel(effFolder(s)), snippet: snippetFor(s, q) });
      html += q ? searchSectionsHtml(sl, i, q, opts) : songsHtml(sl, i, opts);
      if(!fl.length && !sl.length) html = '<div class="empty-hint">' + (filterActive() ? 'Ninguna canción coincide con ese filtro todavía.' : 'No hay carpetas ni canciones que coincidan con tu búsqueda.') + '</div>';
    } else if(loc.type === "space"){
      const sp = spaces.find(s => s.id === loc.id);
      if(!sp){ loc = { type:"folder", id:null }; return renderHome(animate); }
      html += spaceHeadHtml(sp);
      const list = (sp.songIds || []).map(id => songs.find(s => s.id === id && !s.trashedAt)).filter(Boolean);
      list.forEach((s, k) => { html += songCardHtml(s, i++, { inSpace:true, num:k + 1, path: pathLabel(effFolder(s)) }); });
      if(!list.length) html += '<div class="empty-hint">Este espacio está vacío. Usa «Agregar canciones», o toca ⏱ en cualquier canción, o arrástrala hasta el espacio.</div>';
    } else {
      if(!loc.id && !songs.some(s => !s.trashedAt && !SEED_SONG_IDS.includes(s.id))) html += startCardHtml();
      html += '<div class="card add-card" id="addCard"><div class="plus">+</div><div>Nueva canción</div></div>';
      childFolders(loc.id).forEach(f => { html += folderCardHtml(f, i++); });
      html += songsHtml(songs.filter(s => !s.trashedAt && effFolder(s) === (loc.id || null)), i);
      if(loc.id && !childFolders(loc.id).length && !songs.some(s => !s.trashedAt && effFolder(s) === loc.id)){
        html += '<div class="empty-hint">Esta carpeta está vacía. Crea una canción aquí o arrastra canciones desde otra carpeta.</div>';
      }
    }
    if(!q && loc.type !== "space") html += quoteHtml();
    // Si el HTML es idéntico al anterior (p. ej. al volver de una canción sin cambios) no se reconstruyen
    // cientos de tarjetas: ahorra el congelamiento justo antes de la animación de regreso.
    const same = el.songGrid.__html === html && el.songGrid.childElementCount > 0;
    if(!same){ el.songGrid.innerHTML = html; el.songGrid.__html = html; }
    if(same){
      /* sin cambios: se deja el DOM tal cual */
    } else if(animate){
      el.songGrid.classList.remove("enter"); void el.songGrid.offsetWidth; el.songGrid.classList.add("enter");
    } else {
      el.songGrid.classList.remove("enter");
    }
    updateTrashBadge();
  }

  function updateTrashBadge(){
    const n = trashedSongs().length;
    if(n > 0){
      el.trashBadge.style.display = "flex";
      el.trashBadge.textContent = n;
    } else {
      el.trashBadge.style.display = "none";
    }
  }

  /* ---------------- navegación ---------------- */
  function goHome(){
    stopAutoScroll();
    activeId = null;
    songCtx = null;
    liveCapo = null;
    el.songScreen.style.display = "none";
    el.homeScreen.style.display = "flex";
    document.body.classList.remove("song-open");
    setReading(false);
    setAccent(null);
    renderHome(false);
  }
  function openFolder(id){
    loc = { type:"folder", id: id || null };
    el.searchInput.value = "";
    renderHome(true);
  }
  function openSpace(id){
    loc = { type:"space", id };
    el.searchInput.value = "";
    renderHome(true);
  }

  function openSong(id, ctx){
    if(ctx !== undefined) songCtx = ctx;
    activeId = id;
    const song = songs.find(s => s.id === id);
    if(!song) return goHome();
    semitoneShift = song.semi || 0;      // cada canción recuerda su tono
    liveCapo = null;                     // reinicia capo temporal de solo lectura
    el.homeScreen.style.display = "none";
    el.songScreen.style.display = "flex";
    document.body.classList.add("song-open");
    setReading(window.matchMedia && window.matchMedia("(orientation:landscape) and (max-height:620px)").matches);
    el.songTitle.textContent = song.title;
    (function(){
      const a = splitArtists(song.artist);
      if(a.length > 1) el.songArtist.innerHTML = a.map(n => '<span class="a-chip">' + escapeHtml(n) + '</span>').join("");
      else el.songArtist.textContent = song.artist || "";
    })();
    paintSongBody(song);
    el.lyricsArea.scrollTop = 0;
    if(el.songRender.hasAttribute("data-spdir")){
      el.songRender.classList.remove("song-in");
      requestAnimationFrame(() => el.songRender.classList.add("song-in"));
    } else {
      el.songRender.classList.remove("song-in");
    }
    setAccent(song.color);
    updateSpaceNav();
    updateFavBtn();
    renderSongTags(song);
    applyReadLockUI();
    stageSync();
  }
  function setAccent(hex){
    if(hex){
      document.documentElement.style.setProperty('--accent', hex);
      document.documentElement.style.setProperty('--accent-soft', hexToRgba(hex,0.35));
      el.accentBlob.style.background = hex;
      el.accentBlob.style.opacity = 0.4;
    } else {
      el.accentBlob.style.opacity = 0;
    }
  }

  function applyNotaBtn(){
    const b = document.getElementById("notaBtn");
    if(b){ b.textContent = useLatin() ? "DO" : "ABC"; b.title = useLatin() ? "Mostrar en cifrado americano (A B C)" : "Mostrar en Do Re Mi"; }
  }
  function refreshSongView(){
    const song = songs.find(s => s.id === activeId);
    if(!song) return;
    paintSongBody(song);
  }
  /* ---------------- bloqueo de edición / solo lectura (ensayo / misa) ---------------- */
  const READ_LOCK_KEY = "sonarium.soloLectura";
  let readLocked = false;
  try{ readLocked = localStorage.getItem(READ_LOCK_KEY) === "1"; }catch(e){}
  let liveCapo = null;
  function applyReadLockUI(){
    const on = !!readLocked;
    if(el.songScreen) el.songScreen.classList.toggle("read-lock", on);
    const lb = document.getElementById("lockBtn");
    if(lb){
      lb.textContent = on ? "🔒" : "🔓";
      lb.setAttribute("aria-pressed", on ? "true" : "false");
      lb.title = on ? "Solo lectura activo (toca para desbloquear edición)" : "Solo lectura: bloquear edición accidental";
      lb.classList.toggle("on", on);
    }
    ["editBtn", "deleteBtn", "moveBtn", "spaceBtn", "favBtn", "metroSave"].forEach(id => {
      const n = document.getElementById(id);
      if(n) n.setAttribute("aria-disabled", on ? "true" : "false");
    });
  }
  function setReadLock(on){
    readLocked = !!on;
    try{ localStorage.setItem(READ_LOCK_KEY, readLocked ? "1" : "0"); }catch(e){}
    let restored = false;
    if(!readLocked && activeId){
      const song = songs.find(s => s.id === activeId);
      if(song){
        const savedCapo = Math.max(0, Math.min(11, song.capo || 0));
        const savedSemi = song.semi || 0;
        restored = (liveCapo !== null && liveCapo !== savedCapo) || semitoneShift !== savedSemi;
        liveCapo = null;
        semitoneShift = savedSemi;
        paintSongBody(song);
      }
    }
    applyReadLockUI();
    toast(readLocked
      ? "Solo lectura activo · edición bloqueada"
      : (restored ? "Edición desbloqueada · tono guardado restaurado" : "Edición desbloqueada"));
  }
  function guardReadLock(){
    if(!readLocked) return false;
    toast("Modo solo lectura activo · toca 🔒 para desbloquear");
    return true;
  }
  // Con capo, las formas de los acordes bajan tantos semitonos como trastes; el tono real (keyLabel) no cambia.
  const capoOf = s => (liveCapo !== null && s && s.id === activeId) ? liveCapo : Math.max(0, Math.min(11, (s && s.capo) || 0));
  function paintSongBody(song){
    const capo = capoOf(song);
    el.keyLabel.textContent = shiftKeyLabel(song.key, semitoneShift) || "—";
    el.songRender.innerHTML = renderSongBody(song.body, semitoneShift - capo);
    const lab = document.getElementById("capoLabel");
    if(lab){
      const shape = song.key ? shiftKeyLabel(song.key, semitoneShift - capo) : "";
      lab.textContent = capo ? "Capo " + capo + (shape ? " · " + shape : "") : "Sin capo";
      document.getElementById("capoPill").title = capo ? "Capo en el traste " + capo + (shape ? ": tocas las formas de " + shape + " y suena en " + (shiftKeyLabel(song.key, semitoneShift)) : "") : "Capo (cejilla)";
      document.getElementById("capoPill").classList.toggle("on", capo > 0);
    }
    paintCapoTip(song);
    stageSync();
  }
  /* sugerencia de capo: busca el traste que deja la mayor parte de los acordes en formas abiertas y fáciles */
  const EASY_CH = /^(?:(?:C|D|E|G|A)(?:7|maj7|sus2|sus4|add9|2|4|9)?|(?:Am|Dm|Em)(?:7)?)$/;
  function capoPlan(song){
    const toks = []; const re = /\[([^\]]+)\]/g; let m;
    while((m = re.exec(song.body || ""))) toks.push(normChord(m[1]));
    if(toks.length < 3) return null;
    const semi = (song && song.id === activeId) ? semitoneShift : (song.semi || 0);
    const hard = (c) => { let n = 0; toks.forEach(t => { const sh = transposeChord(t, semi - c).split("/")[0]; if(!EASY_CH.test(sh)) n++; }); return n; };
    const cur = capoOf(song), curHard = hard(cur);
    let best = cur, bh = curHard;
    for(let c = 0; c <= 7; c++){ const h = hard(c); if(h < bh || (h === bh && c < best && best !== cur)){ best = c; bh = h; } }
    if(best === cur || bh >= curHard) return null;
    const uniq = [...new Set(toks.map(t => toNotation(transposeChord(t, semi - best)).split("/")[0]))].slice(0, 6);
    return { capo:best, shapes:uniq, hard:bh, was:curHard };
  }
  function paintCapoTip(song){
    const box = document.getElementById("capoTip"); if(!box) return;
    let plan = null; try{ plan = capoPlan(song); }catch(e){}
    if(!plan){ box.hidden = true; box.dataset.capo = ""; return; }
    box.hidden = false; box.dataset.capo = plan.capo;
    box.textContent = "💡 " + (plan.capo ? "Con capo " + plan.capo : "Sin capo") + " tocas más fácil (" + plan.shapes.join(" · ") + "). Toca para aplicar.";
  }
  document.getElementById("capoTip").addEventListener("click", () => {
    const song = songs.find(x => x.id === activeId), box = document.getElementById("capoTip");
    if(!song || box.dataset.capo === "") return;
    const n = parseInt(box.dataset.capo, 10) || 0;
    if(readLocked){
      liveCapo = n;
      paintSongBody(song);
      toast((n ? "Capo temporal en traste " + n : "Sin capo temporal") + " (solo lectura)");
      return;
    }
    if(n) song.capo = n; else delete song.capo;
    persist(); paintSongBody(song); toast(n ? "Capo en el traste " + n : "Capo quitado");
  });
  function updateTranspose(delta){
    const song = songs.find(s => s.id === activeId);
    if(!song) return;
    semitoneShift += delta;
    if(!readLocked){
      if(semitoneShift) song.semi = semitoneShift; else delete song.semi;
      persist();
    }
    paintSongBody(song);
  }
  function setCapo(delta){
    const song = songs.find(s => s.id === activeId);
    if(!song) return;
    const n = Math.max(0, Math.min(11, capoOf(song) + delta));
    if(n === capoOf(song)) return;
    if(readLocked){
      liveCapo = n;
    } else {
      if(n) song.capo = n; else delete song.capo;
      persist();
    }
    paintSongBody(song);
  }
  document.getElementById("capoDown").addEventListener("click", () => setCapo(-1));
  document.getElementById("capoUp").addEventListener("click", () => setCapo(1));
  const _lockBtn = document.getElementById("lockBtn");
  if(_lockBtn) _lockBtn.addEventListener("click", () => setReadLock(!readLocked));
  applyReadLockUI();

  /* ---------------- auto-scroll ---------------- */
  function startAutoScroll(){
    autoScroll.playing = true;
    autoScroll.lastTs = performance.now();
    autoScroll.pos = el.lyricsArea.scrollTop;
    el.playBtn.textContent = "❚❚";
    el.playBtn.classList.add("playing");
    requestAnimationFrame(step);
  }
  function stopAutoScroll(){
    autoScroll.playing = false;
    if(autoScroll.raf) cancelAnimationFrame(autoScroll.raf);
    el.playBtn.textContent = "▶";
    el.playBtn.classList.remove("playing");
  }
  function step(ts){
    if(!autoScroll.playing) return;
    const dt = Math.min(0.1, (ts - autoScroll.lastTs) / 1000);
    autoScroll.lastTs = ts;
    const pxPerSec = autoScroll.speed * 8;
    // si la persona movió la letra con el dedo/rueda, seguimos desde ahí; si no, acumulamos decimales
    if(Math.abs(el.lyricsArea.scrollTop - (autoScroll.pos || 0)) > 2) autoScroll.pos = el.lyricsArea.scrollTop;
    autoScroll.pos = (autoScroll.pos || 0) + pxPerSec * dt;
    el.lyricsArea.scrollTo({ top: autoScroll.pos, behavior: "instant" });
    if(el.lyricsArea.scrollTop + el.lyricsArea.clientHeight >= el.lyricsArea.scrollHeight - 2){
      stopAutoScroll();
      return;
    }
    autoScroll.raf = requestAnimationFrame(step);
  }

  /* ---------------- diálogos genéricos ---------------- */
  const dlg = { veil: null, resolve: null, hasInput: false };
  function askDialog(o){
    return new Promise(resolve => {
      dlg.resolve = resolve; dlg.hasInput = !!o.input;
      document.getElementById("dlgTitle").textContent = o.title || "";
      document.getElementById("dlgText").textContent = o.text || "";
      document.getElementById("dlgText").style.display = o.text ? "" : "none";
      const f = document.getElementById("dlgField"), inp = document.getElementById("dlgInput");
      f.style.display = o.input ? "" : "none";
      inp.value = o.input ? (o.input.value || "") : "";
      inp.placeholder = o.input ? (o.input.placeholder || "") : "";
      const ex = document.getElementById("dlgExtra");
      ex.style.display = o.extra ? "" : "none"; ex.textContent = o.extra || "";
      const ok = document.getElementById("dlgOk");
      ok.textContent = o.ok || "Aceptar";
      ok.className = "glass-btn " + (o.danger ? "danger" : "primary");
      document.getElementById("dlgVeil").classList.add("open");
      if(o.input) setTimeout(() => { inp.focus(); inp.select(); }, 30);
    });
  }
  function closeDialog(val){
    document.getElementById("dlgVeil").classList.remove("open");
    const r = dlg.resolve; dlg.resolve = null;
    if(r) r(val);
  }
  function dlgAccept(){
    if(dlg.hasInput){
      const v = document.getElementById("dlgInput").value.trim();
      if(!v){ document.getElementById("dlgInput").focus(); return; }
      closeDialog(v);
    } else closeDialog(true);
  }

  /* ---------------- selector de carpeta ("Mover a…") ---------------- */
  const pick = { resolve:null, mode:"move", songId:null };
  function pickFolder(o){
    return new Promise(resolve => {
      pick.resolve = resolve;
      pick.mode = "move";
      pick.songId = o.songId || null;
      document.getElementById("pickTitle").textContent = o.title || "Mover a…";
      const exclude = o.exclude || [];
      const cur = o.current || null;
      const rootName = escapeHtml(activeNbLabel() || "Cuaderno");
      let html = '<button class="pick-item' + (!cur ? " cur" : "") + '" data-pick="">🏠 ' + rootName + ' (inicio)</button>';
      (function walk(pid, depth){
        childFolders(pid).forEach(f => {
          const dis = exclude.includes(f.id);
          html += '<button class="pick-item' + (cur === f.id ? " cur" : "") + '"' + (dis ? " disabled" : "") +
            ' data-pick="' + attr(f.id) + '" style="padding-left:' + (14 + depth*20) + 'px"><span style="color:' + safeColor(f.color, "#ffffff") + '">▸</span> ' +
            escapeHtml(f.name) + '</button>';
          if(!dis) walk(f.id, depth + 1);
        });
      })(null, 0);
      if(o.allowNb && typeof nbCanUse === "function" && nbCanUse() && nbList().length >= 2){
        const others = nbList().filter(n => n.id !== nbActive);
        html += '<div class="nb-pick-sec"><div class="nb-pick-head"><span>Pasar a otro cuaderno</span>' +
          '<div class="tabs nb-pick-tabs" role="tablist" aria-label="Acción al pasar de cuaderno">' +
          '<button type="button" role="tab" class="tab on" data-nbpmode="move" aria-selected="true">Mover</button>' +
          '<button type="button" role="tab" class="tab" data-nbpmode="copy" aria-selected="false">Copiar</button></div></div>' +
          others.map(n => '<button type="button" class="pick-item nb-pick-row" data-picknb="' + attr(n.id) + '">' +
            '<span class="nb-chip-ic" style="background:' + nbGrad(n.c) + '">' + nbIcon(n.icon) + '</span>' +
            '<span class="nb-pick-nm">' + escapeHtml(n.name) + '</span>' +
            '<span class="nb-pick-act">Mover →</span></button>').join("") +
          '<button type="button" class="pick-item nb-pick-batch" data-pickbatch="1">⇄ Pasar varias canciones a la vez…</button></div>';
      }
      document.getElementById("pickList").innerHTML = html;
      document.getElementById("pickVeil").classList.add("open");
    });
  }
  function closePick(val){
    document.getElementById("pickVeil").classList.remove("open");
    const r = pick.resolve; pick.resolve = null;
    if(r) r(val);
  }

  /* ---------------- carpetas: acciones ---------------- */
  async function newFolder(){
    const parent = loc.type === "folder" ? loc.id : null;
    const name = await askDialog({ title:"Nueva carpeta", input:{ placeholder:"Ej: Misa de domingo" }, ok:"Crear",
      extra:"📚 O cargar las carpetas de la liturgia" });
    if(!name) return;
    if(typeof name === "object"){ addLiturgyTemplate(); return; }
    const base = parent ? folderById(parent) : null;
    folders.push({ id: uid("f-"), name, parentId: parent, ord: nextOrd(parent),
      color: base ? base.color : PALETTE[childFolders(null).length % PALETTE.length].hex });
    persist();
    if(loc.type !== "folder"){ loc = { type:"folder", id:null }; }
    renderHome(false);
    toast("Carpeta «" + name + "» creada");
  }
  async function renameFolder(id){
    const f = folderById(id); if(!f) return;
    const name = await askDialog({ title:"Cambiar nombre", input:{ value:f.name }, ok:"Guardar" });
    if(!name) return;
    f.name = name; persist(); renderHome(false);
  }
  async function moveFolder(id){
    const f = folderById(id); if(!f) return;
    const dest = await pickFolder({ title:"Mover «" + f.name + "» a…", exclude:[id], current:f.parentId || null });
    if(dest === undefined) return;
    if(dest && (dest === id || isDescendant(dest, id))) return;
    if((f.parentId || null) === dest) return;
    f.parentId = dest; f.ord = nextOrd(dest);
    persist(); renderHome(false);
    toast("Carpeta movida a " + (dest ? folderById(dest).name : (activeNbLabel() || "Cuaderno")));
  }
  async function deleteFolder(id){
    const f = folderById(id); if(!f) return;
    const nSub = childFolders(id).length, nS = songs.filter(s => !s.trashedAt && effFolder(s) === id).length;
    const ok = await askDialog({
      title:"Eliminar carpeta", danger:true, ok:"Eliminar carpeta",
      text:"¿Eliminar «" + f.name + "»? " + ((nSub || nS)
        ? "Lo que contiene (" + (nSub ? nSub + " carpeta(s)" : "") + (nSub && nS ? " y " : "") + (nS ? nS + " canción(es)" : "") +
          ") no se borra: pasa a la carpeta de arriba."
        : "Está vacía.")
    });
    if(!ok) return;
    const up = f.parentId && folderById(f.parentId) ? f.parentId : null;
    songs.forEach(s => { if(s.folderId === id) s.folderId = up; });
    folders.forEach(c => { if(c.parentId === id) c.parentId = up; });
    folders = folders.filter(c => c.id !== id);
    if(loc.type === "folder" && loc.id === id) loc = { type:"folder", id: up };
    persist(); renderHome(false);
    toast("Carpeta eliminada");
  }
  async function moveSong(id){
    const s = songs.find(x => x.id === id); if(!s) return;
    const dest = await pickFolder({ title:"Mover «" + s.title + "» a…", current: effFolder(s), allowNb:true, songId:id });
    if(dest === undefined) return;
    if(dest && typeof dest === "object" && dest.nb){
      const targetNb = nbGet(dest.nb);
      if(!targetNb) return;
      const isCopy = dest.mode === "copy";
      const dstSongs = (nbReadBook(dest.nb).songs || []).filter(x => !x.trashedAt);
      if(dstSongs.some(x => normTitle(x.title) === normTitle(s.title))){
        const ok = await askDialog({
          title:"Ya existe en «" + targetNb.name + "»",
          text:"En «" + targetNb.name + "» ya hay una canción llamada «" + s.title + "». ¿Quieres " + (isCopy ? "guardar otra copia allí" : "moverla allí igualmente") + "?",
          ok: isCopy ? "Copiar de todos modos" : "Mover de todos modos"
        });
        if(!ok) return;
      }
      const n = nbTransferSongs(nbActive, dest.nb, [id], dest.mode);
      if(n) toast("«" + s.title + "» se " + (isCopy ? "copió en" : "movió a") + " «" + targetNb.name + "»");
      return;
    }
    setSongFolder(id, dest);
  }
  function setSongFolder(id, dest){
    const s = songs.find(x => x.id === id); if(!s) return;
    if(effFolder(s) === (dest || null)) return;
    s.folderId = dest || null;
    persist();
    if(activeId === null) renderHome(false);
    toast("«" + s.title + "» ahora está en " + (dest ? folderById(dest).name : (activeNbLabel() || "Cuaderno")));
  }
  function setFolderParent(id, dest){
    const f = folderById(id); if(!f) return;
    if(dest === id || (dest && isDescendant(dest, id)) || (f.parentId || null) === (dest || null)) return;
    f.parentId = dest || null; f.ord = nextOrd(dest || null);
    persist(); renderHome(false);
    toast("Carpeta movida a " + (dest ? folderById(dest).name : (activeNbLabel() || "Cuaderno")));
  }

  /* ---------------- espacios temporales ---------------- */
  let spaceDraft = { songIds:[], openAfter:true, editId:null };
  const $id = x => document.getElementById(x);
  const MAX_SPACE_MIN = 90*1440;
  function durMin(){
    return (parseInt($id("durD").value, 10) || 0)*1440 + (parseInt($id("durH").value, 10) || 0)*60 + (parseInt($id("durM").value, 10) || 0);
  }
  function setDurMin(min){
    min = Math.max(0, Math.min(MAX_SPACE_MIN, Math.round(min)));
    $id("durD").value = Math.floor(min/1440); $id("durH").value = Math.floor((min % 1440)/60); $id("durM").value = min % 60;
  }
  function localInputValue(ts){
    const d = new Date(ts), p = n => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function refreshWhen(){
    const min = durMin(), w = $id("spaceWhen");
    if(min < 1){ w.textContent = "Pon al menos 1 minuto."; return; }
    const ts = Date.now() + Math.min(min, MAX_SPACE_MIN)*60000;
    w.innerHTML = "Vence el <strong>" + escapeHtml(fmtDate(ts).replace(/\.$/, "")) + "</strong>" + (min > MAX_SPACE_MIN ? " (máximo 90 días)" : "");
    $id("spaceUntil").value = localInputValue(ts);
  }
  function openSpaceModal(pre, editId){
    const sp = editId ? spaces.find(s => s.id === editId) : null;
    spaceDraft = { songIds: pre || [], openAfter: !sp && !(pre && pre.length), editId: sp ? sp.id : null };
    $id("spaceModalTitle").textContent = sp ? "Editar espacio" : "Nuevo espacio temporal";
    $id("spaceCreate").textContent = sp ? "Guardar cambios" : "Crear espacio";
    $id("spaceName").value = sp ? sp.name : "";
    setDurMin(sp ? Math.max(1, Math.ceil((sp.expiresAt - Date.now())/60000)) : 12*60);
    $id("spaceUntil").min = localInputValue(Date.now());
    refreshWhen();
    $id("spaceVeil").classList.add("open");
    setTimeout(() => $id("spaceName").focus(), 30);
  }
  ["durD", "durH", "durM"].forEach(id => {
    $id(id).addEventListener("input", refreshWhen);
    $id(id).addEventListener("change", () => { setDurMin(durMin()); refreshWhen(); });
  });
  $id("spaceUntil").addEventListener("change", (e) => {
    const min = Math.round((new Date(e.target.value).getTime() - Date.now())/60000);
    if(!isFinite(min) || min < 1){ toast("Elige un momento que todavía no haya pasado"); refreshWhen(); return; }
    setDurMin(min); refreshWhen();
  });
  $id("spaceVeil").addEventListener("click", (e) => {
    const st = e.target.closest("[data-dstep]");
    if(st){
      const [f, d] = st.dataset.dstep.split(":");
      setDurMin(durMin() + (parseInt(d, 10) || 0) * ({ D:1440, H:60, M:1 }[f]));
      refreshWhen(); return;
    }
    const pr = e.target.closest("[data-dpre]");
    if(pr){ setDurMin(parseInt(pr.dataset.dpre, 10)); refreshWhen(); }
  });
  function closeSpaceModal(){ document.getElementById("spaceVeil").classList.remove("open"); }
  function createSpace(){
    const name = $id("spaceName").value.trim() || "Espacio temporal";
    const min = durMin();
    if(min < 1){ toast("Pon al menos 1 minuto de duración"); return; }
    const now = Date.now(), exp = now + Math.min(min, MAX_SPACE_MIN)*60000;
    if(spaceDraft.editId){
      const sp0 = spaces.find(s => s.id === spaceDraft.editId);
      if(sp0){ sp0.name = name; sp0.expiresAt = exp; persist(); }
      closeSpaceModal(); renderHome(false); toast("Espacio actualizado");
      return;
    }
    const sp = { id: uid("e-"), name, songIds: spaceDraft.songIds.slice(), createdAt: now, expiresAt: exp };
    spaces.push(sp);
    persist();
    closeSpaceModal();
    if(spaceDraft.openAfter && activeId === null) openSpace(sp.id);
    else { renderHome(false); toast("Espacio «" + name + "» creado"); }
    refreshSongSpacesModal();
  }
  function extendSpace(id, hours){
    const sp = spaces.find(s => s.id === id); if(!sp) return;
    sp.expiresAt = Math.max(sp.expiresAt, Date.now()) + hours*3600000;
    persist(); renderHome(false);
    toast("Espacio extendido: vence en " + fmtLeft(sp.expiresAt - Date.now()));
  }
  function addToSpace(spaceId, songId){
    const sp = spaces.find(s => s.id === spaceId); if(!sp) return false;
    sp.songIds = sp.songIds || [];
    if(sp.songIds.includes(songId)) return false;
    sp.songIds.push(songId); persist(); return true;
  }
  function moveInSpace(songId, dir){
    const sp = spaces.find(s => s.id === loc.id); if(!sp) return;
    const arr = sp.songIds, i = arr.indexOf(songId), j = i + dir;
    if(i < 0 || j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    persist(); renderHome(false);
  }
  async function renameSpace(id){
    const sp = spaces.find(s => s.id === id); if(!sp) return;
    const name = await askDialog({ title:"Nombre del espacio", input:{ value:sp.name }, ok:"Guardar" });
    if(!name) return;
    sp.name = name; persist(); renderHome(false);
  }
  async function deleteSpace(id){
    const sp = spaces.find(s => s.id === id); if(!sp) return;
    const ok = await askDialog({ title:"Eliminar espacio", danger:true, ok:"Eliminar espacio",
      text:"¿Eliminar el espacio «" + sp.name + "»? Las canciones no se borran, siguen en sus carpetas." });
    if(!ok) return;
    spaces = spaces.filter(s => s.id !== id);
    if(loc.type === "space" && loc.id === id) loc = { type:"folder", id:null };
    persist(); renderHome(true);
  }

  /* agregar canciones a un espacio */
  let spPick = { spaceId:null, selected:new Set() };
  function openSpaceSongs(spaceId){
    const sp = spaces.find(s => s.id === spaceId); if(!sp) return;
    spPick = { spaceId, selected: new Set(sp.songIds || []) };
    document.getElementById("spSongsSearch").value = "";
    renderSpaceSongs();
    document.getElementById("spaceSongsVeil").classList.add("open");
  }
  function renderSpaceSongs(){
    const q = document.getElementById("spSongsSearch").value.trim().toLowerCase();
    const list = songs.filter(s => !s.trashedAt && songMatches(s, searchWords(q)))
      .sort((a, b) => a.title.localeCompare(b.title, "es"));
    document.getElementById("spSongsList").innerHTML = list.length ? list.map(s =>
      '<label class="check-row"><input type="checkbox" data-sp="' + attr(s.id) + '"' + (spPick.selected.has(s.id) ? " checked" : "") + '>' +
      '<span class="cr-t">' + escapeHtml(s.title) + '</span><span class="cr-s">' + escapeHtml(pathLabel(effFolder(s))) + '</span></label>').join("")
      : '<div class="trash-empty">No hay canciones que coincidan.</div>';
  }
  function saveSpaceSongs(){
    const sp = spaces.find(s => s.id === spPick.spaceId);
    if(sp){
      const keep = (sp.songIds || []).filter(id => spPick.selected.has(id));
      spPick.selected.forEach(id => { if(!keep.includes(id)) keep.push(id); });
      sp.songIds = keep; persist();
    }
    document.getElementById("spaceSongsVeil").classList.remove("open");
    renderHome(false);
  }

  /* elegir espacios para una canción */
  let spSong = { id:null };
  function openSongSpaces(songId){
    spSong.id = songId;
    refreshSongSpacesModal();
    document.getElementById("songSpacesVeil").classList.add("open");
  }
  function refreshSongSpacesModal(){
    if(!spSong.id) return;
    const list = [...spaces].sort((a, b) => a.expiresAt - b.expiresAt);
    document.getElementById("songSpacesList").innerHTML = list.length ? list.map(sp =>
      '<label class="check-row"><input type="checkbox" data-ss="' + attr(sp.id) + '"' + ((sp.songIds || []).includes(spSong.id) ? " checked" : "") + '>' +
      '<span class="cr-t">⏱ ' + escapeHtml(sp.name) + '</span><span class="cr-s">vence en ' + fmtLeft(sp.expiresAt - Date.now()) + '</span></label>').join("")
      : '<div class="trash-empty">Todavía no tienes espacios temporales.</div>';
  }

  /* ---------------- cuenta (UI) ---------------- */
  const acc = { mode:"login", busy:false, err:"", chords:null, avatar:null, view:null, newCode:null, suggestRec:false };
  function agoText(ts){
    const s = Math.round((Date.now() - ts)/1000);
    if(s < 10) return "ahora mismo";
    if(s < 60) return "hace " + s + " s";
    if(s < 3600) return "hace " + Math.round(s/60) + " min";
    return "hace " + Math.round(s/3600) + " h";
  }
  function statusText(){
    switch(cloud.status){
      case "ok": return "Sincronizado" + (cloud.lastSync ? " · " + agoText(cloud.lastSync) : "");
      case "sync": return "Sincronizando…";
      case "offline": return cloud.msg || "Sin conexión";
      case "error": return cloud.msg || "Error al sincronizar";
      default: return "Solo en este dispositivo";
    }
  }
  // Saludo con nombre solo para quien aparezca aquí; los demás ven "Hola 👋".
  const GREETING_NAMES = { "alvaroguzm": "Al" };
  // Saludos cercanos y adaptativos según hora, día y frecuencia de visita (se mantiene durante la sesión).
  const GREET_POOL = {
    d:[ // madrugada (0–4h)
      ["Trasnochando con música","🌙"],
      ["Noche tranquila para tocar","✨"],
      ["Acordes de madrugada","🎸"],
      ["Silencio y música","🎶"]
    ],
    m:[ // mañana (5–11h)
      ["Buenos días","☀️"],
      ["Qué bonito día para cantar","🎶"],
      ["Buen día","🌤️"],
      ["Café y acordes","☕"],
      ["Listo para afinar la mañana","🎸"],
      ["Un nuevo día, una nueva canción","✨"],
      ["Empecemos con buena música","☀️"]
    ],
    t:[ // tarde (12–18h)
      ["Buenas tardes","🌻"],
      ["Qué gusto verte","🎸"],
      ["Hola de nuevo","👋"],
      ["Tarde perfecta para ensayar","🎶"],
      ["¿Qué tocamos hoy?","🎸"],
      ["A darle ritmo a la tarde","✨"],
      ["Qué bien tenerte por aquí","👋"]
    ],
    n:[ // noche (19–23h)
      ["Buenas noches","🌙"],
      ["Qué bueno verte por aquí","✨"],
      ["Una canción antes de descansar","🎶"],
      ["Noche serena para tocar","🌙"],
      ["Cerrando el día con música","🎸"],
      ["Qué gusto volver a verte","👋"]
    ],
    away:[ // si llevas 3+ días sin entrar
      ["¡Cuánto tiempo sin verte!","👋"],
      ["Tus canciones te esperaban","🎶"],
      ["Qué alegría volver a verte","✨"]
    ],
    sun:[ // domingo en la mañana
      ["Feliz domingo de música","☀️"],
      ["Todo listo para cantar hoy","🎶"],
      ["Buen domingo para tocar","🎸"]
    ],
    same:[ // segunda visita en el mismo día
      ["De vuelta por aquí","👋"],
      ["Seguimos donde quedaste","🎸"],
      ["Listos para otra canción","🎶"]
    ]
  };
  const greetPick = (function(){
    const now = new Date(), h = now.getHours(), dow = now.getDay();
    let poolKey = h < 5 ? "d" : (h < 12 ? "m" : (h < 19 ? "t" : "n"));
    try{
      const prev = parseInt(localStorage.getItem("sonarium.ultimaVisita") || "0", 10);
      const saved = sessionStorage.getItem("sonarium.saludoPool");
      if(saved && GREET_POOL[saved]){
        poolKey = saved;
      }else{
        const diffH = prev ? (Date.now() - prev) / 36e5 : 0;
        if(prev && diffH >= 72) poolKey = "away";
        else if(dow === 0 && h >= 6 && h < 13 && Math.random() < 0.65) poolKey = "sun";
        else if(prev && diffH >= 1 && diffH < 10 && Math.random() < 0.4) poolKey = "same";
        sessionStorage.setItem("sonarium.saludoPool", poolKey);
        localStorage.setItem("sonarium.ultimaVisita", String(Date.now()));
      }
    }catch(e){}
    const pool = GREET_POOL[poolKey] || GREET_POOL.t;
    let i = -1;
    try{ i = parseInt(sessionStorage.getItem("sonarium.saludo"), 10); }catch(e){}
    if(!(i >= 0 && i < pool.length)){
      i = Math.floor(Math.random() * pool.length);
      try{ sessionStorage.setItem("sonarium.saludo", String(i)); }catch(e){}
    }
    return pool[i];
  })();
  function makeGreeting(name){
    const txt = greetPick[0];
    if(!name) return txt + " " + greetPick[1];
    if(/[!?]$/.test(txt)) return txt.slice(0, -1) + ", " + name + txt.slice(-1) + " " + greetPick[1];
    return txt + ", " + name + " " + greetPick[1];
  }

  // Frase del día (24 frases musicales cálidas y variadas; cambia cada día).
  const QUOTES = [
    ["Quien canta bien, ora dos veces.", "San Agustín (atribuida)"],
    ["Sin música, la vida sería un error.", "Friedrich Nietzsche"],
    ["Donde las palabras fallan, la música habla.", "Hans Christian Andersen"],
    ["La música es el lenguaje universal de la humanidad.", "Henry Wadsworth Longfellow"],
    ["La música expresa lo que no puede decirse y sobre lo cual es imposible permanecer callado.", "Victor Hugo"],
    ["Lo bueno de la música es que cuando te golpea no sientes dolor.", "Bob Marley"],
    ["Canten al Señor un canto nuevo.", "Salmo 98"],
    ["La música es una revelación más alta que toda sabiduría y filosofía.", "Ludwig van Beethoven (atribuida)"],
    ["La música lava del alma el polvo de la vida cotidiana.", "Berthold Auerbach (atribuida)"],
    ["La música puede cambiar el mundo porque puede cambiar a las personas.", "Bono"],
    ["Tocar una nota equivocada es insignificante; tocar sin pasión es imperdonable.", "Ludwig van Beethoven"],
    ["La música es el arte más directo: entra por el oído y va al corazón.", "Magdalena Martínez"],
    ["Una canción es un puente invisible entre dos almas.", "Proverbio musical"],
    ["La melodía es la esencia de la música.", "Wolfgang Amadeus Mozart"],
    ["A veces solo hace falta un acorde honesto para cambiar el día entero.", "Sonarium"],
    ["La música da alma al universo, alas a la mente y vuelo a la imaginación.", "Platón (atribuida)"],
    ["El silencio entre las notas es tan importante como las notas mismas.", "Claude Debussy"],
    ["Cantar juntos nos recuerda que nunca caminamos solos.", "Sonarium"],
    ["La guitarra es una pequeña orquesta: cada cuerda guarda una historia.", "Andrés Segovia (inspirada)"],
    ["La música es la memoria que el corazón nunca olvida.", "Anónimo"],
    ["Alaben al Señor con arpa, cántenle con instrumentos de cuerdas.", "Salmo 33"],
    ["Donde hay música, no puede haber cosa mala.", "Miguel de Cervantes"],
    ["No importa cuán sencillo sea el acorde, si se toca con el corazón suena gigante.", "Sonarium"],
    ["La música empieza donde terminan las posibilidades del lenguaje.", "Jean Sibelius"]
  ];
  function todayQuote(){
    const d = new Date(), n = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
    return QUOTES[n % QUOTES.length];
  }
  function quoteHtml(){
    const q = todayQuote();
    return '<figure class="quote-card"><blockquote>“' + escapeHtml(q[0]) + '”</blockquote><figcaption>— ' + escapeHtml(q[1]) + '</figcaption></figure>';
  }
  // Preferencia: ver acordes (músicos) o solo la letra (cantantes). Se guarda en el cuaderno y se sincroniza.
  function showChords(){ const p = prefsNow(); return !(p && p.chords === false); }
  function applyChordsPref(){
    const on = showChords();
    document.body.classList.toggle("no-chords", !on);
    const b = document.getElementById("chordsBtn");
    if(b){ b.classList.toggle("off", !on); b.setAttribute("aria-pressed", String(on)); b.title = on ? "Ocultar acordes" : "Mostrar acordes"; }
    const c = document.getElementById("accShowChords"); if(c) c.checked = on;
  }
  function mainMetaObj(){
    if(nbActive === NB_MAIN) return meta;
    if(!mainMeta){ try{ const st = JSON.parse(kvGet(STATE_KEY)); mainMeta = (st && st.meta) || {}; }catch(e){ mainMeta = {}; } }
    return mainMeta;
  }
  const prefsNow = () => mainMetaObj().prefs;
  function setPref(patch){
    const m = mainMetaObj();
    m.prefs = Object.assign({}, m.prefs, patch, { at: Date.now() });
    if(nbActive === NB_MAIN){ persist(); return; }
    try{   // el principal está guardado aparte: se le parcha la preferencia ahí
      const raw = kvGet(STATE_KEY), st = raw ? JSON.parse(raw) : null;
      if(st){ st.meta = st.meta || {}; st.meta.prefs = m.prefs; kvSet(STATE_KEY, JSON.stringify(st)); }
    }catch(e){}
    cloud.dirty.add(NB_MAIN); cloudPushSoon();
  }
  /* ---------------- avatar (también es el favicon de la pestaña) ---------------- */
  const AVATARS = [
    {
      id:"guitarra",
      d:["M11.6 10.6c-1.1-.8-2.6-.6-3.4.4-.5.6-.7 1.3-1.4 1.5-1.5.4-2.7 1.7-2.6 3.4.1 2 1.8 3.6 3.8 3.7 1.7.1 3-1.1 3.4-2.6.2-.7.9-.9 1.5-1.4 1-.8 1.2-2.3.4-3.4z"],
      p:["M11.6 10.6c-1.1-.8-2.6-.6-3.4.4-.5.6-.7 1.3-1.4 1.5-1.5.4-2.7 1.7-2.6 3.4.1 2 1.8 3.6 3.8 3.7 1.7.1 3-1.1 3.4-2.6.2-.7.9-.9 1.5-1.4 1-.8 1.2-2.3.4-3.4z","M12.5 11.5L18.2 5.8","M17.2 4.3l2.5 2.5-1.4 1.4-2.5-2.5z","M6.9 15.1l2 2"],
      f:["M9.2 13.8a1.25 1.25 0 1 0 2.5 0 1.25 1.25 0 1 0-2.5 0"],
      a:"#ff7eb3", b:"#8b5cf6"
    },
    {
      id:"piano",
      d:["M4 6.5A2 2 0 0 1 6 4.5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"],
      p:["M4 6.5A2 2 0 0 1 6 4.5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z","M9.3 13v6.5","M14.7 13v6.5"],
      f:["M7.5 4.5h2.6v7.8a.9.9 0 0 1-.9.9h-.8a.9.9 0 0 1-.9-.9z","M13.9 4.5h2.6v7.8a.9.9 0 0 1-.9.9h-.8a.9.9 0 0 1-.9-.9z"],
      a:"#5eead4", b:"#3b82f6"
    },
    {
      id:"micro",
      d:["M9 6.5a3 3 0 0 1 6 0v4.8a3 3 0 0 1-6 0z"],
      p:["M9 6.5a3 3 0 0 1 6 0v4.8a3 3 0 0 1-6 0z","M9.2 8.2h5.6","M5.8 11.2a6.2 6.2 0 0 0 12.4 0","M12 17.4V20.5","M8.8 20.5h6.4"],
      a:"#fbbf24", b:"#f43f5e"
    },
    {
      id:"bateria",
      d:["M4.8 10.5c0 1.5 3.2 2.7 7.2 2.7s7.2-1.2 7.2-2.7v5.2c0 1.5-3.2 2.7-7.2 2.7s-7.2-1.2-7.2-2.7z"],
      p:["M4.8 10.5a7.2 2.7 0 1 0 14.4 0a7.2 2.7 0 1 0-14.4 0","M4.8 10.5v5.2c0 1.5 3.2 2.7 7.2 2.7s7.2-1.2 7.2-2.7v-5.2","M8.2 13v4.8","M12 13.3v5","M15.8 13v4.8","M6.5 4.2l5 5.2","M17.5 4.2l-5 5.2"],
      f:["M10.7 9.4a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0"],
      a:"#fb923c", b:"#ef4444"
    },
    {
      id:"violin",
      d:["M12 8.8c-1.7 0-2.7 1-2.7 2.2 0 .9.7 1.3.7 2s-2.2 1.1-2.2 3.3c0 2.1 1.8 3.2 4.2 3.2s4.2-1.1 4.2-3.2c0-2.2-2.2-2.6-2.2-3.3s.7-1.1.7-2c0-1.2-1-2.2-2.7-2.2z"],
      p:["M12 8.8c-1.7 0-2.7 1-2.7 2.2 0 .9.7 1.3.7 2s-2.2 1.1-2.2 3.3c0 2.1 1.8 3.2 4.2 3.2s4.2-1.1 4.2-3.2c0-2.2-2.2-2.6-2.2-3.3s.7-1.1.7-2c0-1.2-1-2.2-2.7-2.2z","M12 13.2V3.8","M10.8 4.8h2.4","M10.4 15.8h3.2","M12 17.6v1.9","M18.6 4.6l-1.8 15.2"],
      a:"#a78bfa", b:"#ec4899"
    },
    {
      id:"trompeta",
      d:["M14.5 9.8c2.2-.3 4.2-1.5 5.8-3.3v11c-1.6-1.8-3.6-3-5.8-3.3z"],
      p:["M3.5 12h11","M3.5 10.6v2.8","M14.5 9.8c2.2-.3 4.2-1.5 5.8-3.3v11c-1.6-1.8-3.6-3-5.8-3.3z","M7.2 12V8.8","M9.8 12V8.8","M12.4 12V8.8","M6.4 8.8h6.8","M7.2 12v2.4a1.6 1.6 0 0 0 1.6 1.6h2a1.6 1.6 0 0 0 1.6-1.6V12"],
      a:"#facc15", b:"#f97316"
    },
    {
      id:"sax",
      d:["M14.6 13.6l5-2.2-1.4 4.2-3.6 1z"],
      p:["M5.2 4.6h2.2c1.4 0 2.4 1 2.4 2.4v8.2a3.3 3.3 0 0 0 6.6 0v-1.8","M14.2 13.4l5.4-2.2","M19.6 11.2l-1.4 4.2-2.2.8"],
      f:["M7.2 9a.95.95 0 1 0 1.9 0 .95.95 0 1 0-1.9 0","M7.2 12a.95.95 0 1 0 1.9 0 .95.95 0 1 0-1.9 0","M7.2 15a.95.95 0 1 0 1.9 0 .95.95 0 1 0-1.9 0"],
      a:"#34d399", b:"#0ea5e9"
    },
    {
      id:"banjo",
      d:["M4 15.2a5 5 0 1 0 10 0a5 5 0 1 0-10 0"],
      p:["M4 15.2a5 5 0 1 0 10 0a5 5 0 1 0-10 0","M6.3 15.2a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0-5.4 0","M12.6 11.6L19.6 4.6","M17.8 3.6l2.6 2.6"],
      f:["M7.9 15.2a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0"],
      a:"#a3e635", b:"#14b8a6"
    },
    {
      id:"audifonos",
      d:["M4.2 13.5h2.6a1.4 1.4 0 0 1 1.4 1.4v3.2a1.4 1.4 0 0 1-1.4 1.4H5.4a1.2 1.2 0 0 1-1.2-1.2z","M19.8 13.5h-2.6a1.4 1.4 0 0 0-1.4 1.4v3.2a1.4 1.4 0 0 0 1.4 1.4h1.4a1.2 1.2 0 0 0 1.2-1.2z"],
      p:["M4.2 14v-2a7.8 7.8 0 0 1 15.6 0v2","M4.2 13.5h2.6a1.4 1.4 0 0 1 1.4 1.4v3.2a1.4 1.4 0 0 1-1.4 1.4H5.4a1.2 1.2 0 0 1-1.2-1.2z","M19.8 13.5h-2.6a1.4 1.4 0 0 0-1.4 1.4v3.2a1.4 1.4 0 0 0 1.4 1.4h1.4a1.2 1.2 0 0 0 1.2-1.2z"],
      a:"#60a5fa", b:"#a855f7"
    },
    {
      id:"notas",
      p:["M9.5 17.5V6l9.5-2v11.5","M9.5 9.4l9.5-2"],
      f:["M4.5 17.8a2.5 2 0 1 0 5 0a2.5 2 0 1 0-5 0","M14 15.8a2.5 2 0 1 0 5 0a2.5 2 0 1 0-5 0"],
      a:"#f472b6", b:"#6366f1"
    },
    {
      id:"paloma",
      d:["M5 17.8c2.6 1.8 7.4 1.5 10.6-1.4 1.6-1.5 2.4-3.5 2.4-5.7 0-1.4-.9-2.4-2.2-2.4-1.2 0-2 .8-2.4 1.8-.8-2.6-2.8-4.7-5.6-5.5.4 2.8-.2 5.4-2.2 7.5 2.2-.3 4.2.2 5.6 1.3-1.8 1.5-4 2.8-6.2 4.4z"],
      p:["M5 17.8c2.6 1.8 7.4 1.5 10.6-1.4 1.6-1.5 2.4-3.5 2.4-5.7 0-1.4-.9-2.4-2.2-2.4-1.2 0-2 .8-2.4 1.8-.8-2.6-2.8-4.7-5.6-5.5.4 2.8-.2 5.4-2.2 7.5","M18 10.2l2.2.6-2.2.9","M5 17.8l-1.8 1.4"],
      f:["M15.8 9.9a.75.75 0 1 0 1.5 0 .75.75 0 1 0-1.5 0"],
      a:"#bae6fd", b:"#818cf8"
    },
    {
      id:"estrella",
      d:["M12 3.8l2.45 5.1 5.6.78-4.08 3.92.98 5.56L12 16.52l-4.95 2.64.98-5.56-4.08-3.92 5.6-.78z"],
      p:["M12 3.8l2.45 5.1 5.6.78-4.08 3.92.98 5.56L12 16.52l-4.95 2.64.98-5.56-4.08-3.92 5.6-.78z"],
      f:["M18.6 4.2a.85.85 0 1 0 1.7 0 .85.85 0 1 0-1.7 0","M4.2 18.8a.75.75 0 1 0 1.5 0 .75.75 0 1 0-1.5 0"],
      a:"#fde047", b:"#fb7185"
    }
  ];
  const avById = id => AVATARS.find(x => x.id === id) || null;
  const avIcon = a => '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + (a.d ? a.d.map(d => '<path d="' + d + '" fill="rgba(255,255,255,0.22)" stroke="none"/>').join("") : "")
    + a.p.map(d => '<path d="' + d + '"/>').join("")
    + (a.f ? a.f.map(d => '<path d="' + d + '" fill="#fff" stroke="none"/>').join("") : "")
    + '</svg>';
  function drawAvIcon(x, a, cx, cy, box){   // el mismo trazo del ícono SVG, dibujado en un canvas (favicon / ícono de la app)
    const k = box / 24;
    x.save(); x.translate(cx - 12 * k, cy - 12 * k); x.scale(k, k);
    if(a.d){ x.fillStyle = "rgba(255,255,255,0.22)"; a.d.forEach(d => x.fill(new Path2D(d))); }
    x.strokeStyle = "#fff"; x.lineWidth = 1.75; x.lineCap = "round"; x.lineJoin = "round";
    a.p.forEach(d => x.stroke(new Path2D(d)));
    if(a.f){ x.fillStyle = "#fff"; a.f.forEach(d => x.fill(new Path2D(d))); }
    x.restore();
  }
  const avGrad = a => "linear-gradient(135deg," + a.a + "," + a.b + ")";
  function avatarsHtml(sel){
    return '<div class="av-grid">' + AVATARS.map(a =>
      '<button type="button" class="av-opt' + (a.id === sel ? " on" : "") + '" data-av="' + a.id + '" style="background:' + avGrad(a) + '" aria-label="Avatar ' + a.id + '">' + avIcon(a) + '</button>').join("") + '</div>';
  }
  /* ícono de la app (pantalla de inicio / app instalada): cuadrado completo con el avatar */
  function avatarSquare(a, size, round){
    const c = document.createElement("canvas"); c.width = c.height = size;
    const x = c.getContext("2d");
    if(round){ x.beginPath(); x.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); x.clip(); }   // ícono circular, sin esquinas
    const g = x.createLinearGradient(0, 0, size, size); g.addColorStop(0, a.a); g.addColorStop(1, a.b);
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    drawAvIcon(x, a, size / 2, size / 2, size * 0.56);
    return c.toDataURL("image/png");
  }
  const appIcon = { touch:null, manifestHref:null, baseManifest:null, blob:null, key:"" };
  async function applyAppIcons(a){
    const key = a ? a.id : "";
    if(key === appIcon.key) return;
    appIcon.key = key;
    const touch = document.querySelector('link[rel="apple-touch-icon"]:not(#dynApple)');
    const man = document.querySelector('link[rel="manifest"]');
    if(!appIcon.touch && touch) appIcon.touch = touch.getAttribute("href");
    if(!appIcon.manifestHref && man) appIcon.manifestHref = man.getAttribute("href");
    const dyn = document.getElementById("dynApple");
    if(!a){   // sin avatar: vuelven los íconos de Sonarium
      if(dyn) dyn.remove();
      if(touch && appIcon.touch) touch.setAttribute("href", appIcon.touch);
      if(man && appIcon.manifestHref) man.setAttribute("href", appIcon.manifestHref);
      if(appIcon.blob){ URL.revokeObjectURL(appIcon.blob); appIcon.blob = null; }
      return;
    }
    try{
      const i180 = avatarSquare(a, 180);   // (el manifest es estático: ya no se generan los íconos grandes)
      if(touch) touch.setAttribute("href", i180);
      else if(!dyn){ const l = document.createElement("link"); l.rel = "apple-touch-icon"; l.id = "dynApple"; l.href = i180; document.head.appendChild(l); }
      // El manifest se deja estático: reemplazarlo por un blob (al iniciar sesión) impide que Chrome ofrezca «Instalar» y deja solo el acceso directo.
      return;
      if(!man) return;
      if(!appIcon.baseManifest){
        try{ const r = await fetch(appIcon.manifestHref, { cache:"no-cache" }); appIcon.baseManifest = r.ok ? await r.json() : {}; }
        catch(e){ appIcon.baseManifest = {}; }
      }
      if(appIcon.key !== key) return;   // cambió el avatar mientras tanto
      const base = appIcon.baseManifest || {}, here = location.href.split("#")[0];
      const abs = (u, d) => { try{ return new URL(u || d, new URL(appIcon.manifestHref, location.href)).href; }catch(e){ return here; } };
      const m = Object.assign({ name:"Sonarium", short_name:"Sonarium", display:"standalone", background_color:"#0c1024", theme_color:"#0c1024" }, base, {
        start_url: abs(base.start_url, here), scope: abs(base.scope, "./"), id: abs(base.id, base.start_url || here),
        icons: [
          { src:r192, sizes:"192x192", type:"image/png", purpose:"any" }, { src:r512, sizes:"512x512", type:"image/png", purpose:"any" },
          { src:i192, sizes:"192x192", type:"image/png", purpose:"maskable" }, { src:i512, sizes:"512x512", type:"image/png", purpose:"maskable" }
        ]
      });
      const url = URL.createObjectURL(new Blob([JSON.stringify(m)], { type:"application/manifest+json" }));
      man.setAttribute("href", url);
      if(appIcon.blob) URL.revokeObjectURL(appIcon.blob);
      appIcon.blob = url;
    }catch(e){}
  }
  let iconStash = null, iconKey = "";
  function applyFavicon(a){
    applyAppIcons(a);
    const key = a ? a.id : "";
    if(key === iconKey) return;
    iconKey = key;
    const old = document.getElementById("dynIcon"); if(old) old.remove();
    if(!a){
      if(iconStash){ iconStash.forEach(l => document.head.appendChild(l)); iconStash = null; }
      return;
    }
    try{
      const c = document.createElement("canvas"); c.width = c.height = 64;
      const x = c.getContext("2d");
      const g = x.createLinearGradient(0, 0, 64, 64); g.addColorStop(0, a.a); g.addColorStop(1, a.b);
      x.fillStyle = g; x.beginPath(); x.arc(32, 32, 32, 0, Math.PI * 2); x.fill();
      drawAvIcon(x, a, 32, 32, 36);
      if(!iconStash){ iconStash = [...document.querySelectorAll('link[rel="icon"]')]; iconStash.forEach(l => l.remove()); }
      const ln = document.createElement("link"); ln.rel = "icon"; ln.type = "image/png"; ln.id = "dynIcon"; ln.href = c.toDataURL("image/png");
      document.head.appendChild(ln);
    }catch(e){}
  }
  function myAvatar(){ const p = prefsNow(); return cloud.user && p ? avById(p.avatar) : null; }
  function setChordsPref(on){
    setPref({ chords: !!on });
    applyChordsPref();
    toast(on ? "Acordes visibles" : "Solo la letra");
  }
  const chipLast = { cls:"", html:"", title:"", greet:"", stat:"", statCls:"" };
  function updateAccountChip(){
    const b = document.getElementById("accountBtn");
    if(!b) return;
    // Solo se toca el DOM si algo cambió: así abrir el menú no dispara observadores ni repintados innecesarios
    const cls = "glass-btn acct" + (cloud.user ? " on st-" + cloud.status : "");
    if(b.className !== cls) b.className = cls;
    const av = myAvatar();
    const html = (av ? '<span class="av-mini" style="background:' + avGrad(av) + '">' + avIcon(av) + '<span class="adot"></span></span>' : '<span class="adot"></span>') +
      '<span class="al">' + (cloud.user ? escapeHtml(cloud.user) : "Iniciar sesión") + '</span>';
    if(html !== chipLast.html){ b.innerHTML = html; chipLast.html = html; }
    applyFavicon(av);
    const title = cloud.user ? statusText() : "Guarda tu cuaderno en la nube para verlo en otros dispositivos";
    if(title !== chipLast.title){ b.title = title; chipLast.title = title; }
    const g = document.getElementById("greeting");
    if(g){ const t = makeGreeting(cloud.user && GREETING_NAMES[cloud.user]); if(g.textContent !== t) g.textContent = t; }
    const s = document.getElementById("accStatus");
    if(s){
      const st = statusText(), sc = "acc-status st-" + cloud.status;
      if(s.textContent !== st) s.textContent = st;
      if(s.className !== sc) s.className = sc;
    }
  }
  function accViewHtml(){
    const fld = (id, label, type, extra) => '<div class="field"><label>' + label + '</label><input type="' + type + '" id="' + id + '" ' + (extra || "") + '></div>';
    const err = '<div class="acc-err" id="accErr"></div>';
    if(cloud.user && acc.newCode){
      return '<h4 class="acc-h">🛟 Tu clave de recuperación</h4>' +
        '<p class="confirm-text">Si algún día olvidas tu clave, este código es la <strong>única forma</strong> de volver a entrar a tu cuenta. Se muestra una sola vez: guárdalo en un lugar seguro (otra nota, un papel, un gestor de contraseñas).</p>' +
        '<div class="rec-code" id="accCode">' + escapeHtml(acc.newCode) + '</div>' +
        '<div class="acc-btns"><button class="glass-btn" data-acc="copycode">Copiar</button><button class="glass-btn" data-acc="dlcode">Descargar como archivo</button></div>' +
        '<label class="check-inline"><input type="checkbox" id="accCodeOk"> Ya lo guardé en un lugar seguro</label>' +
        '<button class="glass-btn primary" data-acc="donecode" id="accCodeGo" disabled style="align-self:flex-start;">Continuar</button>';
    }
    if(cloud.user && acc.view === "pass"){
      return '<h4 class="acc-h">🔑 Cambiar contraseña</h4>' +
        fld("accCur", "Clave actual", "password", 'autocomplete="current-password" data-enter="do-pass"') +
        fld("accNew", "Clave nueva", "password", 'autocomplete="new-password" placeholder="mínimo 6 caracteres" data-enter="do-pass"') +
        fld("accNew2", "Repite la clave nueva", "password", 'autocomplete="new-password" data-enter="do-pass"') + err +
        '<div class="acc-btns"><button class="glass-btn primary" data-acc="do-pass" id="accGo">Guardar clave nueva</button><button class="glass-btn" data-acc="view-main">Cancelar</button></div>' +
        '<p class="hint">Tus canciones no se vuelven a cifrar: solo cambia la clave de entrada. Los demás dispositivos te pedirán la clave nueva.</p>';
    }
    if(cloud.user && acc.view === "rec"){
      return '<h4 class="acc-h">🛟 Clave de recuperación</h4>' +
        '<p class="confirm-text">' + (cloud.hasRec ? "Ya tienes una. Si generas otra, <strong>la anterior deja de servir</strong>." : "Es un código que te permite volver a entrar si olvidas tu clave.") + ' Para continuar escribe tu clave actual.</p>' +
        fld("accCur", "Clave actual", "password", 'autocomplete="current-password" data-enter="do-rec"') + err +
        '<div class="acc-btns"><button class="glass-btn primary" data-acc="do-rec" id="accGo">' + (cloud.hasRec ? "Generar una nueva" : "Crear mi clave de recuperación") + '</button><button class="glass-btn" data-acc="view-main">Cancelar</button></div>';
    }
    if(!cloud.user && acc.view === "forgot"){
      return '<h4 class="acc-h">🛟 Restablecer mi clave</h4>' +
        '<p class="confirm-text">Escribe tu usuario y el código de recuperación que guardaste al crear tu cuenta. Con él tus canciones se conservan.</p>' +
        fld("accUser", "Usuario", "text", 'autocomplete="username" autocapitalize="off" data-enter="do-forgot"') +
        fld("accRecCode", "Clave de recuperación", "text", 'autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" data-enter="do-forgot"') +
        fld("accNew", "Clave nueva", "password", 'autocomplete="new-password" placeholder="mínimo 6 caracteres" data-enter="do-forgot"') +
        fld("accNew2", "Repite la clave nueva", "password", 'autocomplete="new-password" data-enter="do-forgot"') + err +
        '<div class="acc-btns"><button class="glass-btn primary" data-acc="do-forgot" id="accGo">Restablecer y entrar</button><button class="glass-btn" data-acc="view-main">Volver</button></div>' +
        '<p class="hint">Si no guardaste el código, la cuenta no se puede recuperar: tendrías que crear una nueva.</p>';
    }
    return null;
  }
  let accLastSig = "";
  function accRenderSig(){
    const p = prefsNow();
    const curNb = nbCanUse() ? (nbGet(nbActive) || nbGet(NB_MAIN)) : null;
    const lang = document.documentElement.lang || "es";
    const theme = document.documentElement.getAttribute("data-theme") || "";
    const hasInstall = (typeof installEvt !== "undefined" && !!installEvt);
    return [
      lang, theme, themePref(),
      cloud.user || "", acc.view || "", acc.mode || "", acc.newCode || "",
      cloud.hasRec ? "1" : "0", p ? (p.avatar || "") : "", showChords() ? "1" : "0",
      acc.chords ? "1" : "0", acc.avatar || "", document.body.classList.contains("lite") ? "1" : "0",
      hasInstall ? "1" : "0", curNb ? (curNb.id + ":" + curNb.c + ":" + curNb.icon) : ""
    ].join("|");
  }
  function renderAccount(force){
    const body = document.getElementById("accBody");
    if(cloud.user && !acc.newCode && acc.view === "forgot") acc.view = null;
    const sig = accRenderSig();
    if(!force && body.childElementCount && sig === accLastSig){ updateAccountChip(); return; }
    accLastSig = sig;
    const vh = accViewHtml();
    if(vh){ body.innerHTML = vh; updateAccountChip(); return; }
    if(cloud.user){
      body.innerHTML =
        '<div class="acc-user"><div class="acc-av"' + (myAvatar() ? ' style="background:' + avGrad(myAvatar()) + ';font-size:24px"' : "") + '>' + (myAvatar() ? avIcon(myAvatar()) : escapeHtml(cloud.user.slice(0,1).toUpperCase())) + '</div>' +
        '<div><div class="acc-name">' + escapeHtml(cloud.user) + '</div><div class="acc-status" id="accStatus"></div></div></div>' +
        '<p class="confirm-text">Tu cuaderno (canciones, carpetas y espacios temporales) se guarda cifrado en la nube y se sincroniza solo cuando haces cambios.</p>' +
        '<div class="field"><label>Tu avatar <span class="hint-inline">(también es el ícono de la pestaña)</span></label>' + avatarsHtml(prefsNow() && prefsNow().avatar) + '</div>' +
        '<label class="check-inline"><input type="checkbox" id="accShowChords"' + (showChords() ? " checked" : "") + '> Mostrar acordes en las canciones</label>' + themeRow() + liteRow() + installRow() +
        (!cloud.hasRec ? '<div class="acc-warn"><b>Protege tu cuenta.</b> Aún no tienes clave de recuperación: si olvidas tu clave no podrías volver a entrar. <button class="glass-btn primary" data-acc="view-rec" style="margin-top:8px;">Crear clave de recuperación</button></div>' : "") +
        '<div class="acc-btns">' + (nbCanUse() ? '<button class="glass-btn nb-acc-btn" data-acc="notebooks"><span class="nb-acc-ic" style="background:' + nbGrad((nbGet(nbActive) || nbGet(NB_MAIN)).c) + '">' + nbIcon((nbGet(nbActive) || nbGet(NB_MAIN)).icon) + '</span>Cuadernos</button>' : '') + '<button class="glass-btn primary" data-acc="sync">⟳ Sincronizar ahora</button>' +
        '<button class="glass-btn" data-acc="guide">📖 Guía completa de uso</button><button class="glass-btn" data-acc="tour">❔ Ver el recorrido otra vez</button>' +
        '<button class="glass-btn" data-acc="replace">Reemplazar la nube con este dispositivo</button>' +
        '<button class="glass-btn" data-acc="view-pass">🔑 Cambiar contraseña</button>' +
        '<button class="glass-btn" data-acc="view-rec">🛟 ' + (cloud.hasRec ? "Nueva clave de recuperación" : "Clave de recuperación") + '</button>' +
        '<button class="glass-btn" data-acc="logout">Cerrar sesión</button>' +
        '<button class="glass-btn danger" data-acc="logoutwipe">Cerrar sesión y borrar lo de este dispositivo</button></div>';
    } else {
      body.innerHTML =
        '<div class="tabs"><button class="tab' + (acc.mode === "login" ? " on" : "") + '" data-accmode="login">Entrar</button>' +
        '<button class="tab' + (acc.mode === "create" ? " on" : "") + '" data-accmode="create">Crear cuenta</button></div>' +
        '<div class="field"><label>Usuario</label><input type="text" id="accUser" autocomplete="username" autocapitalize="off" placeholder="ej: al.guitarra"></div>' +
        '<div class="field"><label>Clave</label><input type="password" id="accPass" autocomplete="' + (acc.mode === "login" ? "current-password" : "new-password") + '" placeholder="mínimo 6 caracteres"></div>' +
        (acc.mode === "create" ? '<div class="field"><label>¿Quieres ver los acordes?</label><div class="choice">' +
          '<button type="button" class="choice-opt' + (acc.chords === true ? " on" : "") + '" data-chords="1"><b>🎸 Sí, toco un instrumento</b><span>Mostrar los acordes sobre la letra</span></button>' +
          '<button type="button" class="choice-opt' + (acc.chords === false ? " on" : "") + '" data-chords="0"><b>🎤 No, solo canto</b><span>Solo la letra, más limpia y cómoda</span></button></div>' +
          '<div class="hint">Lo puedes cambiar cuando quieras con el botón 🎸 dentro de cada canción.</div></div>' : "") +
        (acc.mode === "create" ? '<div class="field"><label>Elige tu avatar</label>' + avatarsHtml(acc.avatar) +
          '<div class="hint">Será tu foto en Sonarium y el ícono de la pestaña del navegador.</div></div>' : "") +
        '<label class="check-inline"><input type="checkbox" id="accRemember" checked> Recordar en este dispositivo</label>' + themeRow() + liteRow() + installRow() +
        '<div class="acc-err" id="accErr"></div>' +
        '<button class="glass-btn primary" id="accSubmit" style="align-self:flex-start;">' + (acc.mode === "login" ? "Entrar" : "Crear mi cuenta") + '</button>' +
        '<p class="hint">Con tu clave se cifra el cuaderno antes de subirlo. Al crear la cuenta recibirás una <strong>clave de recuperación</strong>: guárdala, es la única forma de entrar si olvidas tu clave.' + (acc.mode === "login" ? ' <a href="#" data-acc="view-forgot">¿Olvidaste tu clave?</a>' : "") + '</p>' +
        '<div class="acc-btns" style="margin-top:4px;"><button type="button" class="glass-btn" data-acc="guide">📖 Guía completa de uso</button><button type="button" class="glass-btn" data-acc="tour">❔ Ver el recorrido</button></div>' +
        (cfgOk() ? "" : '<div class="acc-warn">Aún falta pegar el <code>firebaseConfig</code> en el código. Abre «Configurar Firebase» aquí abajo.</div>') +
        (cfgOk() ? "" : '<details class="setup" open><summary>Configurar Firebase (una sola vez)</summary>' +
        '<ol><li>Entra a <code>console.firebase.google.com</code> → <em>Agregar proyecto</em>. Ponle su propio nombre (ej. «sonarium») y desactiva Analytics. Es un proyecto aparte, sin relación con RoboKids.</li>' +
        '<li><em>Compilación → Firestore Database → Crear base de datos</em> → modo <em>producción</em> → elige una ubicación cercana (ej. <code>southamerica-east1</code>).</li>' +
        '<li><em>Configuración del proyecto</em> (engranaje) → <em>Tus apps</em> → ícono web <code>&lt;/&gt;</code> → registra la app «Sonarium» (sin Hosting) y copia el <code>firebaseConfig</code> en <code>FIREBASE_CONFIG</code>, al inicio del script de <code>index.html</code>.</li>' +
        '<li>En Firestore → <em>Reglas</em>: borra todo, pega estas reglas completas y pulsa <em>Publicar</em>.</li>' +
        '<li>Abre Sonarium con Live Server o desde tu URL publicada, no con doble clic (<code>file:///</code>).</li></ol>' +
        '<pre id="accRules"></pre><button class="glass-btn" id="accCopy" type="button">Copiar reglas</button></details>');
      const pre = document.getElementById("accRules"); if(pre) pre.textContent = RULES_TEXT;
    }
    updateAccountChip();
  }
  function openAccount(){ renderAccount(); document.getElementById("accountVeil").classList.add("open"); }
  function closeAccount(){
    const v = document.getElementById("accountVeil");
    const wasOpen = v.classList.contains("open");
    v.classList.remove("open");
    // recorrido guiado: solo cuando acaba de ingresar y cierra la ventana
    if(wasOpen && acc.fresh && cloud.user){
      acc.fresh = false;
      if(!(prefsNow() && prefsNow().tour)) setTimeout(() => startTour("casa"), 450);
    }
  }
  /* ---------------- tema claro / oscuro ---------------- */
  const THEME_KEY = "sonarium.tema";
  function themePref(){ try{ return localStorage.getItem(THEME_KEY) || "dark"; }catch(e){ return "dark"; } }
  function isLight(){ return document.documentElement.getAttribute("data-theme") === "light"; }
  function applyTheme(){
    const p = themePref();
    const light = p === "light" || (p === "auto" && window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches);
    document.documentElement.setAttribute("data-theme", light ? "light" : "dark");
    const m = document.querySelector('meta[name="theme-color"]'); if(m) m.content = light ? "#eef1fa" : "#0c1024";
    const b = document.getElementById("themeBtn");
    if(b){ b.textContent = light ? "🌙" : "☀️"; b.title = light ? "Cambiar a tema oscuro" : "Cambiar a tema claro"; }
  }
  function setThemePref(v){ try{ localStorage.setItem(THEME_KEY, v); }catch(e){} applyTheme(); }
  function toggleTheme(){ setThemePref(isLight() ? "dark" : "light"); }
  function themeRow(){
    const p = themePref(), o = (v, t) => '<button type="button" class="tpill' + (p === v ? " on" : "") + '" data-acc="th-' + v + '">' + t + '</button>';
    return '<div class="theme-row"><span>Apariencia</span>' + o("auto", "Auto") + o("dark", "🌙 Oscuro") + o("light", "☀️ Claro") + '</div>';
  }
  if(window.matchMedia) matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => { if(themePref() === "auto") applyTheme(); });
  document.getElementById("themeBtn").addEventListener("click", toggleTheme);
  document.getElementById("mobileTheme").addEventListener("click", toggleTheme);
  applyTheme();

  /* instalar como app + uso sin internet */
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; });
  window.addEventListener("appinstalled", () => { installEvt = null; toast("Sonarium instalado"); });
  const isStandalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  function installRow(){
    if(isStandalone()) return "";
    if(installEvt) return '<button class="glass-btn" data-acc="install" style="margin-top:6px;">📲 Instalar Sonarium en este dispositivo</button>';
    if(/iphone|ipad|ipod/i.test(navigator.userAgent)) return '<div class="hint" style="margin-top:6px;">📲 Para instalar: toca Compartir y luego «Agregar a pantalla de inicio».</div>';
    return "";
  }
  function liteRow(){ return ""; }   // el Modo ligero ya no existe: el diseño es liviano por sí mismo

  async function onAccSubmit(){
    if(acc.busy) return;
    const btn = document.getElementById("accSubmit"), err = document.getElementById("accErr");
    acc.busy = true; btn.disabled = true; btn.textContent = "Un momento…"; err.textContent = "";
    try{
      await authSubmit(acc.mode, document.getElementById("accUser").value,
                       document.getElementById("accPass").value, document.getElementById("accRemember").checked,
                       acc.mode === "create" ? acc.chords : undefined,
                       acc.mode === "create" ? acc.avatar : undefined);
      acc.busy = false;
      acc.fresh = true;
      acc.view = null;
      renderAccount();
      toast(acc.mode === "login" ? "Sesión iniciada" : "Cuenta creada");
      if(activeId === null) renderHome(false);
    }catch(e){
      acc.busy = false;
      if(!cloud.user){
        const b = document.getElementById("accSubmit");
        if(b){ b.disabled = false; b.textContent = acc.mode === "login" ? "Entrar" : "Crear mi cuenta"; }
        const er = document.getElementById("accErr"); if(er) er.textContent = (e && e.message) || String(e);
      } else { renderAccount(); }
    }
  }
  async function accRun(fn, okMsg){
    if(acc.busy) return;
    const go = document.getElementById("accGo"), er = document.getElementById("accErr");
    acc.busy = true; if(go){ go.disabled = true; go.dataset.t = go.textContent; go.textContent = "Un momento…"; } if(er) er.textContent = "";
    try{ await fn(); acc.busy = false; if(okMsg) toast(okMsg); renderAccount(); }
    catch(e){
      acc.busy = false;
      const er2 = document.getElementById("accErr"), go2 = document.getElementById("accGo");
      if(er2) er2.textContent = (e && e.message) || String(e);
      if(go2){ go2.disabled = false; go2.textContent = go2.dataset.t || "Aceptar"; }
    }
  }
  const accVal = id => { const x = document.getElementById(id); return x ? x.value : ""; };
  async function onAccAction(act){
    if(act === "view-main"){ acc.view = null; renderAccount(); return; }
    if(act === "view-pass" || act === "view-rec" || act === "view-forgot"){ acc.view = act.slice(5); renderAccount(); return; }
    if(act === "do-pass"){
      if(accVal("accNew") !== accVal("accNew2")){ document.getElementById("accErr").textContent = "Las dos claves nuevas no coinciden."; return; }
      return accRun(async () => { await changePassword(accVal("accCur"), accVal("accNew")); acc.view = null; }, "Clave cambiada");
    }
    if(act === "do-rec") return accRun(async () => { acc.newCode = await makeRecovery(accVal("accCur")); acc.view = null; });
    if(act === "do-forgot"){
      if(accVal("accNew") !== accVal("accNew2")){ document.getElementById("accErr").textContent = "Las dos claves nuevas no coinciden."; return; }
      return accRun(async () => { await resetWithRecovery(accVal("accUser"), accVal("accRecCode"), accVal("accNew")); acc.view = null; acc.fresh = true; if(activeId === null) renderHome(false); }, "Clave restablecida");
    }
    if(act === "copycode"){ try{ await navigator.clipboard.writeText(acc.newCode); toast("Código copiado"); }catch(_){ toast("Selecciónalo y cópialo a mano"); } return; }
    if(act === "dlcode"){
      const blob = new Blob(["Sonarium · clave de recuperación\nUsuario: " + cloud.user + "\nCódigo: " + acc.newCode + "\n\nGuárdalo en un lugar seguro. Con este código puedes restablecer tu clave si la olvidas.\n"], { type:"text/plain" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "sonarium-recuperacion-" + cloud.user + ".txt";
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return;
    }
    if(act === "donecode"){ acc.newCode = null; acc.suggestRec = false; renderAccount(); toast("Listo, tu cuenta está protegida"); return; }
    if(act.indexOf("th-") === 0){ setThemePref(act.slice(3)); renderAccount(); }
    else if(act === "install"){ if(installEvt){ installEvt.prompt(); installEvt.userChoice.finally(() => { installEvt = null; renderAccount(); }); } }
    else if(act === "tour"){ closeAccount(); setTimeout(() => startTour("casa"), 450); }
    else if(act === "guide"){ closeAccount(); setTimeout(() => openGuide(), 300); }
    else if(act === "notebooks"){ closeAccount(); setTimeout(nbOpenScreen, 260); }
    else if(act === "sync"){ cloudSync({ all:true }); toast("Sincronizando…"); }
    else if(act === "replace"){
      const ok = await askDialog({ title:"Reemplazar la nube", danger:true, ok:"Reemplazar",
        text:"La nube quedará exactamente como lo que tienes en este dispositivo (tus cuadernos incluidos). Úsalo solo si lo de la nube se dañó o si lo que ves aquí es lo correcto." });
      if(ok){ await cloudSync({ replace:true }); renderAccount(); }
    }
    else if(act === "logout"){
      if(nbx.items.length){
        // antes de quitar los cuadernos de este equipo se confirma que todo quedó en la nube
        toast("Guardando tus cuadernos en la nube…");
        try{ await Promise.race([cloudSync({ all:true }), new Promise(r => setTimeout(r, 8000))]); }catch(e){}
        let n = 0; while(cloud.busy && n++ < 40) await new Promise(r => setTimeout(r, 250));
        if(cloud.status !== "ok"){
          const go = await askDialog({ title:"Hay cuadernos sin subir", danger:true, ok:"Cerrar igual",
            text:"No pude confirmar que tus cuadernos estén guardados en la nube (¿sin conexión?). Si cierras sesión ahora, los cambios que no se hayan subido se perderán de este dispositivo." });
          if(!go) return;
        }
      }
      endSession(false, true); renderAccount(); toast("Sesión cerrada");
    }
    else if(act === "logoutwipe"){
      const ok = await askDialog({ title:"Cerrar sesión y borrar", danger:true, ok:"Cerrar y borrar",
        text:"Se cierra la sesión y se borran las canciones guardadas en este dispositivo. Siguen en la nube, y las recuperas al volver a entrar." });
      if(ok){ endSession(true); renderAccount(); renderHome(true); toast("Dispositivo limpio"); }
    }
  }

  /* ---------------- modal crear/editar ---------------- */
  function openModal(song){
    editingId = song ? song.id : null;
    document.getElementById("modalTitle").textContent = song ? "Editar canción" : "Nueva canción";
    el.fieldTitle.value = song ? song.title : "";
    el.fieldArtist.value = song ? (song.artist || "") : "";
    el.fieldKey.value = song ? (song.key || "") : "";
    document.getElementById("fieldTags").value = song ? tagsOf(song).join(", ") : "";
    el.fieldBody.value = song ? song.body : "";
    selectedColor = song ? (song.color || PALETTE[0].hex) : PALETTE[songs.filter(s=>!s.trashedAt).length % PALETTE.length].hex;
    buildSwatches();
    dupAck = false; updateDupHint();
    // «Versiones anteriores» solo existe al editar una canción, no al crear una nueva
    const hb = document.getElementById("histBtn"); if(hb) hb.style.display = editingId ? "" : "none";
    el.modalVeil.classList.add("open");
    el.fieldTitle.focus();
  }
  function closeModal(){ el.modalVeil.classList.remove("open"); }
  const normTitle = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  let dupAck = false;
  function findDuplicate(){
    const t = normTitle(el.fieldTitle.value);
    if(!t) return null;
    return songs.find(s => !s.trashedAt && s.id !== editingId && normTitle(s.title) === t) || null;
  }
  function updateDupHint(){
    const hint = document.getElementById("titleHint"), btn = document.getElementById("saveModal");
    const d = findDuplicate();
    if(!d){ hint.hidden = true; dupAck = false; btn.textContent = "Guardar canción"; return; }
    const where = pathLabel(effFolder(d));
    hint.hidden = false;
    hint.textContent = "⚠ Ya tienes «" + d.title + "»" + (d.artist ? " de " + d.artist : "") + (where ? " en " + where : "") + ".";
  }
  function saveModal(){
    const title = el.fieldTitle.value.trim();
    if(!title){ el.fieldTitle.focus(); return; }
    if(findDuplicate() && !dupAck){
      dupAck = true;
      document.getElementById("saveModal").textContent = "Guardar de todos modos";
      const h = document.getElementById("titleHint"); h.classList.remove("shake"); void h.offsetWidth; h.classList.add("shake");
      el.fieldTitle.focus();
      return;
    }
    dupAck = false;
    document.getElementById("saveModal").textContent = "Guardar canción";
    const data = {
      title,
      artist: el.fieldArtist.value.trim(),
      key: el.fieldKey.value.trim(),
      body: el.fieldBody.value,
      color: selectedColor
    };
    const tg = parseTags(document.getElementById("fieldTags").value);
    if(tg.length) data.tags = tg;
    if(editingId){
      const idx = songs.findIndex(s => s.id === editingId);
      if(idx === -1){
        const folderId = (loc.type === "folder" && !el.searchInput.value.trim()) ? loc.id : null;
        songs.unshift(Object.assign({ id: editingId, folderId }, data));
      } else {
        if(!data.tags) delete songs[idx].tags;
        histPush(songs[idx], data);
        songs[idx] = Object.assign(songs[idx], data);
      }
      persist();
      closeModal();
      if(activeId === editingId) openSong(editingId);
      renderHome();
    } else {
      const id = uid("s-");
      const folderId = (loc.type === "folder" && !el.searchInput.value.trim()) ? loc.id : null;
      songs.unshift(Object.assign({ id, folderId }, data));
      if(loc.type === "space"){ const sp = spaces.find(x => x.id === loc.id); if(sp){ sp.songIds = sp.songIds || []; sp.songIds.push(id); } }
      persist();
      closeModal();
      goHome();
    }
  }

  /* ---------------- eliminar / papelera ---------------- */
  function askDelete(id){
    pendingDeleteId = id;
    const song = songs.find(s => s.id === id);
    el.confirmText.textContent = song
      ? `¿Seguro que quieres eliminar "${song.title}"? Se guardará en la papelera ${TRASH_DAYS} días antes de borrarse para siempre.`
      : `¿Seguro que quieres eliminar esta canción? Se guardará en la papelera ${TRASH_DAYS} días antes de borrarse para siempre.`;
    el.confirmVeil.classList.add("open");
  }
  function closeConfirm(){ el.confirmVeil.classList.remove("open"); pendingDeleteId = null; }
  function confirmDelete(){
    if(!pendingDeleteId) return closeConfirm();
    const song = songs.find(s => s.id === pendingDeleteId);
    if(song) song.trashedAt = Date.now();
    persist();
    if(activeId === pendingDeleteId) goHome(); else renderHome();
    closeConfirm();
  }

  function renderTrash(){
    cleanupTrash();
    const list = trashedSongs();
    if(list.length === 0){
      el.trashList.innerHTML = `<div class="trash-empty">La papelera está vacía.</div>`;
    } else {
      el.trashList.innerHTML = list.map(s => `
        <div class="trash-item">
          <div class="info">
            <div class="t">${escapeHtml(s.title)}</div>
            <div class="d">${daysLeft(s.trashedAt)} día(s) antes de borrarse para siempre</div>
          </div>
          <div class="btns">
            <button data-restore="${attr(s.id)}">Restaurar</button>
            <button class="del" data-purge="${attr(s.id)}">Eliminar ya</button>
          </div>
        </div>
      `).join("");
    }
    updateTrashBadge();
  }
  function openTrash(){ renderTrash(); el.trashVeil.classList.add("open"); }
  function closeTrash(){ el.trashVeil.classList.remove("open"); }

  /* ---------------- exportar / importar ---------------- */
  function exportSongs(){
    try{ localStorage.setItem("sonarium.respaldo", String(Date.now())); }catch(e){}
    const blob = new Blob([JSON.stringify(currentState(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const curNb = typeof nbGet === "function" ? nbGet(nbActive) : null;
    const dlName = (nbActive === NB_MAIN && (!curNb || curNb.name === "Mi cuaderno"))
      ? "mi-cancionero.json"
      : "sonarium-" + (slug((curNb && curNb.name) || "") || "mi-cancionero") + ".json";
    a.href = url;
    a.download = dlName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  /* Lee un archivo de texto (ChordPro .cho/.crd/.pro/.chordpro o .txt) y lo vuelve una canción */
  function songFromText(name, text){
    text = String(text || "").replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "");
    const meta = {}, keep = [];
    text.split("\n").forEach(l => {
      const m = /^\s*\{\s*(title|t|artist|subtitle|st|key|capo)\s*:\s*(.*?)\s*\}\s*$/i.exec(l);
      if(m){
        const k = m[1].toLowerCase();
        meta[k === "t" ? "title" : (k === "st" || k === "subtitle") ? "artist" : k] = m[2];
      } else keep.push(l);
    });
    let body = keep.join("\n").replace(/^\n+|\s+$/g, "");
    if(!/\[[A-Ga-g][^\]\n]*\]/.test(body) && chordSheetScore(body) >= 2) body = convertChordSheet(body);
    body = normalizeBracketChords(body);
    const title = (meta.title || name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ")).trim().slice(0, 120);
    if(!title || !body) return null;
    return { id: uid("s-"), folderId: null, title, artist: (meta.artist || "").slice(0, 160), key: (meta.key || "").slice(0, 12), body, color: PALETTE[Math.floor(Math.random() * PALETTE.length)].hex };
  }
  function readFileText(f){
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result || "")); r.onerror = () => rej(r.error); r.readAsText(f); });
  }
  async function importSongs(files){
    files = Array.from(files && files.length !== undefined ? files : [files]);
    let n = 0, bad = 0;
    const now = Date.now(), revived = new Set();
    const put = (k, arr, o) => {
      o.updatedAt = now;
      revived.add(k + ":" + o.id);
      const i = arr.findIndex(x => x.id === o.id);
      if(i >= 0) arr[i] = o; else arr.push(o);
    };
    for(const f of files){
      try{
        const text = await readFileText(f);
        if(/\.json$/i.test(f.name) || f.type === "application/json"){
          const parsed = JSON.parse(text);
          const inc = Array.isArray(parsed) ? { songs: parsed } : parsed;
          if(!inc || !Array.isArray(inc.songs)) throw new Error("formato inválido");
          (inc.folders || []).forEach(x => {
            if(x && typeof x.id === "string" && x.id && typeof x.name === "string" && x.name){
              x.color = safeColor(x.color);
              put("f", folders, x);
            }
          });
          inc.songs.forEach(x => {
            if(x && typeof x.id === "string" && x.id && typeof x.title === "string" && x.title){
              x.color = safeColor(x.color);
              if(x.body != null) x.body = String(x.body);
              if(x.artist != null) x.artist = String(x.artist);
              if(x.key != null) x.key = String(x.key);
              put("s", songs, x); n++;
            }
          });
          (inc.spaces || []).forEach(sp => { if(sp && typeof sp.id === "string" && sp.id && sp.expiresAt) put("e", spaces, sp); });
        } else {
          const song = songFromText(f.name, text);
          if(song){ song.updatedAt = now; songs.unshift(song); n++; } else bad++;
        }
      }catch(e){ bad++; }
    }
    if(revived.size) tombs = tombs.filter(t => !revived.has(t.k + ":" + t.id));
    if(n){ persist(); goHome(); }
    if(!n) await askDialog({ title:"Importar canciones", text:"No se pudo importar. Sirven los respaldos .json de Sonarium y los archivos de texto o ChordPro (.cho, .crd, .pro, .txt).", ok:"Entendido" });
    else {
      const nbLbl = activeNbLabel();
      toast("Se importaron " + n + (n === 1 ? " canción" : " canciones") + (nbLbl ? " en «" + nbLbl + "»" : "") + (bad ? " · " + bad + " no se pudieron leer" : ""));
    }
  }
  /* Descarga la canción abierta en formato ChordPro (se abre en casi cualquier app de acordes) */
  function exportSongCho(){
    const s = songs.find(x => x.id === activeId); if(!s) return;
    const head = "{title: " + s.title + "}\n" + (s.artist ? "{artist: " + s.artist + "}\n" : "") + (s.key ? "{key: " + s.key + "}\n" : "") + "\n";
    const blob = new Blob([head + (s.body || "") + "\n"], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = (s.title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "cancion") + ".cho";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Canción descargada (.cho)");
  }

  /* ---------------- convertir "acordes sobre letra" a [acordes] ---------------- */
  const ES_ROOTS = { do:"C", re:"D", mi:"E", fa:"F", sol:"G", la:"A", si:"B" };
  function parseChordToken(tok){
    const m = tok.match(/^(Do|Re|Mi|Fa|Sol|La|Si|do|re|mi|fa|sol|la|si|[A-G])(#|b)?(.*)$/);
    if(!m) return null;
    let root = m[1], acc = m[2] || "", rest = m[3] || "";
    let letter, minorByCase = false;
    if(ES_ROOTS[root.toLowerCase()] && root.length > 1 || ES_ROOTS[root]){
      letter = ES_ROOTS[root.toLowerCase()];
      if(root === root.toLowerCase()) minorByCase = true;
    } else if(/^[A-G]$/.test(root)){
      letter = root;
    } else return null;
    rest = rest.replace(/^-/, "m").replace(/min/, "m").replace(/-/g, "");
    if(!/^(m|maj|M|sus|dim|aug|add|\+|\d|\/[A-G][#b]?)*$/.test(rest)) return null;
    if(minorByCase && !rest.startsWith("m")) rest = "m" + rest;
    return letter + acc + rest;
  }
  /* marcas que suelen acompañar a los acordes y que no son acordes: barras de compás, repeticiones, N.C. */
  const CH_NOISE = /^(\|{1,2}|:\|{1,2}|\|{1,2}:|\(?x\d+\)?|\(?\d+x\)?|\(?bis\)?|n\.?c\.?|[-–—/.]+|[()]+)$/i;
  const SEC_WORDS = "intro|introducci[oó]n|verso|estrofa|coro|puente|final|solo|pre-?coro|estribillo|interludio|instrumental|outro|verse|chorus|bridge";
  const SEC_ONLY = new RegExp("^\\s*\\[?\\s*((?:" + SEC_WORDS + ")\\s*\\d*)\\s*\\]?\\s*:?\\s*$", "i");
  const SEC_PREFIX = new RegExp("^(\\s*)((?:" + SEC_WORDS + ")\\s*\\d*)\\s*:\\s+(?=\\S)", "i");
  const cleanTok = t => t.replace(/^[(\[]+/, "").replace(/[)\],;.]+$/, "");
  const LOW_ES = /^(do|re|mi|fa|sol|la|si)$/;
  // devuelve los acordes de una línea (con su posición) o null si la línea no es de acordes
  function chordsOfLine(line){
    const work = line.replace(/\t/g, "    ");
    const found = []; let sawUpper = false, sawLowEs = false; const re = /\S+/g; let m;
    while((m = re.exec(work))){
      const raw = m[0];
      if(CH_NOISE.test(raw)) continue;
      const tok = cleanTok(raw), c = tok ? parseChordToken(tok) : null;
      if(c === null) return null;
      if(LOW_ES.test(tok)) sawLowEs = true; else sawUpper = true;
      found.push({ idx: m.index + (raw.length - raw.replace(/^[(\[]+/, "").length), chord: c });
    }
    if(!found.length) return null;
    // "la si mi" en minúsculas casi siempre es letra, no acordes
    if(sawLowEs && !sawUpper) return null;
    return found;
  }
  function isChordLine(line){ return chordsOfLine(line) !== null; }
  function sectionLabel(line){ const m = SEC_ONLY.exec(line); return m ? m[1].trim().replace(/^./, c => c.toUpperCase()) : null; }
  function convertChordSheet(text){
    const lines = text.replace(/\r\n?/g, "\n").split("\n");
    const out = [];
    for(let i = 0; i < lines.length; i++){
      let line = lines[i];
      const lab = sectionLabel(line);
      if(lab && !chordsOfLine(line)){ out.push("{c: " + lab + "}"); continue; }
      const pre = SEC_PREFIX.exec(line);
      if(pre && chordsOfLine(line.slice(pre[0].length))){ out.push("{c: " + pre[2].trim().replace(/^./, c => c.toUpperCase()) + "}"); line = line.slice(pre[0].length); }
      const found = chordsOfLine(line);
      if(found){
        const next = lines[i+1];
        if(!pre && next !== undefined && next.trim() !== "" && !isChordLine(next) && !sectionLabel(next)){
          let lyric = next.replace(/\t/g, "    ");
          for(let k = found.length - 1; k >= 0; k--){
            const f = found[k];
            if(lyric.length < f.idx) lyric = lyric.padEnd(f.idx, " ");
            lyric = lyric.slice(0, f.idx) + "[" + f.chord + "]" + lyric.slice(f.idx);
          }
          out.push(lyric);
          i++;
        } else {
          out.push(found.map(f => "[" + f.chord + "]").join(" "));
        }
      } else {
        out.push(line);
      }
    }
    return out.join("\n");
  }
  // ¿el texto parece "acordes sobre la letra"? (para ofrecer convertirlo al pegar)
  function chordSheetScore(text){
    const lines = String(text).replace(/\r\n?/g, "\n").split("\n"); let n = 0;
    for(let i = 0; i < lines.length - 1; i++) if(isChordLine(lines[i]) && lines[i+1].trim() && !isChordLine(lines[i+1]) && !/\[[A-G]/.test(lines[i+1])) n++;
    return n;
  }
  // Normaliza los acordes que ya están entre corchetes: [D-] -> [Dm], [Do] -> [C], etc.
  function normChord(c){
    const n = parseChordToken(String(c).trim());
    return n === null ? c : n;
  }
  function normalizeBracketChords(text){
    return text.replace(/\[([^\]\n]*)\]/g, (m, c) => "[" + normChord(c) + "]");
  }
  el.fieldBody.addEventListener("paste", e => {
    const t = ((e.clipboardData || window.clipboardData).getData("text")) || "";
    if(chordSheetScore(t) < 2) return;
    setTimeout(async () => {
      const ok = await askDialog({ title:"Parece una canción con los acordes sobre la letra", text:"¿La convierto al formato de Sonarium, con cada acorde dentro de la letra, justo donde se toca?", ok:"Convertir" });
      if(!ok) return;
      el.fieldBody.value = normalizeBracketChords(convertChordSheet(el.fieldBody.value));
      toast("Acordes convertidos");
    }, 60);
  });
  document.getElementById("convertBtn").addEventListener("click", () => {
    const before = el.fieldBody.value;
    const after = normalizeBracketChords(convertChordSheet(before));
    el.fieldBody.value = after;
    toast(after !== before ? "Acordes convertidos" : "No encontré acordes por convertir");
  });


  /* ---------------- diagramas de acordes (guitarra, ukulele, piano) ---------------- */
  const CD = (function(){
    const PCS = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
    const pcOf = n => { const m = /^([A-G])(#|b)?$/.exec(n); return m ? (PCS[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + 12) % 12 : null; };
    function parse(name){
      const parts = String(name).trim().split("/");
      const m = /^([A-G](?:#|b)?)(.*)$/.exec(parts[0]); if(!m) return null;
      const root = pcOf(m[1]); if(root == null) return null;
      let bass = root;
      if(parts[1] !== undefined){ const b = pcOf(parts[1].trim()); if(b == null) return null; bass = b; }
      let r = m[2].replace(/[()\s]/g, "");
      let iv = null, min = false, dim = false, aug = false, half = false, sus = null, seventh = null;
      const add = [], flats = {};
      if(r === "5") iv = [0, 7];
      else {
        let mm = /^(m(?!aj)|min|-)/.exec(r); if(mm){ min = true; r = r.slice(mm[0].length); }
        if(/^(dim|°|o)/.test(r)){ dim = true; r = r.replace(/^(dim|°|o)/, ""); }
        else if(/^(aug|\+)/.test(r)){ aug = true; r = r.replace(/^(aug|\+)/, ""); }
        else if(/^ø/.test(r)){ half = true; r = r.slice(1); }
        let mj = /^(maj|M|Δ)(7|9|11|13)?/.exec(r);
        if(mj){ r = r.slice(mj[0].length); seventh = 11; const e = mj[2]; if(e >= 9) add.push(2); if(e >= 11) add.push(5); if(e >= 13) add.push(9); }
        else { const nm = /^(7|9|11|13)/.exec(r); if(nm){ r = r.slice(nm[0].length); seventh = (dim && !half && nm[1] === "7") ? 9 : 10; const e = +nm[1]; if(e >= 9) add.push(2); if(e >= 11) add.push(5); if(e >= 13) add.push(9); } }
        let guard = 0;
        while(r && guard++ < 8){
          let t;
          if((t = /^sus2/.exec(r))) sus = 2;
          else if((t = /^sus4?/.exec(r))) sus = 5;
          else if((t = /^add(9|2)/.exec(r))) add.push(2);
          else if((t = /^add(11|4)/.exec(r))) add.push(5);
          else if((t = /^6/.exec(r))) add.push(9);
          else if((t = /^b5/.exec(r))) flats.five = 6;
          else if((t = /^#5/.exec(r))) flats.five = 8;
          else if((t = /^b9/.exec(r))) add.push(1);
          else if((t = /^#9/.exec(r))) add.push(3);
          else if((t = /^#11/.exec(r))) add.push(6);
          else if((t = /^b13/.exec(r))) add.push(8);
          else if((t = /^(7|9)/.exec(r)) && seventh == null) { seventh = 10; if(t[1] === "9") add.push(2); }
          else return null;
          r = r.slice(t[0].length);
        }
        if(r) return null;
        const third = sus != null ? sus : (min || dim || half ? 3 : 4);
        const five = flats.five != null ? flats.five : (dim || half ? 6 : aug ? 8 : 7);
        iv = [0, third, five];
        if(seventh != null) iv.push(seventh);
        add.forEach(x => iv.push(x));
        iv = iv.filter((x, i) => iv.indexOf(x) === i);
        // la quinta es opcional cuando el acorde ya tiene 4 o más notas
        var fifthOpt = iv.length >= 4 ? five : null;
      }
      const pcs = new Set(iv.map(x => (root + x) % 12));
      const must = new Set(pcs);
      if(typeof fifthOpt !== "undefined" && fifthOpt != null) must.delete((root + fifthOpt) % 12);
      if(iv.length === 2){ /* power chord: quinta incluida */ }
      pcs.add(bass); must.add(root);
      return { root, bass, pcs, must, iv: iv.map(x => (root + x) % 12), slash: bass !== root };
    }
    const TUN = { guitar: [4, 9, 2, 7, 11, 4], ukulele: [7, 0, 4, 9] };
    function evaluate(f, tun, info, instr){
      const n = tun.length, snd = [];
      for(let i = 0; i < n; i++) if(f[i] >= 0) snd.push(i);
      if(snd.length < (instr === "guitar" ? 4 : 3)) return null;
      for(let k = 1; k < snd.length; k++) if(snd[k] !== snd[k-1] + 1) return null;
      const notes = new Set(); let lowPc = null;
      for(const i of snd){ const pc = (tun[i] + f[i]) % 12; if(!info.pcs.has(pc)) return null; notes.add(pc); if(lowPc === null) lowPc = pc; }
      for(const x of info.must) if(!notes.has(x)) return null;
      if(instr === "guitar" && lowPc !== info.bass) return null;
      const fr = snd.map(i => f[i]).filter(x => x > 0);
      const minF = fr.length ? Math.min(...fr) : 0, maxF = fr.length ? Math.max(...fr) : 0;
      let fingers = fr.length, barre = null;
      if(minF > 0){
        const at = snd.filter(i => f[i] === minF);
        if(at.length >= 3 || (at.length === 2 && at[0] === snd[0])){
          const a = at[0], b = at[at.length - 1];
          for(let i = a; i <= b; i++) if(f[i] === 0) return null;
          // la cejilla cubre desde la primera cuerda con ese traste; las cuerdas bajas silenciadas a su izquierda no cuentan
          barre = { a, b, f: minF };
          fingers = 1 + fr.filter(x => x > minF).length;
        }
      }
      if(fingers > 4) return null;
      const opens = snd.filter(i => f[i] === 0).length, mutes = n - snd.length;
      const score = snd.length * 1.6 - mutes * 0.4 + opens * 0.9 - minF * 0.9 - fingers * 0.4 - (maxF - minF) * 0.3 + (barre ? -0.8 : 0);
      return { frets: f.slice(), score, minF, maxF, barre };
    }
    function voicings(info, instr, limit){
      const tun = TUN[instr], n = tun.length, found = new Map();
      for(let w = 1; w <= 11; w++){
        const f = new Array(n);
        (function go(i){
          if(i === n){ const r = evaluate(f, tun, info, instr); if(r){ const k = r.frets.join(","); if(!found.has(k)) found.set(k, r); } return; }
          f[i] = -1; go(i + 1);
          if(w === 1){ f[i] = 0; go(i + 1); }
          for(let x = w; x <= w + 3; x++){ f[i] = x; go(i + 1); }
        })(0);
      }
      return [...found.values()].sort((a, b) => b.score - a.score).slice(0, limit || 6);
    }
    const cache = new Map();
    function forChord(name, instr){
      const k = instr + "|" + name;
      if(cache.has(k)) return cache.get(k);
      const info = parse(name); const v = info ? voicings(info, instr, 6) : [];
      cache.set(k, v); return v;
    }
    /* ---- dibujo ---- */
    function fretSvg(v, instr){
      const n = TUN[instr].length, gap = instr === "guitar" ? 20 : 26, L = 26, T = 30, RH = 22, rows = 5;
      const base = v.maxF <= 5 ? 1 : v.minF;
      const W = L + (n - 1) * gap + 18, H = T + rows * RH + 8;
      let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" fill="none" stroke="currentColor" stroke-width="1.2">`;
      for(let r = 0; r <= rows; r++) s += `<line x1="${L}" y1="${T + r * RH}" x2="${L + (n - 1) * gap}" y2="${T + r * RH}" opacity="${r === 0 && base === 1 ? 1 : .45}" stroke-width="${r === 0 && base === 1 ? 3.4 : 1.2}"/>`;
      for(let i = 0; i < n; i++) s += `<line x1="${L + i * gap}" y1="${T}" x2="${L + i * gap}" y2="${T + rows * RH}" opacity=".65"/>`;
      if(base > 1) s += `<text x="${L - 8}" y="${T + RH / 2 + 4}" text-anchor="end" fill="currentColor" stroke="none" font-size="12" font-weight="700">${base}</text>`;
      if(v.barre){ const b = v.barre, y = T + (b.f - base) * RH + RH / 2; s += `<rect x="${L + b.a * gap - 7}" y="${y - 7}" width="${(b.b - b.a) * gap + 14}" height="14" rx="7" class="cd-dot"/>`; }
      v.frets.forEach((f, i) => {
        const x = L + i * gap;
        if(f < 0) s += `<path d="M${x - 4} ${T - 16}l8 8m0 -8l-8 8" opacity=".8"/>`;
        else if(f === 0) s += `<circle cx="${x}" cy="${T - 12}" r="4.2" opacity=".85"/>`;
        else s += `<circle cx="${x}" cy="${T + (f - base) * RH + RH / 2}" r="7" class="cd-dot"/>`;
      });
      return s + "</svg>";
    }
    function pianoSvg(info){
      const WH = [0, 2, 4, 5, 7, 9, 11], kw = 17, N = 14, H = 78;
      const on = new Set(); info.iv.forEach(pc => { let a = ((pc - info.root) + 12) % 12 + info.root % 12; if(a >= 24) a -= 12; on.add(a); });
      // posición absoluta de la raíz dentro del primer octavo; las demás notas ascienden desde ella
      on.clear(); const r0 = info.root;
      info.iv.forEach(pc => { on.add(r0 + ((pc - r0 + 12) % 12)); });
      const bassAbs = info.bass;
      let s = `<svg viewBox="0 0 ${kw * N + 2} ${H + 2}" width="${kw * N + 2}" height="${H + 2}" role="img" stroke="currentColor" stroke-width="1">`;
      let wi = 0; const blacks = [];
      for(let a = 0; a < 24; a++){
        const pc = a % 12;
        if(WH.includes(pc)){
          const x = 1 + wi * kw, isRoot = a === r0, isOn = on.has(a) || (info.slash && a === bassAbs && false);
          s += `<rect x="${x}" y="1" width="${kw}" height="${H}" rx="2.5" class="cd-wk${isOn ? (isRoot ? " root" : " on") : ""}"/>`;
          wi++;
        } else blacks.push({ a, x: 1 + wi * kw - 5.5 });
      }
      blacks.forEach(b => { const isRoot = b.a === r0; s += `<rect x="${b.x}" y="1" width="11" height="${H * 0.6}" rx="2" class="cd-bk${on.has(b.a) ? (isRoot ? " root" : " on") : ""}"/>`; });
      return s + "</svg>";
    }
    return { parse, forChord, fretSvg, pianoSvg, TUN };
  })();

  const chordPop = document.createElement("div");
  chordPop.id = "chordPop"; chordPop.className = "chord-pop glass"; chordPop.hidden = true;
  chordPop.setAttribute("role", "dialog"); chordPop.setAttribute("aria-label", "Diagrama de acorde");
  document.body.appendChild(chordPop);
  const cpState = { name: "", idx: 0 };
  const cpInstr = () => { try{ const v = localStorage.getItem("sonarium.instr"); return v === "ukulele" || v === "piano" ? v : "guitar"; }catch(e){ return "guitar"; } };
  function closeChordPop(){ chordPop.hidden = true; document.querySelectorAll(".chord-tag.sel").forEach(n => n.classList.remove("sel")); }
  function paintChordPop(){
    const instr = cpInstr(), name = cpState.name, info = CD.parse(name);
    const tabs = [["guitar", "Guitarra"], ["ukulele", "Ukulele"], ["piano", "Piano"]].map(([k, l]) => `<button type="button" class="cp-tab${k === instr ? " on" : ""}" data-i="${k}">${l}</button>`).join("");
    let body = "", nav = "";
    if(!info) body = '<p class="cp-none">No tengo un diagrama para este acorde.</p>';
    else if(instr === "piano") body = '<div class="cp-fig">' + CD.pianoSvg(info) + "</div>";
    else {
      const list = CD.forChord(name, instr);
      if(!list.length) body = '<p class="cp-none">No encontré una digitación cómoda para este acorde.</p>';
      else {
        cpState.idx = ((cpState.idx % list.length) + list.length) % list.length;
        body = '<div class="cp-fig">' + CD.fretSvg(list[cpState.idx], instr) + "</div>";
        if(list.length > 1) nav = `<div class="cp-nav"><button type="button" data-n="-1" aria-label="Posición anterior">‹</button><span>Posición ${cpState.idx + 1} de ${list.length}</span><button type="button" data-n="1" aria-label="Posición siguiente">›</button></div>`;
      }
    }
    const NAMES = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
    const notes = info ? info.iv.map(pc => toNotation(NAMES[pc])).join(" · ") : "";
    chordPop.innerHTML = `<div class="cp-head"><b>${escapeHtml(toNotation(name))}</b><button type="button" class="cp-x" aria-label="Cerrar">✕</button></div><div class="cp-tabs">${tabs}</div>${body}${nav}${notes ? `<div class="cp-notes">Notas: ${escapeHtml(notes)}</div>` : ""}`;
  }
  function placeChordPop(anchor){
    chordPop.hidden = false;
    if(window.innerWidth <= 640){ chordPop.style.left = ""; chordPop.style.top = ""; return; }
    const r = anchor.getBoundingClientRect(), w = chordPop.offsetWidth, h = chordPop.offsetHeight;
    let x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
    let y = r.bottom + 8; if(y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 8);
    chordPop.style.left = x + "px"; chordPop.style.top = y + "px";
  }
  el.songRender.addEventListener("click", e => {
    const t = e.target.closest(".chord-tag");
    if(!t || !t.dataset.ch || document.body.classList.contains("stage")) return;
    e.stopPropagation();
    if(!chordPop.hidden && cpState.name === t.dataset.ch && t.classList.contains("sel")){ closeChordPop(); return; }
    document.querySelectorAll(".chord-tag.sel").forEach(n => n.classList.remove("sel"));
    t.classList.add("sel"); cpState.name = t.dataset.ch; cpState.idx = 0;
    paintChordPop(); placeChordPop(t);
  });
  chordPop.addEventListener("click", e => {
    const b = e.target.closest("button"); if(!b) return;
    if(b.classList.contains("cp-x")) return closeChordPop();
    if(b.dataset.i){ try{ localStorage.setItem("sonarium.instr", b.dataset.i); }catch(_){} cpState.idx = 0; const a = document.querySelector(".chord-tag.sel"); paintChordPop(); if(a) placeChordPop(a); }
    else if(b.dataset.n){ cpState.idx += +b.dataset.n; paintChordPop(); }
  });
  document.addEventListener("click", e => { if(!chordPop.hidden && !e.composedPath().includes(chordPop) && !e.target.closest(".chord-tag")) closeChordPop(); });
  document.addEventListener("keydown", e => { if(e.key === "Escape" && !chordPop.hidden) closeChordPop(); });
  window.addEventListener("scroll", () => { if(!chordPop.hidden && window.innerWidth > 640) closeChordPop(); }, { passive: true, capture: true });

  /* ---------------- modo proyección (letra sin acordes, para proyector o TV) ---------------- */
  const PROJ_RECV = /[?&]proyeccion\b/.test(location.search);
  let projBC = null; try{ if("BroadcastChannel" in window) projBC = new BroadcastChannel("sonarium-proj"); }catch(e){}
  const proj = { on:false, slides:[], i:0, black:false, scale:1, remote:false, hideT:0 };
  const projEl = document.createElement("div");
  projEl.id = "projVeil"; projEl.hidden = true; if(PROJ_RECV) projEl.classList.add("recv");
  projEl.innerHTML = '<div class="pj-stage"><div class="pj-label"></div><div class="pj-text"></div></div><div class="pj-foot"></div>'
    + '<div class="pj-ctl glass"><button data-a="prev" title="Anterior (←)" aria-label="Anterior">‹</button><button data-a="next" title="Siguiente (→ o espacio)" aria-label="Siguiente">›</button>'
    + '<button data-a="chorus" class="pj-chorus" title="Ir al coro y volver (C)" aria-label="Ir al coro" hidden>Coro</button><button data-a="black" title="Pantalla en negro (B)" aria-label="Pantalla en negro">⬛</button><button data-a="smaller" title="Letra más pequeña (−)" aria-label="Letra más pequeña">A−</button><button data-a="bigger" title="Letra más grande (+)" aria-label="Letra más grande">A+</button>'
    + '<button data-a="win" title="Abrir en otra ventana (para el proyector)" aria-label="Abrir en otra ventana">🪟</button><button data-a="close" title="Cerrar (Esc)" aria-label="Cerrar">✕</button></div>';
  document.body.appendChild(projEl);
  function projSlides(song){
    const out = [{ label:"", title:true, lines:[song.title].concat(song.artist ? [artistLabel(song.artist)] : []) }];
    let cur = [], inCh = false, label = "";
    const flush = () => { for(let k = 0; k < cur.length; k += 4) out.push({ label: k === 0 && inCh ? label : "", chorus: inCh, lines: cur.slice(k, k + 4) }); cur = []; };
    splitInlineDirectives((song.body || "").split("\n")).forEach(l => {
      const dm = /^\s*\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/i.exec(l);
      if(dm){
        const d = dm[1].toLowerCase();
        if(d === "soc" || d === "start_of_chorus"){ flush(); inCh = true; label = (dm[2] || "Coro").trim(); }
        else if(d === "eoc" || d === "end_of_chorus"){ flush(); inCh = false; label = ""; }
        return;
      }
      const t = parseLine(l).lyric.trim();
      if(!t){ if(!inCh) flush(); return; }
      cur.push(t);
    });
    flush();
    return out;
  }
  function projFit(){
    const tx = projEl.querySelector(".pj-text"), box = projEl.querySelector(".pj-stage");
    let px = Math.min(innerWidth * .062, innerHeight * .13) * proj.scale;
    tx.style.fontSize = px + "px";
    let n = 0;
    while(n++ < 45 && px > 14 && (tx.getBoundingClientRect().height > box.clientHeight * .8 || tx.scrollWidth > box.clientWidth)){ px *= .94; tx.style.fontSize = px + "px"; }
  }
  function projPaint(s, foot){
    projEl.querySelector(".pj-label").textContent = s.label || "";
    const tx = projEl.querySelector(".pj-text");
    tx.className = "pj-text" + (s.title ? " title" : "");
    tx.innerHTML = s.lines.map((l, k) => `<div${s.title && k ? ' class="sub"' : ""}>${escapeHtml(l)}</div>`).join("");
    projEl.querySelector(".pj-foot").textContent = foot || "";
    projEl.classList.toggle("black", proj.black);
    projFit();
  }
  function projSend(extra){
    if(!projBC || !proj.remote) return;
    const s = proj.slides[proj.i]; if(!s) return;
    try{ projBC.postMessage(Object.assign({ t:"state", label:s.label, lines:s.lines, title:!!s.title, black:proj.black, scale:proj.scale }, extra || {})); }catch(e){}
  }
  function projRender(){
    const s = proj.slides[proj.i]; if(!s) return;
    projPaint(s, (proj.i + 1) + " / " + proj.slides.length);
    projChorusBtn();
    projSend();
  }
  // Coro: salta al coro (que a veces está escrito una sola vez) y vuelve a la diapositiva donde estabas
  function projChorus(){
    const cur = proj.slides[proj.i];
    if(proj.ret != null && cur && cur.chorus){ proj.i = proj.ret; proj.ret = null; proj.black = false; projRender(); return; }
    const k = proj.slides.findIndex(s => s.chorus);
    if(k < 0 || k === proj.i) return;
    proj.ret = proj.i; proj.i = k; proj.black = false; projRender();
  }
  function projChorusBtn(){
    const btn = projEl.querySelector(".pj-chorus"), has = proj.slides.some(s => s.chorus), cur = proj.slides[proj.i];
    if(proj.ret != null && !(cur && cur.chorus)) proj.ret = null;
    btn.hidden = !has || PROJ_RECV;
    const back = proj.ret != null;
    btn.textContent = back ? "↩ Volver" : "Coro"; btn.setAttribute("aria-label", back ? "Volver a donde estabas" : "Ir al coro");
  }
  function projGo(d){ const n = Math.max(0, Math.min(proj.slides.length - 1, proj.i + d)); if(n !== proj.i){ proj.i = n; proj.black = false; projRender(); } }
  function projCtl(){ projEl.classList.add("ctl"); clearTimeout(proj.hideT); proj.hideT = setTimeout(() => projEl.classList.remove("ctl"), 2600); }
  function projFull(){ try{ if(document.fullscreenElement) document.exitFullscreen(); else projEl.requestFullscreen && projEl.requestFullscreen(); }catch(e){} }
  function openProj(){
    const song = songs.find(s => s.id === activeId); if(!song) return;
    proj.slides = projSlides(song); proj.i = 0; proj.ret = null; proj.black = false; proj.on = true;
    projEl.hidden = false; projEl.classList.remove("recv"); document.body.classList.add("projecting");
    try{ projEl.requestFullscreen && projEl.requestFullscreen(); }catch(e){}
    projRender(); projCtl();
  }
  function closeProj(){
    if(!proj.on) return;
    proj.on = false; projEl.hidden = true; document.body.classList.remove("projecting");
    try{ if(document.fullscreenElement) document.exitFullscreen(); }catch(e){}
    if(projBC && proj.remote){ try{ projBC.postMessage({ t:"end" }); }catch(e){} }
  }
  function openProjWindow(){
    const w = window.open(location.pathname + "?proyeccion=1", "sonariumProj", "popup,width=1024,height=640");
    if(!w){ toast("El navegador bloqueó la ventana. Permite ventanas emergentes para este sitio."); return; }
    proj.remote = true;
    toast("Ventana abierta: arrástrala al proyector y pulsa F para pantalla completa");
    setTimeout(projSend, 900);
  }
  projEl.addEventListener("click", e => {
    const b = e.target.closest("button[data-a]");
    if(b){
      const a = b.dataset.a;
      if(a === "prev") projGo(-1); else if(a === "next") projGo(1);
      else if(a === "chorus") projChorus();
      else if(a === "black"){ proj.black = !proj.black; projRender(); }
      else if(a === "smaller" || a === "bigger"){ proj.scale = Math.max(.5, Math.min(1.6, proj.scale + (a === "bigger" ? .1 : -.1))); projRender(); }
      else if(a === "win") openProjWindow(); else if(a === "close") closeProj();
      projCtl(); return;
    }
    if(PROJ_RECV) return;
    if(e.target.closest(".pj-ctl")) return;
    projGo(e.clientX > innerWidth * .4 ? 1 : -1); projCtl();
  });
  projEl.addEventListener("mousemove", projCtl);
  projEl.addEventListener("touchstart", projCtl, { passive:true });
  window.addEventListener("resize", () => { if(!projEl.hidden) projFit(); });
  document.addEventListener("keydown", e => {
    if(projEl.hidden) return;
    const k = e.key; let used = true;
    if(k === "Escape"){ PROJ_RECV ? projFull() : closeProj(); }
    else if(PROJ_RECV){ if(k === "f" || k === "F") projFull(); else used = false; }
    else if(k === "ArrowRight" || k === " " || k === "PageDown" || k === "Enter" || k === "ArrowDown") projGo(1);
    else if(k === "ArrowLeft" || k === "PageUp" || k === "Backspace" || k === "ArrowUp") projGo(-1);
    else if(k === "Home"){ proj.i = 0; projRender(); } else if(k === "End"){ proj.i = proj.slides.length - 1; projRender(); }
    else if(k === "c" || k === "C") projChorus();
    else if(k === "b" || k === "B" || k === "."){ proj.black = !proj.black; projRender(); }
    else if(k === "f" || k === "F") projFull();
    else if(k === "+" || k === "=" || k === "-"){ proj.scale = Math.max(.5, Math.min(1.6, proj.scale + (k === "-" ? -.1 : .1))); projRender(); }
    else used = false;
    if(used){ e.preventDefault(); e.stopImmediatePropagation(); projCtl(); }
  }, true);
  if(PROJ_RECV){
    document.body.classList.add("projwin"); projEl.hidden = false; proj.on = true;
    projPaint({ label:"", title:true, lines:["Sonarium", "Esperando la letra…"] }, "");
    projEl.addEventListener("dblclick", projFull);
    if(projBC){
      projBC.onmessage = ev => {
        const d = ev.data || {};
        if(d.t === "state"){ proj.black = !!d.black; proj.scale = d.scale || 1; projPaint({ label:d.label, title:d.title, lines:d.lines }, ""); }
        else if(d.t === "end") projPaint({ label:"", title:true, lines:["Sonarium"] }, "");
      };
      projBC.postMessage({ t:"hello" });
    }
  } else if(projBC){
    projBC.onmessage = ev => { if(ev.data && ev.data.t === "hello" && proj.on){ proj.remote = true; projSend(); } };
  }
  const projBtn = document.getElementById("projBtn");
  if(projBtn) projBtn.addEventListener("click", openProj);

  /* ---------------- respaldo automático e historial de versiones (solo en este dispositivo) ---------------- */
  const BK = { db:null, last:0, lastData:"", timer:0 };
  function bkOpen(){
    if(BK.db) return Promise.resolve(BK.db);
    return new Promise(res => {
      if(!window.indexedDB) return res(null);
      let rq; try{ rq = indexedDB.open("sonarium-respaldo", 1); }catch(e){ return res(null); }
      rq.onupgradeneeded = () => { const d = rq.result; d.createObjectStore("snaps", { keyPath:"at" }); d.createObjectStore("hist", { keyPath:"id" }); };
      rq.onsuccess = () => { BK.db = rq.result; res(BK.db); };
      rq.onerror = rq.onblocked = () => res(null);
    });
  }
  function bkTx(store, mode, fn){
    return bkOpen().then(db => !db ? null : new Promise(res => {
      let out; try{
        const tx = db.transaction(store, mode), st = tx.objectStore(store);
        out = fn(st);
        tx.oncomplete = () => res(out && "result" in out ? out.result : out);
        tx.onerror = tx.onabort = () => res(null);
      }catch(e){ res(null); }
    }));
  }
  const bkAll = () => bkTx("snaps", "readonly", st => st.getAll()).then(r => (r || []).filter(x => (x.nb || NB_MAIN) === nbActive).sort((a, b) => b.at - a.at));
  function bkPayload(){ return JSON.stringify({ songs, folders, spaces }); }
  function bkPrune(){
    return bkAll().then(list => {
      const keep = new Set(), day = {}, now = Date.now();
      let recent = 0, manual = 0;
      list.forEach(s => {
        const d = new Date(s.at).toDateString();
        if(s.kind !== "auto"){ if(manual++ < 12) keep.add(s.at); return; }
        if(now - s.at < DAY_MS){ if(recent++ < 12) keep.add(s.at); }
        else if(now - s.at < 14 * DAY_MS && !day[d]){ day[d] = 1; keep.add(s.at); }
      });
      return bkTx("snaps", "readwrite", st => { list.forEach(s => { if(!keep.has(s.at)) st.delete(s.at); }); });
    });
  }
  function bkSnap(kind, label){
    const data = bkPayload();
    if(kind === "auto" && data === BK.lastData) return Promise.resolve(false);
    if(!songs.length && kind === "auto") return Promise.resolve(false);
    const rec = { at: Date.now(), nb: nbActive, kind, label: label || "", ns: songs.filter(s => !s.trashedAt).length, nf: folders.length, ne: spaces.length, data };
    BK.last = rec.at; BK.lastData = data;
    return bkTx("snaps", "readwrite", st => st.put(rec)).then(() => bkPrune()).then(() => true);
  }
  function bkSoon(){
    clearTimeout(BK.timer);
    BK.timer = setTimeout(() => { if(Date.now() - BK.last >= 15 * 60000) bkSnap("auto"); }, 25000);
  }
  document.addEventListener("visibilitychange", () => { if(document.hidden && Date.now() - BK.last >= 2 * 60000) bkSnap("auto"); });
  const _persist0 = persist; persist = function(){ const r = _persist0.apply(this, arguments); bkSoon(); if(cloud.user && !nbx.unlocked && nbActive === NB_MAIN && songs.length > 50) nbCheckUnlock(); return r; };
  setTimeout(() => { bkAll().then(l => { BK.last = l.length ? l[0].at : 0; if(!l.length || Date.now() - BK.last > 6 * 3600e3) bkSnap("auto", "al abrir"); else BK.lastData = l[0].data; }); }, 6000);

  const fmtWhen = at => { const d = new Date(at); return d.toLocaleDateString("es", { day:"numeric", month:"short" }) + " · " + d.toLocaleTimeString("es", { hour:"2-digit", minute:"2-digit" }); };
  const bkVeil = document.getElementById("backupVeil"), bkList = document.getElementById("backupList");
  function bkRender(){
    bkAll().then(list => {
      bkList.innerHTML = list.length ? list.map(s => `<div class="bk-row"><div class="bk-info"><b>${escapeHtml(fmtWhen(s.at))}</b><small>${s.ns} canciones · ${s.nf} carpetas · ${s.ne} espacios${s.kind === "auto" ? (s.label ? " · " + escapeHtml(s.label) : "") : " · " + escapeHtml(s.label || "copia manual")}</small></div><button class="glass-btn" data-bk="dl" data-at="${s.at}" title="Descargar esta copia">⬇</button><button class="glass-btn" data-bk="rs" data-at="${s.at}">Restaurar</button></div>`).join("")
        : '<p class="bk-empty">Todavía no hay copias. Se crean solas mientras usas Sonarium.</p>';
    });
  }
  function openBackups(){ bkVeil.classList.add("open"); bkRender(); }
  document.getElementById("backupClose").addEventListener("click", () => bkVeil.classList.remove("open"));
  bkVeil.addEventListener("click", e => { if(e.target === bkVeil) bkVeil.classList.remove("open"); });
  document.getElementById("backupNow").addEventListener("click", () => { BK.lastData = ""; bkSnap("manual", "copia manual").then(() => { bkRender(); toast("Copia guardada"); }); });
  bkList.addEventListener("click", async e => {
    const b = e.target.closest("button[data-bk]"); if(!b) return;
    const at = +b.dataset.at, snap = (await bkAll()).find(s => s.at === at); if(!snap) return;
    if(b.dataset.bk === "dl"){
      const blob = new Blob([snap.data], { type:"application/json" }), a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "sonarium-copia-" + new Date(at).toISOString().slice(0, 16).replace(/[:T]/g, "-") + ".json";
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return;
    }
    const ok = await askDialog({ title:"¿Restaurar esta copia?", text:"Tu repertorio volverá a como estaba el " + fmtWhen(at) + " (" + snap.ns + " canciones).", extra:"Antes de restaurar guardo una copia de cómo está ahora, por si cambias de opinión.", ok:"Restaurar" });
    if(!ok) return;
    await bkSnap("manual", "antes de restaurar");
    let st; try{ st = JSON.parse(snap.data); }catch(err){ toast("Esa copia está dañada"); return; }
    const now = Date.now(), ids = { s:new Set((st.songs || []).map(x => x.id)), f:new Set((st.folders || []).map(x => x.id)), e:new Set((st.spaces || []).map(x => x.id)) };
    const gone = [];
    [["s", songs], ["f", folders], ["e", spaces]].forEach(([k, arr]) => arr.forEach(o => { if(!ids[k].has(o.id)) gone.push({ k, id:o.id, at:now }); }));
    const T = [["s", st.songs || []], ["f", st.folders || []], ["e", st.spaces || []]];
    T.forEach(([, arr]) => arr.forEach(o => { o.updatedAt = now; }));
    const keepTombs = tombs.filter(t => !(ids[t.k] && ids[t.k].has(t.id)));
    applyState({ songs: st.songs || [], folders: st.folders || [], spaces: st.spaces || [], tombs: keepTombs.concat(gone), meta });
    persist();
    bkVeil.classList.remove("open");
    goHome(); toast("Copia restaurada");
  });
  document.getElementById("backupBtn").addEventListener("click", openBackups);
  document.getElementById("mobileBackup").addEventListener("click", openBackups);

  /* historial de versiones de una canción */
  function histPush(old, next){
    if(!old || !old.id) return;
    const same = ["title", "artist", "key", "body"].every(k => (old[k] || "") === (next[k] || ""));
    if(same) return;
    const ver = { at: Date.now(), title: old.title, artist: old.artist || "", key: old.key || "", body: old.body || "" };
    bkTx("hist", "readwrite", st => {
      const rq = st.get(old.id);
      rq.onsuccess = () => {
        const rec = rq.result || { id: old.id, list: [] };
        if(rec.list[0] && ver.at - rec.list[0].at < 2 * 60000) rec.list[0] = ver; else rec.list.unshift(ver);
        rec.list = rec.list.slice(0, 25);
        st.put(rec);
      };
    });
  }
  const histVeil = document.getElementById("histVeil"), histList = document.getElementById("histList");
  document.getElementById("histBtn").addEventListener("click", () => {
    if(!editingId) return;
    histVeil.classList.add("open"); histList.innerHTML = "";
    bkTx("hist", "readonly", st => st.get(editingId)).then(rec => {
      const l = (rec && rec.list) || [];
      histList.innerHTML = l.length ? l.map((v, i) => `<div class="bk-row"><div class="bk-info"><b>${escapeHtml(fmtWhen(v.at))}</b><small>${escapeHtml((v.body || "").replace(/\[[^\]]*\]/g, "").split("\n").filter(x => x.trim() && !/^\s*\{/.test(x)).slice(0, 2).join(" · ").slice(0, 110))}</small></div><button class="glass-btn" data-h="${i}">Cargar</button></div>`).join("")
        : '<p class="bk-empty">Aún no hay versiones anteriores. Se guardan cada vez que cambias y guardas esta canción.</p>';
      histList._l = l;
    });
  });
  document.getElementById("histClose").addEventListener("click", () => histVeil.classList.remove("open"));
  histVeil.addEventListener("click", e => { if(e.target === histVeil) histVeil.classList.remove("open"); });
  histList.addEventListener("click", e => {
    const b = e.target.closest("button[data-h]"); if(!b) return;
    const v = (histList._l || [])[+b.dataset.h]; if(!v) return;
    el.fieldTitle.value = v.title; el.fieldArtist.value = v.artist; el.fieldKey.value = v.key; el.fieldBody.value = v.body;
    histVeil.classList.remove("open");
    toast("Versión cargada en el editor. Pulsa Guardar para quedarte con ella.");
  });

  /* ---------------- biblioteca compartida (pública, sin cuenta) ---------------- */
  const LIB = { items:[], last:null, more:false, loading:false, q:"", tab:"ex", timer:0, seq:0 };
  const libVeil = document.getElementById("libVeil"), libRes = document.getElementById("libRes"), libMsg = document.getElementById("libMsg");
  const libReported = () => { try{ return new Set(JSON.parse(localStorage.getItem("sonarium.reportadas") || "[]")); }catch(e){ return new Set(); } };
  async function libHash(title, artist){
    const d = await crypto.subtle.digest("SHA-256", te.encode(nrm(title.trim()) + "|" + nrm((artist || "").trim())));
    return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 20);
  }
  const libTokens = (t, a) => [...new Set(nrm(t + " " + (a || "")).split(/[^a-z0-9]+/).filter(w => w.length >= 2))].slice(0, 16);
  function libError(e){
    const c = String((e && e.code) || ""), m = String((e && e.message) || e);
    if(!navigator.onLine) return "Sin conexión. La biblioteca necesita internet.";
    if(/permission|denied/i.test(c + m)) return "La biblioteca todavía no está activada (faltan publicar las reglas en Firebase).";
    if(/index/i.test(m)) return "Firebase pide crear un índice para esta búsqueda.";
    return "No pude conectar con la biblioteca. Intenta de nuevo en un momento.";
  }
  function libSetTab(t){
    LIB.tab = t;
    libVeil.querySelectorAll(".lt").forEach(b => b.classList.toggle("on", b.dataset.lt === t));
    document.getElementById("libEx").hidden = t !== "ex"; document.getElementById("libSh").hidden = t !== "sh";
    if(t === "ex" && !LIB.items.length) libLoad(true); else if(t === "sh") libFillMine();
  }
  async function libLoad(reset){
    if(LIB.loading && !reset) return;
    const my = ++LIB.seq; LIB.loading = true;
    if(reset){ LIB.items = []; LIB.last = null; libRes.innerHTML = ""; }
    libMsg.textContent = "Cargando…";
    try{
      await fbLoad();
      const { collection, query, orderBy, limit, startAfter, where, getDocs } = cloud.fs;
      const col = collection(cloud.db, "biblioteca"), words = searchWords(LIB.q);
      let q;
      if(words.length) q = query(col, where("tokens", "array-contains", words.slice().sort((a, b) => b.length - a.length)[0]), limit(50));
      else q = query(col, orderBy("creado", "desc"), ...(LIB.last ? [startAfter(LIB.last)] : []), limit(30));
      const snap = await getDocs(q);
      if(my !== LIB.seq) return;
      const rep = libReported(), got = [];
      snap.forEach(d => { const v = d.data(); if(!rep.has(d.id)) got.push(Object.assign({ id:d.id }, v)); });
      if(words.length) LIB.items = got.filter(x => { const h = nrm(x.titulo + " " + (x.artista || "") + " " + (x.etiquetas || []).join(" ")); return words.every(w => h.includes(w)); });
      else { LIB.items = LIB.items.concat(got); LIB.last = snap.docs.length ? snap.docs[snap.docs.length - 1] : LIB.last; LIB.more = snap.docs.length >= 30; }
      if(words.length) LIB.more = false;
      libMsg.textContent = LIB.items.length ? "" : (words.length ? "No encontré nada con «" + LIB.q.trim() + "». Prueba con una palabra completa del título o del artista." : "Todavía no hay canciones compartidas. ¡Sé la primera persona en compartir una!");
      libPaint();
    }catch(e){ console.warn(e); libMsg.textContent = libError(e); }
    finally{ if(my === LIB.seq) LIB.loading = false; }
  }
  function libPaint(){
    libRes.innerHTML = LIB.items.map(x => {
      const lines = String(x.cuerpo || "").split("\n").filter(l => !/^\s*\{/.test(l)).slice(0, 12).join("\n");
      return `<div class="lib-row" data-id="${attr(x.id)}"><div class="lib-top"><div class="lib-main"><b>${escapeHtml(x.titulo)}</b><small>${escapeHtml([x.artista, x.tono ? "Tono " + x.tono : "", x.autor && x.autor !== "anónimo" ? "por " + x.autor : ""].filter(Boolean).join(" · "))}</small></div><button class="glass-btn" data-lib="prev">Ver</button><button class="glass-btn primary" data-lib="add">Añadir</button></div><div class="lib-prev" hidden><pre>${escapeHtml(lines)}</pre><button class="lib-rep" data-lib="rep" type="button">⚑ Reportar esta canción</button></div></div>`;
    }).join("") + (LIB.more ? '<button class="glass-btn lib-more" data-lib="more" type="button">Cargar más</button>' : "");
  }
  function libFillMine(){
    const sel = document.getElementById("libPick");
    const mine = songs.filter(s => !s.trashedAt).sort((a, b) => a.title.localeCompare(b.title, "es"));
    sel.innerHTML = mine.map(s => `<option value="${attr(s.id)}">${escapeHtml(s.title)}${s.artist ? " — " + escapeHtml(artistLabel(s.artist)) : ""}</option>`).join("");
    if(activeId && mine.some(s => s.id === activeId)) sel.value = activeId;
    try{ document.getElementById("libName").value = localStorage.getItem("sonarium.nombreBib") || ""; }catch(e){}
    document.getElementById("libOk").checked = false; document.getElementById("libShMsg").textContent = "";
  }
  async function libPublish(){
    const msg = document.getElementById("libShMsg"), s = songs.find(x => x.id === document.getElementById("libPick").value);
    if(!s){ msg.textContent = "Elige una canción."; return; }
    if(!document.getElementById("libOk").checked){ msg.textContent = "Marca la casilla para confirmar que puedes compartir esta letra."; return; }
    if((s.body || "").length > 20000){ msg.textContent = "Esta canción es demasiado larga para la biblioteca."; return; }
    const name = document.getElementById("libName").value.trim().slice(0, 30);
    try{ localStorage.setItem("sonarium.nombreBib", name); }catch(e){}
    const btn = document.getElementById("libPublish"); btn.disabled = true; msg.textContent = "Publicando…";
    try{
      await fbLoad();
      const { doc, getDoc, setDoc, serverTimestamp } = cloud.fs;
      const id = await libHash(s.title, s.artist), ref = doc(cloud.db, "biblioteca", id);
      if((await getDoc(ref)).exists()){ msg.textContent = "Esa canción ya está en la biblioteca. ¡Gracias de todos modos!"; return; }
      await setDoc(ref, { titulo: s.title.slice(0, 120), artista: (s.artist || "").slice(0, 160), tono: (s.key || "").slice(0, 12), cuerpo: s.body, etiquetas: (s.tags || []).slice(0, 8).map(t => String(t).slice(0, 24)), tokens: libTokens(s.title, s.artist), autor: name || "anónimo", creado: serverTimestamp(), derechos: true });
      msg.textContent = "¡Compartida! Ya la puede encontrar cualquier persona."; LIB.items = []; LIB.last = null;
    }catch(e){ console.warn(e); msg.textContent = libError(e); }
    finally{ btn.disabled = false; }
  }
  function openLibrary(tab){ libVeil.classList.add("open"); libSetTab(tab || "ex"); }
  document.getElementById("libClose").addEventListener("click", () => libVeil.classList.remove("open"));
  libVeil.addEventListener("click", e => { if(e.target === libVeil) libVeil.classList.remove("open"); });
  libVeil.querySelectorAll(".lt").forEach(b => b.addEventListener("click", () => libSetTab(b.dataset.lt)));
  document.getElementById("libSearch").addEventListener("input", e => { LIB.q = e.target.value; clearTimeout(LIB.timer); LIB.timer = setTimeout(() => libLoad(true), 450); });
  document.getElementById("libPublish").addEventListener("click", libPublish);
  libRes.addEventListener("click", async e => {
    const b = e.target.closest("[data-lib]"); if(!b) return;
    const row = b.closest(".lib-row"), a = b.dataset.lib;
    if(a === "more") return libLoad(false);
    const it = row && LIB.items.find(x => x.id === row.dataset.id);
    if(a === "prev"){ const p = row.querySelector(".lib-prev"); p.hidden = !p.hidden; b.textContent = p.hidden ? "Ver" : "Ocultar"; return; }
    if(!it) return;
    if(a === "add"){
      if(titleExists(it.titulo)){ const ok = await askDialog({ title:"Ya tienes una canción con ese título", text:"¿La añado de todos modos?", ok:"Añadir" }); if(!ok) return; }
      const song = { id: uid("s-"), folderId: null, title: it.titulo, artist: it.artista || "", key: it.tono || "", body: it.cuerpo, color: PALETTE[Math.floor(Math.random() * PALETTE.length)].hex };
      if((it.etiquetas || []).length) song.tags = it.etiquetas.slice(0, 8);
      songs.unshift(song); persist(); if(activeId === null) renderHome(false);
      const nbLbl = activeNbLabel();
      b.textContent = "Añadida ✓"; b.disabled = true;
      toast(nbLbl ? "Añadida a «" + nbLbl + "»" : "Añadida a tu cancionero");
    } else if(a === "rep"){
      const r = await askDialog({ title:"Reportar esta canción", text:"Cuéntame brevemente qué pasa (letra con derechos de autor, contenido ofensivo, spam…). Lo reviso y la retiro si corresponde.", input:{ placeholder:"Motivo" }, ok:"Enviar reporte" });
      if(r === false || r === null || r === undefined) return;
      try{
        await fbLoad(); const { collection, addDoc, serverTimestamp } = cloud.fs;
        await addDoc(collection(cloud.db, "reportes"), { cancion: it.id, motivo: String(r === true ? "" : r).slice(0, 300), creado: serverTimestamp() });
        const set = libReported(); set.add(it.id); try{ localStorage.setItem("sonarium.reportadas", JSON.stringify([...set])); }catch(_){}
        LIB.items = LIB.items.filter(x => x.id !== it.id); libPaint(); toast("Gracias, la revisaré");
      }catch(err){ toast(libError(err)); }
    }
  });
  document.getElementById("libBtn").addEventListener("click", () => openLibrary("ex"));
  document.getElementById("mobileLib").addEventListener("click", () => openLibrary("ex"));

  /* ---------------- accesibilidad: texto grande, alto contraste, animaciones, nombres para lectores de pantalla ---------------- */
  (function initA11y(){
    const labels = { importFile:"Archivo de copia para importar", speedRange:"Velocidad del desplazamiento automático", libPick:"Canción que quieres compartir", dlgInput:"Escribe aquí",
      durD:"Días", durH:"Horas", durM:"Minutos", spaceUntil:"Fecha y hora de fin del espacio", pdfFile:"Archivo PDF", pdfFrom:"Primera página", pdfTo:"Última página" };
    Object.keys(labels).forEach(id => { const n = document.getElementById(id); if(n && !n.getAttribute("aria-label")) n.setAttribute("aria-label", labels[id]); });
    const root = document.documentElement;
    const get = (k, d) => { try{ return localStorage.getItem(k) || d; }catch(e){ return d; } };
    const set = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
    const veil = document.getElementById("a11yVeil");
    function applyAll(){
      root.setAttribute("data-text", get("sonarium.texto", "0"));
      root.setAttribute("data-contrast", get("sonarium.contraste", "normal"));
      const mo = get("sonarium.movimiento", "auto");
      root.setAttribute("data-motion", mo === "reduced" || (mo === "auto" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) ? "reduced" : "full");
    }
    function paint(){
      const cur = { texto:get("sonarium.texto", "0"), contraste:get("sonarium.contraste", "normal"), movimiento:get("sonarium.movimiento", "auto") };
      veil.querySelectorAll("[data-a11y]").forEach(b => { const on = cur[b.dataset.a11y] === b.dataset.v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    }
    veil.addEventListener("click", e => {
      if(e.target === veil) return veil.classList.remove("open");
      const b = e.target.closest("[data-a11y]"); if(!b) return;
      set("sonarium." + b.dataset.a11y, b.dataset.v); applyAll(); paint();
    });
    const open = () => { veil.classList.add("open"); paint(); };
    document.getElementById("a11yClose").addEventListener("click", () => veil.classList.remove("open"));
    document.getElementById("a11yBtn").addEventListener("click", open);
    const mb = document.getElementById("mobileA11y"); if(mb) mb.addEventListener("click", open);
    document.addEventListener("keydown", e => { if(e.key === "Escape" && veil.classList.contains("open")) veil.classList.remove("open"); });
    applyAll();
  })();

  /* ---------------- bienvenida para quien aún no tiene canciones ---------------- */
  function startCardHtml(){
    return '<div class="start-card"><h2>Empecemos 🎶</h2><p>Sonarium es tu cancionero con acordes. No necesitas cuenta para usarlo: todo queda guardado en tu dispositivo.</p>'
      + '<div class="start-acts"><button class="glass-btn primary" data-start="new" type="button">+ Crear mi primera canción</button>'
      + '<button class="glass-btn" data-start="lib" type="button">🌐 Explorar la biblioteca</button>'
      + '<button class="glass-btn" data-start="import" type="button">⬆ Importar un repertorio</button></div>'
      + '<a class="start-link" href="terminos.html" target="_blank" rel="noopener">Términos y privacidad</a></div>';
  }
  el.songGrid.addEventListener("click", e => {
    const b = e.target.closest("[data-start]"); if(!b) return;
    const a = b.dataset.start;
    if(a === "new") document.getElementById("newSongBtn").click();
    else if(a === "lib") openLibrary("ex");
    else if(a === "import") document.getElementById("importBtn").click();
  });

  /* ---------------- importar desde PDF (se procesa en el navegador) ---------------- */
  const PDFJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
  const PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const pdfEl = {
    veil: document.getElementById("pdfVeil"), file: document.getElementById("pdfFile"),
    from: document.getElementById("pdfFrom"), to: document.getElementById("pdfTo"),
    status: document.getElementById("pdfStatus"), list: document.getElementById("pdfList"),
    save: document.getElementById("pdfSave"), read: document.getElementById("pdfRead")
  };
  let pdfCandidates = [];

  function loadPdfJs(){
    if(window.pdfjsLib) return Promise.resolve();
    return new Promise((res, rej) => {
      const sc = document.createElement("script");
      sc.src = PDFJS_URL;
      sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER; res(); };
      sc.onerror = () => rej(new Error("No se pudo cargar el lector de PDF (revisa tu conexión)."));
      document.head.appendChild(sc);
    });
  }

  // Convierte una página en texto con [acordes], usando las posiciones X de cada fragmento.
  function pageToChordText(items){
    const rows = [];
    items.forEach(it => {
      if(!it.str || !it.str.trim()) return;
      const x = it.transform[4], y = it.transform[5];
      let row = rows.find(r => Math.abs(r.y - y) < 3);
      if(!row){ row = { y, items: [] }; rows.push(row); }
      row.items.push({ x, w: it.width, str: it.str });
    });
    rows.sort((a,b) => b.y - a.y);
    rows.forEach(r => r.items.sort((a,b) => a.x - b.x));

    // tokens de cada fila (con su X estimada)
    rows.forEach(r => {
      r.tokens = [];
      r.items.forEach(it => {
        const re = /\S+/g; let m;
        while((m = re.exec(it.str))){
          const cw = it.w / Math.max(1, it.str.length);
          r.tokens.push({ x: it.x + m.index * cw, str: m[0] });
        }
      });
      r.isChord = r.tokens.length > 0 && r.tokens.every(t => parseChordToken(t.str) !== null);
    });

    // texto de una fila de letra + mapa X -> índice de carácter
    function lyricInfo(r){
      let text = "", map = [];
      r.items.forEach((it, k) => {
        if(k > 0 && text.length && !/\s$/.test(text) && !/^\s/.test(it.str)){
          const prev = r.items[k-1];
          if(it.x - (prev.x + prev.w) > 1.5) text += " ";
        }
        map.push({ x0: it.x, w: it.w, start: text.length, len: it.str.length });
        text += it.str;
      });
      return { text, map };
    }
    function xToIndex(info, x){
      const m = info.map;
      if(!m.length) return 0;
      if(x <= m[0].x0) return 0;
      for(const seg of m){
        if(x < seg.x0 + seg.w) return seg.start + Math.round((x - seg.x0) / (seg.w || 1) * seg.len);
      }
      const last = m[m.length-1];
      return last.start + last.len;
    }

    const out = [];
    for(let i = 0; i < rows.length; i++){
      const r = rows[i];
      if(r.isChord){
        const nxt = rows[i+1];
        if(nxt && !nxt.isChord){
          const info = lyricInfo(nxt);
          let lyric = info.text;
          const ins = r.tokens.map(t => ({ idx: xToIndex(info, t.x), chord: parseChordToken(t.str) }));
          for(let k = ins.length - 1; k >= 0; k--){
            const p = Math.min(ins[k].idx, lyric.length);
            lyric = lyric.slice(0, p) + "[" + ins[k].chord + "]" + lyric.slice(p);
          }
          out.push(lyric);
          i++;
        } else {
          out.push(r.tokens.map(t => "[" + parseChordToken(t.str) + "]").join(" "));
        }
      } else {
        out.push(lyricInfo(r).text);
      }
    }
    return out.join("\n");
  }

  function guessTitle(text){
    const lines = text.split("\n").map(l => l.replace(/\[[^\]]*\]/g, "").trim()).filter(Boolean);
    const cand = lines.find(l => l.length <= 70 && !/^\d+$/.test(l));
    return cand ? cand.replace(/^\d+[.\-)\s]+/, "").trim() : "";
  }
  function guessKey(text){
    const m = text.match(/\[([A-G][#b]?m?)\]/);
    return m ? m[1] : "";
  }
  function titleExists(t){
    const q = nrm(t.trim());
    return q && songs.some(s => !s.trashedAt && nrm(s.title.trim()) === q);
  }

  async function readPdfRange(){
    const f = pdfEl.file.files[0];
    if(!f){ pdfEl.status.textContent = "Primero elige un archivo PDF."; return; }
    pdfEl.read.disabled = true;
    pdfEl.list.innerHTML = ""; pdfCandidates = []; pdfEl.save.disabled = true;
    try{
      pdfEl.status.textContent = "Cargando lector de PDF…";
      await loadPdfJs();
      const buf = await f.arrayBuffer();
      const doc = await window.pdfjsLib.getDocument({ data: buf }).promise;
      const total = doc.numPages;
      let a = Math.max(1, parseInt(pdfEl.from.value, 10) || 1);
      let b = Math.min(total, parseInt(pdfEl.to.value, 10) || a);
      if(a > b){
        pdfEl.status.textContent = "El rango de páginas no es válido (la página inicial es mayor que la final).";
        pdfEl.read.disabled = false;
        return;
      }
      if(b - a > 60){ b = a + 60; }
      for(let p = a; p <= b; p++){
        pdfEl.status.textContent = "Leyendo página " + p + " de " + b + " (el PDF tiene " + total + ")…";
        const page = await doc.getPage(p);
        const tc = await page.getTextContent();
        const text = pageToChordText(tc.items).trim();
        if(text.length < 20) continue;
        const title = guessTitle(text);
        pdfCandidates.push({ page: p, title, key: guessKey(text), body: text, checked: !titleExists(title) });
      }
      pdfEl.status.textContent = pdfCandidates.length
        ? "Encontré " + pdfCandidates.length + " página(s) con texto (páginas " + a + "–" + b + " de " + total + "). Revisa los títulos y marca las que quieras guardar. Si una canción ocupa dos páginas, pega el texto de la segunda en la primera. Máximo 60 páginas por lectura."
        : "No encontré texto en esas páginas. Si el PDF es de imágenes escaneadas, este lector no puede leerlo.";
      renderPdfList();
    }catch(e){
      pdfEl.status.textContent = "Error: " + (e && e.message ? e.message : e);
    }
    pdfEl.read.disabled = false;
  }

  function renderPdfList(){
    pdfEl.list.innerHTML = pdfCandidates.map((c, i) => `
      <div class="trash-item" style="flex-direction:column;align-items:stretch;gap:8px;">
        <div style="display:flex;gap:10px;align-items:center;">
          <input type="checkbox" data-pdfchk="${i}" ${c.checked ? "checked" : ""}>
          <span style="font-size:12px;color:var(--ink-faint);white-space:nowrap;">pág. ${c.page}</span>
          <input type="text" data-pdftitle="${i}" value="${escapeHtml(c.title).replace(/"/g,"&quot;")}" placeholder="Título"
            style="flex:1;background:rgba(255,255,255,.05);border:1px solid var(--glass-border);border-radius:10px;padding:8px 10px;color:var(--ink);font-size:14px;">
          <input type="text" data-pdfkey="${i}" value="${attr(c.key)}" placeholder="Tono"
            style="width:64px;background:rgba(255,255,255,.05);border:1px solid var(--glass-border);border-radius:10px;padding:8px 10px;color:var(--ink);font-size:14px;">
        </div>
        ${titleExists(c.title) ? '<div style="font-size:12px;color:var(--amber);">Ya tienes una canción con este título; si la guardas quedará repetida.</div>' : ""}
        <textarea data-pdfbody="${i}" rows="6" style="width:100%;font-family:'IBM Plex Mono',monospace;font-size:12.5px;line-height:1.5;background:rgba(255,255,255,.05);border:1px solid var(--glass-border);border-radius:10px;padding:10px;color:var(--ink);resize:vertical;">${escapeHtml(c.body)}</textarea>
      </div>`).join("");
    pdfEl.save.disabled = !pdfCandidates.length;
  }
  pdfEl.list.addEventListener("input", (e) => {
    const t = e.target;
    const g = a => t.getAttribute(a);
    if(g("data-pdftitle") !== null) pdfCandidates[+g("data-pdftitle")].title = t.value;
    if(g("data-pdfkey") !== null) pdfCandidates[+g("data-pdfkey")].key = t.value;
    if(g("data-pdfbody") !== null) pdfCandidates[+g("data-pdfbody")].body = t.value;
  });
  pdfEl.list.addEventListener("change", (e) => {
    const i = e.target.getAttribute("data-pdfchk");
    if(i !== null) pdfCandidates[+i].checked = e.target.checked;
  });

  function savePdfSelection(){
    const chosen = pdfCandidates.filter(c => c.checked && c.title.trim() && c.body.trim());
    if(!chosen.length){ pdfEl.status.textContent = "Marca al menos una canción con título."; return; }
    const base = songs.filter(s => !s.trashedAt).length;
    chosen.forEach((c, k) => {
      songs.unshift({
        id: "pdf-" + Date.now() + "-" + k,
        folderId: (loc.type === "folder" ? loc.id : null),
        title: c.title.trim(), artist: "", key: c.key.trim(), body: c.body,
        color: PALETTE[(base + k) % PALETTE.length].hex
      });
    });
    persist();
    pdfEl.veil.classList.remove("open");
    pdfCandidates = []; pdfEl.list.innerHTML = ""; pdfEl.status.textContent = "";
    goHome();
    const nbLbl = activeNbLabel();
    toast("Se importaron " + chosen.length + (chosen.length === 1 ? " canción" : " canciones") + " desde PDF" + (nbLbl ? " en «" + nbLbl + "»" : ""));
  }
  function openPdfModal(){ closeImportModal(); pdfEl.veil.classList.add("open"); }
  function closePdfModal(){ pdfEl.veil.classList.remove("open"); }
  function openImportModal(){ const v = document.getElementById("importVeil"); if(v) v.classList.add("open"); }
  function closeImportModal(){ const v = document.getElementById("importVeil"); if(v) v.classList.remove("open"); }
  const _pdfBtn = document.getElementById("pdfBtn");
  if(_pdfBtn) _pdfBtn.addEventListener("click", openPdfModal);
  const _importFromFile = document.getElementById("importFromFile");
  if(_importFromFile) _importFromFile.addEventListener("click", () => { closeImportModal(); document.getElementById("importFile").click(); });
  const _closeImport = document.getElementById("closeImport");
  if(_closeImport) _closeImport.addEventListener("click", closeImportModal);
  const _importVeil = document.getElementById("importVeil");
  if(_importVeil) _importVeil.addEventListener("click", (e) => { if(e.target === _importVeil) closeImportModal(); });
  document.getElementById("closePdf").addEventListener("click", closePdfModal);
  document.getElementById("cancelPdf").addEventListener("click", closePdfModal);
  pdfEl.veil.addEventListener("click", (e) => { if(e.target === pdfEl.veil) closePdfModal(); });
  pdfEl.read.addEventListener("click", readPdfRange);
  pdfEl.save.addEventListener("click", savePdfSelection);

  /* ---------------- eventos ---------------- */
  /* ---------------- eventos del explorador ---------------- */
  function cardKind(card){ return card.dataset.folder ? "folder" : "song"; }
  function handleCardAction(act, card){
    if(cardKind(card) === "folder"){
      const id = card.dataset.folder;
      if(act === "rename") renameFolder(id);
      else if(act === "move") moveFolder(id);
      else if(act === "del") deleteFolder(id);
      return;
    }
    const id = card.dataset.id;
    if(act === "del") askDelete(id);
    else if(act === "move") moveSong(id);
    else if(act === "fav") toggleFav(id);
    else if(act === "space") openSongSpaces(id);
    else if(act === "up") moveInSpace(id, -1);
    else if(act === "down") moveInSpace(id, 1);
    else if(act === "unspace"){
      const sp = spaces.find(s => s.id === loc.id);
      if(sp){ sp.songIds = (sp.songIds || []).filter(x => x !== id); persist(); renderHome(false); }
    }
  }
  el.songGrid.addEventListener("click", (e) => {
    if(e.target.closest(".drag-handle")) return;
    if(e.target.closest("#addCard")){ openModal(null); return; }
    const act = e.target.closest("[data-act]");
    if(act){ e.stopPropagation(); handleCardAction(act.dataset.act, act.closest(".card")); return; }
    const ext = e.target.closest("[data-ext]");
    if(ext){ extendSpace(loc.id, parseInt(ext.dataset.ext, 10)); return; }
    const sact = e.target.closest("[data-sact]");
    if(sact){
      const a = sact.dataset.sact;
      if(a === "share") openShare(loc.id);
      else if(a === "add") openSpaceSongs(loc.id);
      else if(a === "edit") openSpaceModal(null, loc.id);
      else if(a === "del") deleteSpace(loc.id);
      return;
    }
    const fc = e.target.closest(".folder-card");
    if(fc){ openFolder(fc.dataset.folder); return; }
    const card = e.target.closest(".card[data-id]");
    if(card) openSong(card.dataset.id, loc.type === "space" ? { spaceId: loc.id } : null);
  });
  el.crumbs.addEventListener("click", (e) => {
    const c = e.target.closest("[data-crumb]");
    if(c){ filt.fav = false; filt.tag = null; filt.key = null; openFolder(c.dataset.crumb || null); }
  });
  el.spacesStrip.addEventListener("click", (e) => {
    const c = e.target.closest("[data-space]");
    if(c) openSpace(c.dataset.space);
  });

  /* arrastrar y soltar (mouse): canciones y carpetas hacia carpetas, migas de pan o espacios */
  let drag = null, dropEl = null;
  function clearDrop(){ if(dropEl){ dropEl.classList.remove("drop-ok"); dropEl = null; } }
  function dropTargetOf(e){
    const t = e.target.closest && e.target.closest(".folder-card, .crumb[data-crumb], .space-chip");
    if(!t || !drag) return null;
    if(t.classList.contains("space-chip")) return drag.t === "s" ? t : null;
    const dest = t.dataset.folder !== undefined ? t.dataset.folder : (t.dataset.crumb || null);
    if(drag.t === "f" && dest && (dest === drag.id || isDescendant(dest, drag.id))) return null;
    return t;
  }
  document.addEventListener("dragstart", (e) => {
    const c = e.target.closest && e.target.closest(".card[draggable]");
    if(!c) return;
    drag = c.dataset.folder ? { t:"f", id:c.dataset.folder } : { t:"s", id:c.dataset.id };
    e.dataTransfer.effectAllowed = "move";
    try{ e.dataTransfer.setData("text/plain", drag.t + ":" + drag.id); }catch(_){}
    c.classList.add("dragging");
    document.body.classList.add("dnd");
  });
  document.addEventListener("dragend", () => {
    drag = null; clearDrop();
    document.body.classList.remove("dnd");
    document.querySelectorAll(".dragging").forEach(n => n.classList.remove("dragging"));
  });
  document.addEventListener("dragover", (e) => {
    if(!drag) return;
    const t = dropTargetOf(e);
    if(!t){ clearDrop(); return; }
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if(dropEl !== t){ clearDrop(); dropEl = t; t.classList.add("drop-ok"); }
  });
  document.addEventListener("drop", (e) => {
    if(!drag) return;
    const t = dropTargetOf(e);
    if(!t) return;
    e.preventDefault();
    const d = drag; clearDrop();
    if(t.classList.contains("space-chip")){
      const sp = spaces.find(s => s.id === t.dataset.space);
      if(addToSpace(t.dataset.space, d.id)){ renderHome(false); toast("Agregada a «" + (sp ? sp.name : "espacio") + "»"); }
      else toast("Ya estaba en ese espacio");
      return;
    }
    const dest = t.dataset.folder !== undefined ? t.dataset.folder : (t.dataset.crumb || null);
    if(d.t === "s") setSongFolder(d.id, dest); else setFolderParent(d.id, dest);
  });

  document.getElementById("newFolderBtn").addEventListener("click", newFolder);
  document.getElementById("newSpaceBtn").addEventListener("click", () => openSpaceModal([]));
  document.getElementById("accountBtn").addEventListener("click", openAccount);
  document.getElementById("moveBtn").addEventListener("click", () => { if(guardReadLock()) return; if(activeId) moveSong(activeId); });
  document.getElementById("exportSongBtn").addEventListener("click", exportSongCho);
  document.getElementById("spaceBtn").addEventListener("click", () => { if(guardReadLock()) return; if(activeId) openSongSpaces(activeId); });

  /* diálogo genérico */
  document.getElementById("dlgOk").addEventListener("click", dlgAccept);
  document.getElementById("dlgCancel").addEventListener("click", () => closeDialog(null));
  document.getElementById("dlgExtra").addEventListener("click", () => closeDialog({ extra:true }));
  document.getElementById("dlgClose").addEventListener("click", () => closeDialog(null));
  document.getElementById("dlgInput").addEventListener("keydown", (e) => { if(e.key === "Enter") dlgAccept(); });
  document.getElementById("dlgVeil").addEventListener("click", (e) => { if(e.target.id === "dlgVeil") closeDialog(null); });
  /* selector de carpeta */
  document.getElementById("pickList").addEventListener("click", (e) => {
    const pm = e.target.closest("[data-nbpmode]");
    if(pm){
      pick.mode = pm.dataset.nbpmode === "copy" ? "copy" : "move";
      const listEl = document.getElementById("pickList");
      listEl.querySelectorAll("[data-nbpmode]").forEach(t => {
        const on = t.dataset.nbpmode === pick.mode;
        t.classList.toggle("on", on);
        t.setAttribute("aria-selected", String(on));
      });
      listEl.querySelectorAll(".nb-pick-act").forEach(a => { a.textContent = pick.mode === "copy" ? "Copiar +" : "Mover →"; });
      return;
    }
    const nb = e.target.closest("[data-picknb]");
    if(nb){ closePick({ nb: nb.dataset.picknb, mode: pick.mode || "move" }); return; }
    const bt = e.target.closest("[data-pickbatch]");
    if(bt){
      const sid = pick.songId;
      closePick(undefined);
      if(typeof nbOpenTransfer === "function") nbOpenTransfer({ songId: sid });
      return;
    }
    const b = e.target.closest("[data-pick]");
    if(b && !b.disabled) closePick(b.dataset.pick || null);
  });
  document.getElementById("pickCancel").addEventListener("click", () => closePick(undefined));
  document.getElementById("pickClose").addEventListener("click", () => closePick(undefined));
  document.getElementById("pickVeil").addEventListener("click", (e) => { if(e.target.id === "pickVeil") closePick(undefined); });
  /* espacios */
  document.getElementById("spaceCreate").addEventListener("click", createSpace);
  document.getElementById("spaceName").addEventListener("keydown", (e) => { if(e.key === "Enter") createSpace(); });
  document.getElementById("spaceCancel").addEventListener("click", closeSpaceModal);
  document.getElementById("spaceClose").addEventListener("click", closeSpaceModal);
  document.getElementById("spaceVeil").addEventListener("click", (e) => { if(e.target.id === "spaceVeil") closeSpaceModal(); });
  document.getElementById("spSongsSearch").addEventListener("input", renderSpaceSongs);
  document.getElementById("spSongsList").addEventListener("change", (e) => {
    const id = e.target.getAttribute("data-sp");
    if(id){ if(e.target.checked) spPick.selected.add(id); else spPick.selected.delete(id); }
  });
  document.getElementById("spSongsSave").addEventListener("click", saveSpaceSongs);
  document.getElementById("spSongsCancel").addEventListener("click", () => document.getElementById("spaceSongsVeil").classList.remove("open"));
  document.getElementById("spSongsClose").addEventListener("click", () => document.getElementById("spaceSongsVeil").classList.remove("open"));
  document.getElementById("spaceSongsVeil").addEventListener("click", (e) => { if(e.target.id === "spaceSongsVeil") e.target.classList.remove("open"); });
  document.getElementById("songSpacesList").addEventListener("change", (e) => {
    const id = e.target.getAttribute("data-ss");
    if(!id) return;
    const sp = spaces.find(s => s.id === id); if(!sp) return;
    sp.songIds = sp.songIds || [];
    if(e.target.checked){ if(!sp.songIds.includes(spSong.id)) sp.songIds.push(spSong.id); toast("Agregada a «" + sp.name + "»"); }
    else { sp.songIds = sp.songIds.filter(x => x !== spSong.id); }
    persist();
    if(activeId === null) renderHome(false);
  });
  document.getElementById("songSpacesNew").addEventListener("click", () => openSpaceModal([spSong.id]));
  document.getElementById("songSpacesDone").addEventListener("click", () => document.getElementById("songSpacesVeil").classList.remove("open"));
  document.getElementById("songSpacesClose").addEventListener("click", () => document.getElementById("songSpacesVeil").classList.remove("open"));
  document.getElementById("songSpacesVeil").addEventListener("click", (e) => { if(e.target.id === "songSpacesVeil") e.target.classList.remove("open"); });
  /* cuenta */
  document.getElementById("accClose").addEventListener("click", closeAccount);
  document.getElementById("accDone").addEventListener("click", closeAccount);
  document.getElementById("accountVeil").addEventListener("click", (e) => { if(e.target.id === "accountVeil") closeAccount(); });
  document.getElementById("accBody").addEventListener("click", (e) => {
    const m = e.target.closest("[data-accmode]");
    if(m){ acc.mode = m.dataset.accmode; renderAccount(); return; }
    if(e.target.closest("#accSubmit")){ onAccSubmit(); return; }
    const a = e.target.closest("[data-acc]");
    if(a){ e.preventDefault(); onAccAction(a.dataset.acc); return; }
    if(e.target.closest("#accCopy")){
      try{ navigator.clipboard.writeText(RULES_TEXT); toast("Reglas copiadas"); }catch(_){ toast("Selecciona el texto y cópialo"); }
    }
  });
  document.getElementById("accBody").addEventListener("keydown", (e) => {
    if(e.key === "Enter" && e.target.dataset && e.target.dataset.enter){ e.preventDefault(); onAccAction(e.target.dataset.enter); return; }
    if(e.key === "Enter" && (e.target.id === "accUser" || e.target.id === "accPass")) onAccSubmit();
  });

  document.getElementById("viewBtn").addEventListener("click", () => {
    try{ localStorage.setItem("sonarium.vista", isListView() ? "grid" : "list"); }catch(e){}
    renderHome(true);
  });
  document.getElementById("chordsBtn").addEventListener("click", () => setChordsPref(!showChords()));
  document.getElementById("accBody").addEventListener("click", (e) => {
    const av = e.target.closest("[data-av]");
    if(av){
      if(cloud.user){ setPref({ avatar: av.dataset.av }); renderAccount(); toast("Avatar actualizado"); }
      else {
        acc.avatar = av.dataset.av;
        document.querySelectorAll(".av-opt").forEach(b => b.classList.toggle("on", b === av));
        const er = document.getElementById("accErr"); if(er) er.textContent = "";
      }
      return;
    }
    const o = e.target.closest("[data-chords]");
    if(!o) return;
    acc.chords = o.dataset.chords === "1";
    document.querySelectorAll(".choice-opt").forEach(b => b.classList.toggle("on", b === o));
    const er = document.getElementById("accErr"); if(er) er.textContent = "";
  });
  document.getElementById("accBody").addEventListener("change", (e) => {
    if(e.target.id === "accLite"){
      try{ localStorage.setItem("sonarium.ligero", e.target.checked ? "on" : "off"); }catch(_){}
      document.body.classList.toggle("lite", e.target.checked);
      toast(e.target.checked ? "Modo ligero activado" : "Modo ligero desactivado");
      return;
    }
    if(e.target.id === "accShowChords") setChordsPref(e.target.checked);
    if(e.target.id === "accCodeOk"){ const g = document.getElementById("accCodeGo"); if(g) g.disabled = !e.target.checked; }
  });

  /* relojes: vencimiento de espacios y sincronización periódica */
  setInterval(() => {
    if(purgeExpiredSpaces() && activeId === null) renderHome(false);
    else if(activeId === null){
      renderSpacesStrip();
      const st = el.songGrid.querySelector(".sh-sub strong");
      const sp = loc.type === "space" ? spaces.find(s => s.id === loc.id) : null;
      if(st && sp) st.textContent = fmtLeft(sp.expiresAt - Date.now());
    }
    if(cloud.user) updateAccountChip();
  }, 30000);
  setInterval(() => { if(cloud.user && !document.hidden) cloudSync(); }, 90000);
  document.addEventListener("visibilitychange", () => { if(!document.hidden && cloud.user) cloudSync(); });
  window.addEventListener("online", () => { if(cloud.user) cloudSync(); });

  el.searchInput.addEventListener("input", () => renderHome(false));

  document.getElementById("newSongBtn").addEventListener("click", () => openModal(null));
  document.getElementById("backBtn").addEventListener("click", goHome);
  document.getElementById("editBtn").addEventListener("click", () => {
    if(guardReadLock()) return;
    const song = songs.find(s => s.id === activeId);
    if(song) openModal(song);
  });
  document.getElementById("deleteBtn").addEventListener("click", () => { if(guardReadLock()) return; askDelete(activeId); });

  document.getElementById("closeModal").addEventListener("click", closeModal);
  document.getElementById("cancelModal").addEventListener("click", closeModal);
  document.getElementById("saveModal").addEventListener("click", saveModal);
  el.fieldTitle.addEventListener("input", () => { dupAck = false; updateDupHint(); });
  document.getElementById("chorusBtn").addEventListener("click", () => {
    const t = el.fieldBody, v = t.value;
    let a = t.selectionStart, b = t.selectionEnd;
    a = v.lastIndexOf("\n", a - 1) + 1;                       /* ampliar a líneas completas */
    let e = v.indexOf("\n", b); if(e < 0) e = v.length;
    const block = v.slice(a, e);
    if(!block.trim()){
      const ins = "{soc}\n\n{eoc}";
      t.value = v.slice(0, a) + ins + v.slice(e);
      t.focus(); t.selectionStart = t.selectionEnd = a + 6;
      return;
    }
    if(/^\s*\{\s*(soc|start_of_chorus)/i.test(block)){ toast("Esas líneas ya son un coro"); return; }
    t.value = v.slice(0, a) + "{soc}\n" + block + "\n{eoc}" + v.slice(e);
    t.focus(); t.selectionStart = a; t.selectionEnd = a + block.length + 12;
    toast("Coro marcado");
  });
  el.modalVeil.addEventListener("click", (e) => { if(e.target === el.modalVeil) closeModal(); });

  document.getElementById("closeConfirm").addEventListener("click", closeConfirm);
  document.getElementById("cancelConfirm").addEventListener("click", closeConfirm);
  document.getElementById("acceptConfirm").addEventListener("click", confirmDelete);
  el.confirmVeil.addEventListener("click", (e) => { if(e.target === el.confirmVeil) closeConfirm(); });

  document.getElementById("trashToggle").addEventListener("click", openTrash);
  document.getElementById("closeTrash").addEventListener("click", closeTrash);
  document.getElementById("closeTrash2").addEventListener("click", closeTrash);
  el.trashVeil.addEventListener("click", (e) => { if(e.target === el.trashVeil) closeTrash(); });
  el.trashList.addEventListener("click", (e) => {
    const restoreBtn = e.target.closest("[data-restore]");
    if(restoreBtn){
      const s = songs.find(x => x.id === restoreBtn.getAttribute("data-restore"));
      if(s) delete s.trashedAt;
      persist();
      renderTrash();
      renderHome();
      return;
    }
    const purgeBtn = e.target.closest("[data-purge]");
    if(purgeBtn){
      const pid = purgeBtn.getAttribute("data-purge");
      askDialog({ title:"Eliminar para siempre", text:"¿Eliminar esta canción para siempre? No se puede deshacer.", ok:"Eliminar ya", danger:true }).then(ok => {
        if(!ok) return;
        songs = songs.filter(x => x.id !== pid);
        spaces.forEach(sp => { if(Array.isArray(sp.songIds)) sp.songIds = sp.songIds.filter(id => id !== pid); });
        persist();
        renderTrash();
        renderHome();
      });
    }
  });

  document.getElementById("notaBtn").addEventListener("click", () => {
    try{ localStorage.setItem("sonarium.notacion", useLatin() ? "abc" : "latin"); }catch(e){}
    applyNotaBtn(); refreshSongView();
    toast(useLatin() ? "Acordes en Do Re Mi" : "Acordes en A B C");
  });
  document.getElementById("sortSel").addEventListener("change", (e) => {
    try{ localStorage.setItem(SORT_KEY, e.target.value); }catch(e2){}
    renderHome(true);
  });
  applyNotaBtn();
  document.getElementById("transposeUp").addEventListener("click", () => updateTranspose(1));
  document.getElementById("transposeDown").addEventListener("click", () => updateTranspose(-1));

  /* ---------------- tamaño de letra ---------------- */
  const FONT_SIZE_KEY = "cancionero.fontSize";
  /* columnas: solo las que caben sin pisar el texto */
  function fitColumns(){
    const r = el.songRender; if(!r) return;
    r.style.setProperty("--cols", "1"); r.removeAttribute("data-cols");
    const area = r.closest(".lyrics-area") || r.parentElement;
    const cs = getComputedStyle(area);
    const W = area.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0), gap = 30;
    if(!W || !area || el.songScreen.style.display === "none") return;
    // 1) ¿cuántas columnas caben en ancho sin pisar la letra? (la línea más larga manda)
    let maxW = 0;
    if(document.body.classList.contains("no-chords")) maxW = lyricSize * 20;
    else {
      r.querySelectorAll(".lyric-text").forEach(n => { maxW = Math.max(maxW, n.getBoundingClientRect().width); });
      r.querySelectorAll(".chord-tag").forEach(n => { maxW = Math.max(maxW, n.offsetLeft + n.offsetWidth); });
    }
    const capW = Math.max(1, Math.min(3, Math.floor((W + gap) / (maxW + gap + 10))));
    if(capW < 2) return;
    // 2) ¿cuántas pantallas de alto ocupa la canción en una sola columna? Si pasa de 1, se reparte (2 o 3 columnas)
    const viewH = Math.max(1, area.clientHeight - 16);
    const ratio = r.scrollHeight / viewH;
    const need = ratio > 2 ? 3 : (ratio > 1 ? 2 : 1);
    const cols = Math.min(capW, need);
    r.style.setProperty("--cols", String(cols));
    if(cols > 1) r.setAttribute("data-cols", String(cols));
  }
  let fitT = null;
  const fitSoon = () => { clearTimeout(fitT); fitT = setTimeout(fitColumns, 30); };
  new MutationObserver(fitSoon).observe(el.songRender, { childList:true });
  { const la = el.songRender.closest(".lyrics-area"); if(la && window.ResizeObserver) new ResizeObserver(fitSoon).observe(la); }
  window.addEventListener("resize", fitSoon);
  window.addEventListener("orientationchange", fitSoon);
  let lyricSize = parseInt(localStorage.getItem(FONT_SIZE_KEY), 10) || 16;
  function applyFontSize(){
    document.documentElement.style.setProperty("--lyric-size", lyricSize + "px");
    if(typeof fitSoon === "function") fitSoon();
    document.getElementById("fontSizeLabel").textContent = lyricSize;
  }
  document.getElementById("fontUp").addEventListener("click", () => {
    lyricSize = Math.min(30, lyricSize + 2);
    localStorage.setItem(FONT_SIZE_KEY, lyricSize);
    applyFontSize();
  });
  document.getElementById("fontDown").addEventListener("click", () => {
    lyricSize = Math.max(10, lyricSize - 2);
    localStorage.setItem(FONT_SIZE_KEY, lyricSize);
    applyFontSize();
  });
  applyFontSize();

  el.playBtn.addEventListener("click", () => {
    if(autoScroll.playing) stopAutoScroll(); else startAutoScroll();
  });
  let speedBubbleT = null;
  el.speedRange.addEventListener("input", (e) => {
    autoScroll.speed = Number(e.target.value);
    document.getElementById("speedVal").textContent = autoScroll.speed;
    const bub = document.getElementById("speedBubble");
    bub.textContent = autoScroll.speed;
    const r = el.speedRange, dock = document.getElementById("scrollDock");
    const rr = r.getBoundingClientRect(), dr = dock.getBoundingClientRect();
    const t = (autoScroll.speed - 1) / 9;
    bub.style.left = (rr.left - dr.left + 8 + t * (rr.width - 16)) + "px";
    bub.classList.add("show");
    clearTimeout(speedBubbleT);
    speedBubbleT = setTimeout(() => bub.classList.remove("show"), 900);
  });
  /* ---------------- modo lectura: tocar la letra oculta/muestra la cabecera ---------------- */
  function setReading(on){
    el.songScreen.classList.toggle("reading", !!on);
  }
  el.lyricsArea.addEventListener("click", () => {
    const sel = window.getSelection && String(window.getSelection());
    if(sel) return;
    setReading(!el.songScreen.classList.contains("reading"));
  });
  document.getElementById("readHandle").addEventListener("click", () => setReading(false));

  document.getElementById("exportBtn").addEventListener("click", exportSongs);
  document.getElementById("importBtn").addEventListener("click", openImportModal);
  document.getElementById("importFile").addEventListener("change", (e) => {
    if(e.target.files.length) importSongs(e.target.files);
    e.target.value = "";
  });

  /* ---------------- menú de gestión del cuaderno (desktop) ---------------- */
  (function initManageMenu(){
    const wrap = document.getElementById("nbManageWrap"), btn = document.getElementById("nbManageBtn"), menu = document.getElementById("nbManageMenu");
    if(!wrap || !btn || !menu) return;
    const set = (on) => { wrap.classList.toggle("open", !!on); btn.setAttribute("aria-expanded", on ? "true" : "false"); };
    btn.addEventListener("click", (e) => { e.stopPropagation(); set(!wrap.classList.contains("open")); });
    menu.addEventListener("click", () => setTimeout(() => set(false), 0));
    document.addEventListener("click", (e) => { if(wrap.classList.contains("open") && !wrap.contains(e.target)) set(false); });
    document.addEventListener("keydown", (e) => { if(e.key === "Escape") set(false); });
    window.addEventListener("resize", () => set(false));
  })();

  /* ---------------- accesibilidad de ventanas ---------------- */
  (function initModalAccessibility(){
    const veils = new Set();
    const returnFocus = new WeakMap();
    let lastFocused = document.activeElement;
    let lastOutsideFocus = document.activeElement;
    let pendingOpener = null;

    function topOpen(){
      return [...veils].filter(v => v.classList.contains("open")).reduce((top, v) => {
        const z = Number.parseInt(getComputedStyle(v).zIndex, 10) || 0;
        const topZ = top ? Number.parseInt(getComputedStyle(top).zIndex, 10) || 0 : -1;
        return z >= topZ ? v : top;
      }, null);
    }
    function focusable(veil){
      return [...veil.querySelectorAll('a[href],button:not([disabled]),input:not([type="hidden"]):not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
        .filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden" && !el.closest("[hidden],[aria-hidden='true']"));
    }
    function setSemantics(){
      const top = topOpen();
      veils.forEach(veil => {
        const dialog = veil.querySelector(".modal, .nb-screen") || veil;
        dialog.setAttribute("role", "dialog");
        dialog.setAttribute("aria-modal", veil === top ? "true" : "false");
        const heading = dialog.querySelector(".modal-head h3");
        if(heading){
          if(!heading.id) heading.id = "sonarium-" + veil.id + "-title";
          dialog.setAttribute("aria-labelledby", heading.id);
        }
      });
    }

    document.addEventListener("click", e => {
      const target = e.target.closest && e.target.closest('a[href],button,input:not([type="hidden"]),select,textarea,[tabindex]:not([tabindex="-1"])');
      if(target){
        lastFocused = target;
        if(!target.closest(".modal-veil.open")) lastOutsideFocus = target;
        pendingOpener = target;
        setTimeout(() => { if(pendingOpener === target) pendingOpener = null; }, 0);
      }
    }, true);
    document.addEventListener("focusin", e => {
      const veil = e.target.closest && e.target.closest(".modal-veil.open");
      if(!veil){
        lastFocused = e.target;
        lastOutsideFocus = e.target;
      }
    }, true);

    const observer = new MutationObserver(records => {
      const changed = new Set();
      records.forEach(record => {
        if(record.type === "attributes"){ changed.add(record.target); return; }
        record.addedNodes.forEach(node => {
          if(node.nodeType !== 1) return;
          if(node.matches(".modal-veil")){ veils.add(node); observer.observe(node, { attributes:true, attributeFilter:["class"] }); changed.add(node); }
          node.querySelectorAll(".modal-veil").forEach(veil => {
            if(!veils.has(veil)){ veils.add(veil); observer.observe(veil, { attributes:true, attributeFilter:["class"] }); changed.add(veil); }
          });
        });
      });
      changed.forEach(veil => {
        if(veil.classList.contains("open")){
          if(!returnFocus.has(veil)){
            const opener = pendingOpener && !veil.contains(pendingOpener) ? pendingOpener : lastFocused;
            returnFocus.set(veil, opener);
          }
          pendingOpener = null;
          setSemantics();
          if(veil === topOpen() && !veil.contains(document.activeElement)){
            const first = focusable(veil)[0];
            if(first) first.focus();
            else { veil.tabIndex = -1; veil.focus(); }
          }
        }else{
          const previous = returnFocus.get(veil);
          returnFocus.delete(veil);
          setSemantics();
          const opener = previous && !veil.contains(previous) ? previous : lastOutsideFocus;
          if(opener && opener.isConnected && opener.getClientRects().length) opener.focus();
        }
      });
      if(changed.size) setSemantics();
    });
    document.querySelectorAll(".modal-veil").forEach(veil => {
      veils.add(veil);
      observer.observe(veil, { attributes:true, attributeFilter:["class"] });
    });
    observer.observe(document.body, { childList:true });
    setSemantics();

    document.addEventListener("keydown", e => {
      if(e.key !== "Tab") return;
      const veil = topOpen();
      if(!veil) return;
      const items = focusable(veil);
      if(!items.length){ e.preventDefault(); veil.focus(); return; }
      const first = items[0], last = items[items.length - 1];
      if(e.shiftKey && (!veil.contains(document.activeElement) || document.activeElement === first)){
        e.preventDefault(); last.focus();
      }else if(!e.shiftKey && (!veil.contains(document.activeElement) || document.activeElement === last)){
        e.preventDefault(); first.focus();
      }
    }, true);
  })();

  document.addEventListener("keydown", (e) => {
    if(e.key === "Escape"){
      const dlgEl = document.getElementById("dlgVeil");
      if(dlgEl && dlgEl.classList.contains("open")){ closeDialog(null); e.preventDefault(); return; }
      const mvEl = document.getElementById("nbMoveVeil");
      if(mvEl && mvEl.classList.contains("open")) return;
      if(tour.on){ endTour(); e.preventDefault(); return; }
      const openVeils = [...document.querySelectorAll(".modal-veil.open")];
      if(openVeils.length){
        const top = openVeils.sort((a, b) => (parseInt(getComputedStyle(a).zIndex, 10) || 50) - (parseInt(getComputedStyle(b).zIndex, 10) || 50)).pop();
        const id = top.id;
        if(id === "histVeil" || id === "backupVeil" || id === "libVeil" || id === "shareVeil" || id === "printVeil" || id === "spaceSongsVeil" || id === "songSpacesVeil" || id === "importVeil" || id === "a11yVeil"){
          top.classList.remove("open");
        } else if(id === "toolsVeil") closeTools();
        else if(id === "modalVeil") closeModal();
        else if(id === "confirmVeil") closeConfirm();
        else if(id === "trashVeil") closeTrash();
        else if(id === "pdfVeil") closePdfModal();
        else if(id === "accountVeil") closeAccount();
        else if(id === "spaceVeil") closeSpaceModal();
        else if(id === "pickVeil") closePick(undefined);
        else if(id === "moreVeil") closeMore();
        else return;
        e.preventDefault();
      }
    }
  });

  /* ---------------- dock móvil ---------------- */
  document.getElementById("mobileTrash").addEventListener("click", openTrash);
  document.getElementById("mobileExport").addEventListener("click", exportSongs);
  document.getElementById("mobileImport").addEventListener("click", openImportModal);
  const _mobilePrint = document.getElementById("mobilePrint");
  if(_mobilePrint) _mobilePrint.addEventListener("click", () => openPrint());
  const _mobileTrashMenu = document.getElementById("mobileTrashMenu");
  if(_mobileTrashMenu) _mobileTrashMenu.addEventListener("click", openTrash);
  document.getElementById("mobileNewSong").addEventListener("click", () => openModal(null));
  const mobileTrashBadge = document.getElementById("mobileTrashBadge");
  const manageBadge = document.getElementById("manageBadge");
  const _updateTrashBadgeOrig = updateTrashBadge;
  updateTrashBadge = function(){
    _updateTrashBadgeOrig();
    const n = trashedSongs().length;
    if(n > 0){
      mobileTrashBadge.style.display = "flex"; mobileTrashBadge.textContent = n;
      if(manageBadge){ manageBadge.style.display = "flex"; manageBadge.textContent = n; }
    } else {
      mobileTrashBadge.style.display = "none";
      if(manageBadge) manageBadge.style.display = "none";
    }
    if(_mobileTrashMenu) _mobileTrashMenu.textContent = n > 0 ? "🗑\u00a0 Papelera (" + n + ")" : "🗑\u00a0 Papelera";
  };

  /* ---------------- splash de bienvenida ---------------- */
  (function initSplash(){
    const splash = document.getElementById("splash");
    if(!splash) return;
    const ALREADY_SEEN = sessionStorage.getItem("cancionero.splashSeen");
    if(ALREADY_SEEN){ splash.remove(); return; }

    const sq = todayQuote();
    const qEl = document.getElementById("splashQuote");
    if(qEl) qEl.innerHTML = "“" + escapeHtml(sq[0]) + "”<small>— " + escapeHtml(sq[1]) + "</small>";
    const brand = document.getElementById("splashBrand"), word = "Sonarium";
    if(brand && !brand.children.length){
      const stops = [[222,255,250], [47,216,196], [167,139,250]];
      const mix = (u, v, t) => u.map((c, i) => Math.round(c + (v[i] - c) * t));
      brand.innerHTML = word.split("").map((ch, i) => {
        const t = i / (word.length - 1) * 2, c = t < 1 ? mix(stops[0], stops[1], t) : mix(stops[1], stops[2], t - 1);
        return '<span aria-hidden="true" style="--i:' + i + ';color:rgb(' + c.join(",") + ')">' + ch + '</span>';
      }).join("");
    }
    if(!window.__sonariumDismissSplash){
      let dismissed = false;
      function dismiss(){
        if(dismissed) return;
        dismissed = true;
        sessionStorage.setItem("cancionero.splashSeen", "1");
        splash.classList.add("fade-out");
        setTimeout(() => splash.remove(), 900);
      }
      splash.addEventListener("click", dismiss);
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(dismiss, 4600)));
    }
  })();

  /* ---------------- brillo del cristal que sigue al puntero ---------------- */
  (function initGlass(){
    const fine = window.matchMedia("(hover:hover) and (pointer:fine)").matches;
    if(!fine) return;
    let raf = 0, last = null;
    document.addEventListener("pointermove", (e) => {
      last = e;
      if(raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const t = last.target.closest && last.target.closest(".card, .glass-btn, .space-chip, .mini, .nb-chip");
        if(!t) return;
        const r = t.getBoundingClientRect();
        t.style.setProperty("--mx", (last.clientX - r.left) + "px");
        t.style.setProperty("--my", (last.clientY - r.top) + "px");
      });
    }, { passive:true });
  })();

  /* ---------------- modo ligero: eliminado ----------------
     Si el navegador guardó antes una preferencia "sonarium.ligero", se borra para no dejar rastro. */
  (function(){ try{ localStorage.removeItem("sonarium.ligero"); }catch(e){} document.body.classList.remove("lite"); })();

  /* ---------------- atajos de teclado (computador) ----------------
     /  o  Ctrl+K → buscador (inicio) · Espacio → pausar/iniciar el auto-scroll · ← / → → canción anterior / siguiente de un Espacio.
     Se ignoran si se está escribiendo en un campo o hay una ventana abierta. */
  document.addEventListener("keydown", e => {
    if(e.defaultPrevented || e.altKey || e.isComposing) return;
    const t = e.target, tag = t && t.tagName;
    const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable);
    const k = e.key, ctrlK = (e.ctrlKey || e.metaKey) && (k === "k" || k === "K");
    if(!ctrlK && (e.ctrlKey || e.metaKey)) return;
    if(typing && !ctrlK) return;
    if(document.querySelector(".modal-veil.open") || (typeof tour !== "undefined" && tour.on)) return;
    const songOpen = el.songScreen.style.display !== "none" && document.body.classList.contains("song-open");
    if(ctrlK || k === "/"){
      if(songOpen) return;
      const q = document.getElementById("searchInput");
      if(q){ e.preventDefault(); q.focus(); q.select(); }
      return;
    }
    if(!songOpen || (typeof stage !== "undefined" && stage.on)) return;
    if(k === "PageDown" || k === "PageUp" || k === "ArrowDown" || k === "ArrowUp"){
      // pedales Bluetooth y teclados: avanzan o retroceden casi una pantalla de letra
      const area = el.lyricsArea; if(!area) return;
      e.preventDefault();
      area.scrollBy({ top:(k === "PageDown" || k === "ArrowDown" ? 1 : -1) * Math.round(area.clientHeight * 0.85), behavior: window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    if(k === " " || k === "Spacebar"){
      if(tag === "BUTTON" || tag === "A") return;                  // sobre un botón, Espacio ya lo pulsa
      e.preventDefault(); el.playBtn.click();
    } else if(k === "ArrowLeft" || k === "ArrowRight"){
      const nav = document.getElementById("spaceNav");
      if(!nav || nav.style.display === "none") return;
      const b = document.getElementById(k === "ArrowLeft" ? "spPrev" : "spNext");
      if(b && !b.disabled){ e.preventDefault(); b.click(); }
    }
  });

  /* ---------------- canción abierta desde un espacio: anterior / siguiente / volver ---------------- */
  function spaceList(){
    const sp = songCtx && spaces.find(s => s.id === songCtx.spaceId);
    if(!sp) return null;
    return { sp, ids: (sp.songIds || []).filter(id => songs.some(s => s.id === id && !s.trashedAt)) };
  }
  function updateSpaceNav(){
    const nav = document.getElementById("spaceNav"), L = spaceList();
    const i = L ? L.ids.indexOf(activeId) : -1;
    if(!L || i < 0){ nav.style.display = "none"; el.songScreen.classList.remove("has-nav"); return; }
    nav.style.display = "flex"; el.songScreen.classList.add("has-nav");
    document.getElementById("spPrev").disabled = i === 0;
    document.getElementById("spNext").disabled = i === L.ids.length - 1;
    document.getElementById("spPos").textContent = (i + 1) + "/" + L.ids.length;
    document.getElementById("spBack").title = "Volver a «" + L.sp.name + "»";
  }
  function stepSpace(dir){
    const L = spaceList(); if(!L) return;
    const i = L.ids.indexOf(activeId) + dir;
    if(i < 0 || i >= L.ids.length) return;
    stopAutoScroll();
    el.songRender.dataset.spdir = dir > 0 ? "next" : "prev";
    openSong(L.ids[i]);
  }
  function backToSpace(){
    const L = spaceList();
    if(!L){ toast("Ese espacio ya no existe"); goHome(); return; }
    el.searchInput.value = "";
    loc = { type:"space", id:L.sp.id };
    goHome();
  }
  document.getElementById("spPrev").addEventListener("click", () => stepSpace(-1));
  document.getElementById("spNext").addEventListener("click", () => stepSpace(1));
  document.getElementById("spBack").addEventListener("click", backToSpace);
  document.getElementById("favBtn").addEventListener("click", () => { if(guardReadLock()) return; if(activeId) toggleFav(activeId); });
  document.getElementById("homeBtn").addEventListener("click", () => {
    el.searchInput.value = "";
    loc = { type:"folder", id:null };
    goHome();
  });

  /* ---------------- reordenar las canciones de un espacio arrastrando ≡ (mouse y dedo) ---------------- */
  (function spaceSort(){
    el.songGrid.addEventListener("pointerdown", (e) => {
      const h = e.target.closest(".drag-handle");
      if(!h || loc.type !== "space" || (e.pointerType === "mouse" && e.button !== 0)) return;
      const sp = spaces.find(s => s.id === loc.id); if(!sp) return;
      const cards = [...el.songGrid.querySelectorAll(".song-card")];
      const card = h.closest(".song-card"), from = cards.indexOf(card);
      if(from < 0) return;
      e.preventDefault();
      try{ h.setPointerCapture(e.pointerId); }catch(_){}
      const grid = el.songGrid, rects = cards.map(c => c.getBoundingClientRect());
      const startY = e.clientY, startScroll = grid.scrollTop, dh = rects[from].height + 8;
      let to = from;
      card.classList.add("sorting"); grid.classList.add("sorting");
      const move = (ev) => {
        const gr = grid.getBoundingClientRect();
        if(ev.clientY < gr.top + 50) grid.scrollTop -= 14; else if(ev.clientY > gr.bottom - 50) grid.scrollTop += 14;
        const dy = ev.clientY - startY + (grid.scrollTop - startScroll);
        card.style.transform = "translateY(" + dy + "px) scale(1.015)";
        const center = rects[from].top + rects[from].height/2 + dy;
        let t = from;
        rects.forEach((r, i) => {
          const mid = r.top + r.height/2;
          if(i < from && center < mid) t = Math.min(t, i);
          if(i > from && center > mid) t = Math.max(t, i);
        });
        to = t;
        cards.forEach((c, i) => {
          if(i === from) return;
          let s = 0;
          if(from < to && i > from && i <= to) s = -dh; else if(from > to && i < from && i >= to) s = dh;
          c.style.transform = s ? "translateY(" + s + "px)" : "";
        });
      };
      const end = (ev) => {
        h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", end); h.removeEventListener("pointercancel", end);
        try{ h.releasePointerCapture(e.pointerId); }catch(_){}
        grid.classList.remove("sorting");
        if(ev.type !== "pointercancel" && to !== from){
          const ids = cards.map(c => c.dataset.id);
          const m = ids.splice(from, 1)[0]; ids.splice(to, 0, m);
          sp.songIds = ids.concat((sp.songIds || []).filter(id => !ids.includes(id)));
          persist(); renderHome(false); toast("Orden actualizado");
        } else {
          cards.forEach(c => { c.classList.remove("sorting"); c.style.transform = ""; });
        }
      };
      h.addEventListener("pointermove", move); h.addEventListener("pointerup", end); h.addEventListener("pointercancel", end);
    });
  })();

  /* ---------------- compartir un espacio: enlace, texto y PDF ---------------- */
  const $t = id => document.getElementById(id);
  const share = { id:null, link:"", text:"" };
  const clean = (v, n) => String(v == null ? "" : v).slice(0, n);
  function spaceSongs(sp){ return (sp.songIds || []).map(id => songs.find(s => s.id === id && !s.trashedAt)).filter(Boolean); }
  const bytesToB64u = (u8) => { let s = ""; for(let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const b64uToBytes = (t) => { t = t.replace(/-/g, "+").replace(/_/g, "/"); while(t.length % 4) t += "="; const s = atob(t), u = new Uint8Array(s.length); for(let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  async function packShare(sp){
    const payload = { v:1, n: sp.name, s: spaceSongs(sp).map(s => {
      const o = { t:s.title, a:s.artist || "", k:s.key || "", b:s.body, c:s.color || "" };
      if(s.semi) o.m = s.semi; if(s.capo) o.p = s.capo; if(s.tags && s.tags.length) o.g = s.tags; if(s.bpm) o.q = s.bpm;
      return o;
    }) };
    const json = new TextEncoder().encode(JSON.stringify(payload));
    if(window.CompressionStream){
      const cs = new CompressionStream("gzip"), w = cs.writable.getWriter(); w.write(json); w.close();
      return "z" + bytesToB64u(new Uint8Array(await new Response(cs.readable).arrayBuffer()));
    }
    return "p" + bytesToB64u(json);
  }
  async function unpackShare(code){
    const kind = code[0], raw = b64uToBytes(code.slice(1));
    if(kind === "z"){
      const ds = new DecompressionStream("gzip"), w = ds.writable.getWriter(); w.write(raw); w.close();
      return JSON.parse(new TextDecoder().decode(await new Response(ds.readable).arrayBuffer()));
    }
    return JSON.parse(new TextDecoder().decode(raw));
  }
  function baseUrl(){ return location.href.split("#")[0]; }
  function shareText(sp){
    const L = spaceSongs(sp);
    return "🎶 " + sp.name + "\n" + L.map((s, i) => (i + 1) + ". " + s.title + (s.artist ? " — " + artistLabel(s.artist) : "") + (s.key ? " (" + shiftKeyLabel(s.key, s.semi || 0) + (s.capo ? ", capo " + s.capo : "") + ")" : "")).join("\n") + "\n\nSonarium";
  }
  async function openShare(id){
    const sp = spaces.find(x => x.id === id); if(!sp) return;
    if(!spaceSongs(sp).length){ toast("Este espacio todavía no tiene canciones"); return; }
    share.id = id; share.text = shareText(sp); share.link = "";
    $t("shareTitle").textContent = "Compartir «" + sp.name + "»";
    $t("shareVeil").classList.add("open");
    $t("shareLinkWarn").hidden = true;
    const copyBtn = $t("shareLinkCopy"), sendBtn = $t("shareLinkSend");
    copyBtn.disabled = true; sendBtn.disabled = true; copyBtn.textContent = "Generando enlace…";
    try{
      const packed = await packShare(sp);
      share.link = baseUrl() + "#e=" + packed;
      // intento de enlace corto: se guarda el espacio en la nube y el enlace lleva solo un código
      try{
        if(navigator.onLine && packed.length < 190000){
          const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
          await fbLoad();
          const { doc, setDoc, serverTimestamp } = cloud.fs;
          await setDoc(doc(cloud.db, "compartidos", code), { datos: packed, creado: serverTimestamp() });
          if(share.id === id) share.link = baseUrl() + "#c=" + code;
        }
      }catch(e){ console.warn("enlace corto no disponible", e); }
      if(share.id === id){
        copyBtn.disabled = false; sendBtn.disabled = false; copyBtn.textContent = "Copiar enlace";
        if(share.link.length > 7500){ const w = $t("shareLinkWarn"); w.hidden = false; w.textContent = "El enlace es largo (" + Math.round(share.link.length / 1000) + " mil caracteres). Algunas apps lo cortan: si pasa, mejor usa el PDF o la lista."; }
      }
    }catch(e){
      copyBtn.disabled = false; sendBtn.disabled = false; copyBtn.textContent = "Copiar enlace";
      $t("shareLinkWarn").hidden = false; $t("shareLinkWarn").textContent = "No se pudo crear el enlace en este navegador.";
    }
  }
  function copyText(t, okMsg){
    const done = () => toast(okMsg);
    if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(t).then(done, () => fallbackCopy(t, done)); } else fallbackCopy(t, done);
  }
  function fallbackCopy(t, done){
    const ta = document.createElement("textarea"); ta.value = t; ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta); ta.select();
    try{ document.execCommand("copy"); done(); }catch(e){ toast("No se pudo copiar"); } ta.remove();
  }
  $t("shareClose").addEventListener("click", () => $t("shareVeil").classList.remove("open"));
  $t("shareVeil").addEventListener("click", (e) => { if(e.target.id === "shareVeil") $t("shareVeil").classList.remove("open"); });
  $t("shareLinkCopy").addEventListener("click", () => { if(share.link) copyText(share.link, "Enlace copiado"); });
  $t("shareLinkSend").addEventListener("click", async () => {
    const sp = spaces.find(x => x.id === share.id); if(!sp || !share.link) return;
    if(navigator.share){ try{ await navigator.share({ title:"Sonarium · " + sp.name, text:"Canciones de «" + sp.name + "» en Sonarium", url:share.link }); }catch(e){} }
    else copyText(share.link, "Enlace copiado");
  });
  $t("shareTextCopy").addEventListener("click", () => copyText(share.text, "Lista copiada"));
  $t("shareWa").addEventListener("click", () => window.open("https://wa.me/?text=" + encodeURIComponent(share.text), "_blank", "noopener"));
  $t("sharePrint").addEventListener("click", () => {
    const sp = spaces.find(x => x.id === share.id); if(!sp) return;
    const withLyrics = $t("shareLyrics").checked, L = spaceSongs(sp);
    let h = '<h1>' + escapeHtml(sp.name) + '</h1><div class="pr-sub">' + escapeHtml(new Date().toLocaleDateString("es", { weekday:"long", day:"numeric", month:"long", year:"numeric" })) + ' · ' + L.length + ' canciones</div><ol class="pr-list">' +
      L.map(s => '<li><b>' + escapeHtml(s.title) + '</b>' + (s.artist ? ' <span>' + escapeHtml(artistLabel(s.artist)) + '</span>' : '') + (s.key ? ' <em>' + escapeHtml(shiftKeyLabel(s.key, s.semi || 0)) + (s.capo ? ' · capo ' + s.capo : '') + '</em>' : '') + '</li>').join("") + '</ol>';
    if(withLyrics) h += L.map((s, i) => '<section class="pr-song"><h2>' + (i + 1) + '. ' + escapeHtml(s.title) + '</h2><div class="pr-meta">' + [s.artist ? escapeHtml(artistLabel(s.artist)) : "", s.key ? 'Tono ' + escapeHtml(shiftKeyLabel(s.key, s.semi || 0)) : "", s.capo ? 'Capo ' + s.capo : ""].filter(Boolean).join(" · ") + '</div><div class="pr-body">' + renderSongBody(s.body, (s.semi || 0) - capoOf(s)) + '</div></section>').join("");
    $t("printRoot").innerHTML = h;
    $t("shareVeil").classList.remove("open");
    document.body.classList.add("printing");
    const done = () => { document.body.classList.remove("printing"); $t("printRoot").innerHTML = ""; window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 120);
  });

  /* recibir un espacio compartido (al abrir un enlace con #e=...) */
  const validColor = c => /^#[0-9a-f]{6}$/i.test(c || "") ? c : PALETTE[Math.floor(Math.random() * PALETTE.length)].hex;
  const clampInt = (v, a, b) => { v = parseInt(v, 10); return isFinite(v) ? Math.max(a, Math.min(b, v)) : 0; };
  async function receiveShared(){
    const m = /^#([ecn])=([A-Za-z0-9_-]+)$/.exec(location.hash || "");
    if(!m) return;
    let data, packed = m[2];
    if(m[1] === "c" || m[1] === "n"){
      try{
        await fbLoad();
        const { doc, getDoc } = cloud.fs, snap = await getDoc(doc(cloud.db, "compartidos", m[2]));
        if(!snap.exists()){ history.replaceState(null, "", baseUrl()); toast("Ese enlace ya no existe o está mal escrito"); return; }
        packed = snap.data().datos;
      }catch(e){ toast(navigator.onLine ? "No pude abrir el enlace" : "Necesitas internet para abrir este enlace"); return; }
    }
    history.replaceState(null, "", baseUrl());
    try{ data = await unpackShare(packed); }catch(e){ toast("El enlace no es válido o está incompleto"); return; }
    if(data && data.v === 2 && data.k === "nb"){ await receiveNotebook(data); return; }
    if(!data || data.v !== 1 || !Array.isArray(data.s) || !data.s.length){ toast("El enlace no trae canciones"); return; }
    const list = data.s.slice(0, 60).map(o => ({
      title: clean(o.t, 200).trim() || "Sin título", artist: clean(o.a, 200), key: clean(o.k, 10), body: clean(o.b, 40000), color: validColor(o.c),
      semi: clampInt(o.m, -11, 11), capo: clampInt(o.p, 0, 11), tags: parseTags(Array.isArray(o.g) ? o.g.join(",") : ""), bpm: clampInt(o.q, 40, 220)
    }));
    const name = clean(data.n, 60).trim() || "Espacio compartido";
    const ok = await askDialog({ title:"Te compartieron un espacio", text:"«" + name + "» trae " + list.length + (list.length === 1 ? " canción" : " canciones") + ":", extra: list.map((s, i) => (i + 1) + ". " + s.title).join("\n").slice(0, 500), ok:"Agregar a mi cuaderno" });
    if(!ok) return;
    const ids = [];
    list.forEach(s => {
      const same = songs.find(x => !x.trashedAt && normTitle(x.title) === normTitle(s.title) && x.body === s.body);
      if(same){ ids.push(same.id); return; }
      const id = uid("s-"), o = { id, folderId:null, title:s.title, artist:s.artist, key:s.key, body:s.body, color:s.color };
      if(s.semi) o.semi = s.semi; if(s.capo) o.capo = s.capo; if(s.tags.length) o.tags = s.tags; if(s.bpm) o.bpm = s.bpm;
      songs.unshift(o); ids.push(id);
    });
    const now = Date.now();
    const sp = { id: uid("e-"), name, songIds: ids, createdAt: now, expiresAt: now + 2*24*3600000 };
    spaces.push(sp); persist();
    if(activeId !== null) goHome();
    openSpace(sp.id);
    toast("Espacio «" + name + "» agregado · dura 2 días (puedes editarlo)");
  }
  window.addEventListener("hashchange", () => { if(/^#[ecn]=/.test(location.hash)) receiveShared(); });

  /* ---------------- compartir un cuaderno completo (copia de solo lectura: quien lo abre recibe su propia copia) ---------------- */
  async function packAny(payload){
    const json = new TextEncoder().encode(JSON.stringify(payload));
    if(window.CompressionStream){
      const cs = new CompressionStream("gzip"), w = cs.writable.getWriter(); w.write(json); w.close();
      return "z" + bytesToB64u(new Uint8Array(await new Response(cs.readable).arrayBuffer()));
    }
    return "p" + bytesToB64u(json);
  }
  async function nbShare(id){
    const it = nbGet(id); if(!it) return;
    const st = id === nbActive ? currentState() : nbReadStored(id);
    const list = ((st && st.songs) || []).filter(x => !x.trashedAt);
    if(!list.length){ toast("Este cuaderno todavía no tiene canciones"); return; }
    if(!navigator.onLine){ toast("Necesitas internet para crear el enlace"); return; }
    const fol = ((st && st.folders) || []).filter(f => !f.trashedAt), fids = new Set(fol.map(f => f.id));
    const payload = { v:2, k:"nb", n:it.name, f:fol.map(f => ({ i:f.id, n:f.name, p:f.parentId || null, c:f.color || "" })),
      s:list.map(x => {
        const o = { t:x.title, a:x.artist || "", k:x.key || "", b:x.body, c:x.color || "", d: x.folderId && fids.has(x.folderId) ? x.folderId : null };
        if(x.semi) o.m = x.semi; if(x.capo) o.p = x.capo; if(x.tags && x.tags.length) o.g = x.tags; if(x.bpm) o.q = x.bpm;
        return o;
      }) };
    toast("Creando el enlace…");
    let packed;
    try{ packed = await packAny(payload); }catch(e){ toast("No se pudo crear el enlace en este navegador"); return; }
    if(packed.length >= 190000){
      await askDialog({ title:"El cuaderno es muy grande", text:"Tiene demasiado contenido para un solo enlace (" + list.length + " canciones). Comparte por partes: usa un Espacio con las canciones que quieras enviar." , ok:"Entendido" });
      return;
    }
    try{
      const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
      await fbLoad();
      const { doc, setDoc, serverTimestamp } = cloud.fs;
      await setDoc(doc(cloud.db, "compartidos", code), { datos:packed, creado:serverTimestamp() });
      const link = baseUrl() + "#n=" + code;
      const send = await askDialog({ title:"Enlace de «" + it.name + "»", ok:"Enviar o copiar",
        text:"Quien lo abra recibirá una copia de las " + list.length + " canciones (con sus carpetas) y no podrá cambiar tu cuaderno. Si luego editas el tuyo, el enlace no se actualiza: es una foto de hoy.", extra:link });
      if(!send) return;
      if(navigator.share){ try{ await navigator.share({ title:"Sonarium · " + it.name, text:"Cuaderno «" + it.name + "» en Sonarium", url:link }); return; }catch(e){ if(e && e.name === "AbortError") return; } }
      copyText(link, "Enlace copiado");
    }catch(e){ console.warn("compartir cuaderno", e); toast(navigator.onLine ? "No se pudo crear el enlace" : "Necesitas internet para crear el enlace"); }
  }
  async function receiveNotebook(data){
    const fol = (Array.isArray(data.f) ? data.f : []).slice(0, 80);
    const list = (Array.isArray(data.s) ? data.s : []).slice(0, 400).map(o => ({
      title: clean(o.t, 200).trim() || "Sin título", artist: clean(o.a, 200), key: clean(o.k, 10), body: clean(o.b, 40000), color: validColor(o.c), d: o.d == null ? null : String(o.d),
      semi: clampInt(o.m, -11, 11), capo: clampInt(o.p, 0, 11), tags: parseTags(Array.isArray(o.g) ? o.g.join(",") : ""), bpm: clampInt(o.q, 40, 220)
    }));
    if(!list.length){ toast("El enlace no trae canciones"); return; }
    const name = clean(data.n, 60).trim() || "Cuaderno compartido";
    const ok = await askDialog({ title:"Te compartieron un cuaderno", text:"«" + name + "» trae " + list.length + (list.length === 1 ? " canción" : " canciones") + (fol.length ? " en " + fol.length + (fol.length === 1 ? " carpeta" : " carpetas") : "") + ". Se agregará a este cuaderno dentro de una carpeta nueva.", ok:"Agregar" });
    if(!ok) return;
    const root = { id:uid("f-"), name:clean(name, 40), parentId:null, ord:nextOrd(null), color:PALETTE[0].hex };
    folders.push(root);
    const map = new Map();
    fol.forEach(f => { if(f && f.i != null) map.set(String(f.i), uid("f-")); });
    fol.forEach(f => {
      if(!f || f.i == null) return;
      const parent = f.p != null && map.has(String(f.p)) ? map.get(String(f.p)) : root.id;
      folders.push({ id:map.get(String(f.i)), name:clean(f.n, 40) || "Carpeta", parentId:parent, ord:nextOrd(parent), color:validColor(f.c) });
    });
    let added = 0, skipped = 0;
    list.forEach(x => {
      const dest = x.d != null && map.has(x.d) ? map.get(x.d) : root.id;
      if(songs.find(y => !y.trashedAt && normTitle(y.title) === normTitle(x.title) && y.body === x.body && effFolder(y) === dest)){ skipped++; return; }
      const o = { id:uid("s-"), folderId:dest, title:x.title, artist:x.artist, key:x.key, body:x.body, color:x.color };
      if(x.semi) o.semi = x.semi; if(x.capo) o.capo = x.capo; if(x.tags.length) o.tags = x.tags; if(x.bpm) o.bpm = x.bpm;
      songs.unshift(o); added++;
    });
    persist();
    if(activeId !== null) goHome();
    loc = { type:"folder", id:root.id }; renderHome(true);
    toast("Cuaderno «" + name + "» agregado · " + added + " canciones" + (skipped ? " (" + skipped + " ya las tenías)" : ""));
  }

  /* ---------------- imprimir una carpeta o todo el cuaderno ---------------- */
  const prn = { scope:"folder" };
  function folderTreeIds(fid){
    const out = new Set([fid]); let grow = true, guard = 0;
    while(grow && guard++ < 40){ grow = false; folders.forEach(f => { if(f.parentId && out.has(f.parentId) && !out.has(f.id)){ out.add(f.id); grow = true; } }); }
    return out;
  }
  function printList(scope){
    const alive = songs.filter(s => !s.trashedAt);
    const by = (a, b) => (a.title || "").localeCompare(b.title || "", "es");
    if(scope === "all") return alive.slice().sort(by);
    const fid = loc.type === "folder" ? (loc.id || null) : null;
    if(!fid) return alive.filter(s => effFolder(s) === null).sort(by);
    const ids = folderTreeIds(fid);
    return alive.filter(s => ids.has(effFolder(s))).sort(by);
  }
  function openPrint(){
    const inFolder = loc.type === "folder" && loc.id && folderById(loc.id);
    const nf = printList("folder").length, na = printList("all").length;
    $t("prFolderLbl").textContent = inFolder ? "La carpeta «" + folderById(loc.id).name + "»" : "Lo que está suelto (sin carpeta)";
    $t("prFolderSub").textContent = nf + (nf === 1 ? " canción" : " canciones");
    $t("prAllSub").textContent = na + (na === 1 ? " canción" : " canciones");
    prn.scope = inFolder ? "folder" : "all";
    document.querySelectorAll("[data-prscope]").forEach(b => b.classList.toggle("on", b.dataset.prscope === prn.scope));
    $t("prChords").checked = showChords();
    $t("printVeil").classList.add("open");
  }
  function doPrint(){
    const L = printList(prn.scope);
    if(!L.length){ toast("No hay canciones para imprimir"); return; }
    const lyrics = $t("prLyrics").checked, chords = $t("prChords").checked, index = $t("prIndex").checked;
    const title = prn.scope === "all" ? ((nbGet(nbActive) || {}).name || "Mi cuaderno") : (loc.id && folderById(loc.id) ? folderById(loc.id).name : "Canciones");
    let h = "";
    if(index || !lyrics){
      h += '<h1>' + escapeHtml(title) + '</h1><div class="pr-sub">' + escapeHtml(new Date().toLocaleDateString("es", { day:"numeric", month:"long", year:"numeric" })) + ' · ' + L.length + ' canciones</div><ol class="pr-list">' +
        L.map(s => '<li><b>' + escapeHtml(s.title) + '</b>' + (s.artist ? ' <span>' + escapeHtml(artistLabel(s.artist)) + '</span>' : '') + (s.key ? ' <em>' + escapeHtml(shiftKeyLabel(s.key, s.semi || 0)) + (s.capo ? ' · capo ' + s.capo : '') + '</em>' : '') + '</li>').join("") + '</ol>';
    }
    if(lyrics) h += L.map((s, i) => '<section class="pr-song' + (i === 0 && !(index) ? " pr-first" : "") + '"><h2>' + (i + 1) + '. ' + escapeHtml(s.title) + '</h2><div class="pr-meta">' + [s.artist ? escapeHtml(artistLabel(s.artist)) : "", s.key ? 'Tono ' + escapeHtml(shiftKeyLabel(s.key, s.semi || 0)) : "", s.capo ? 'Capo ' + s.capo : ""].filter(Boolean).join(" · ") + '</div><div class="pr-body' + (chords ? "" : " pr-nochords") + '">' + renderSongBody(s.body, (s.semi || 0) - capoOf(s)) + '</div></section>').join("");
    $t("printRoot").innerHTML = h;
    $t("printVeil").classList.remove("open");
    document.body.classList.add("printing");
    const done = () => { document.body.classList.remove("printing"); $t("printRoot").innerHTML = ""; window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 150);
  }
  $t("printBtn").addEventListener("click", openPrint);
  $t("printClose").addEventListener("click", () => $t("printVeil").classList.remove("open"));
  $t("printCancel").addEventListener("click", () => $t("printVeil").classList.remove("open"));
  $t("printVeil").addEventListener("click", (e) => { if(e.target.id === "printVeil") $t("printVeil").classList.remove("open"); });
  $t("printGo").addEventListener("click", doPrint);
  document.querySelectorAll("[data-prscope]").forEach(b => b.addEventListener("click", () => {
    prn.scope = b.dataset.prscope; document.querySelectorAll("[data-prscope]").forEach(x => x.classList.toggle("on", x === b));
  }));

  /* ---------------- herramientas: metrónomo, afinador y tonos de referencia ---------------- */
  const tools = { ac:null };
  function audioCtx(){
    if(!tools.ac){ const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return null; tools.ac = new AC(); }
    if(tools.ac.state === "suspended") tools.ac.resume();
    return tools.ac;
  }
  function openTools(tab){
    $t("toolsVeil").classList.add("open");
    toolsTab(tab || "metro");
    const song = songs.find(s => s.id === activeId);
    const sv = $t("metroSave"); sv.style.display = song ? "" : "none";
    if(song && song.bpm && !metro.on){ setBpm(song.bpm); }
  }
  function closeTools(){ $t("toolsVeil").classList.remove("open"); tunerStop(); refStop(); }
  function toolsTab(t){
    document.querySelectorAll(".tt").forEach(b => { const on = b.dataset.tt === t; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
    $t("tpMetro").classList.toggle("on", t === "metro"); $t("tpTuner").classList.toggle("on", t === "tuner"); $t("tpRef").classList.toggle("on", t === "ref");
    if(t !== "tuner") tunerStop(); if(t !== "ref") refStop();
  }
  document.querySelector(".tools-tabs").addEventListener("click", (e) => { const b = e.target.closest(".tt"); if(b) toolsTab(b.dataset.tt); });
  $t("toolsClose").addEventListener("click", closeTools);
  $t("toolsVeil").addEventListener("click", (e) => { if(e.target.id === "toolsVeil") closeTools(); });
  $t("toolsBtn").addEventListener("click", () => openTools("metro"));
  $t("toolsHomeBtn").addEventListener("click", () => openTools("metro"));
  $t("mobileTools").addEventListener("click", () => openTools("metro"));

  /* metrónomo (programado con el reloj de audio: no se desfasa) */
  const metro = { on:false, bpm:100, beats:4, beat:0, next:0, timer:0, taps:[], uiTimers:[] };
  function buildDots(){
    $t("metroDots").innerHTML = Array.from({ length: metro.beats }, (_, i) => '<i class="' + (i === 0 ? "acc" : "") + '"></i>').join("");
  }
  function setBpm(v){
    metro.bpm = Math.max(40, Math.min(220, Math.round(v)));
    $t("bpmVal").textContent = metro.bpm; $t("bpmRange").value = metro.bpm; $t("metroPillBpm").textContent = metro.bpm;
  }
  function click(t, accent){
    const ac = tools.ac; if(!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "square"; o.frequency.value = accent ? 1600 : 1000;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.06);
  }
  function metroSched(){
    const ac = tools.ac; if(!ac || !metro.on) return;
    while(metro.next < ac.currentTime + 0.12){
      const idx = metro.beat % metro.beats, when = metro.next;
      click(when, idx === 0);
      const tid = setTimeout(() => {
        if(!metro.on) return;
        const d = $t("metroDots").children; [...d].forEach((x, k) => x.classList.toggle("on", k === idx));
        const pill = $t("metroPill"); pill.classList.remove("tick"); void pill.offsetWidth; pill.classList.add("tick");
      }, Math.max(0, (when - ac.currentTime) * 1000));
      metro.uiTimers.push(tid);
      metro.next += 60 / metro.bpm * (metro.beats === 6 ? 0.5 : 1);
      metro.beat++;
    }
  }
  function metroStart(){
    const ac = audioCtx(); if(!ac){ toast("Tu navegador no permite audio"); return; }
    metro.on = true; metro.beat = 0; metro.next = ac.currentTime + 0.08;
    metroSched(); metro.timer = setInterval(metroSched, 25);
    $t("metroGo").textContent = "■ Detener"; $t("metroPill").hidden = false;
  }
  function metroStop(){
    metro.on = false; clearInterval(metro.timer);
    metro.uiTimers.forEach(clearTimeout); metro.uiTimers = [];
    $t("metroGo").textContent = "▶ Iniciar"; $t("metroPill").hidden = true;
    [...$t("metroDots").children].forEach(x => x.classList.remove("on"));
  }
  $t("metroGo").addEventListener("click", () => metro.on ? metroStop() : metroStart());
  $t("bpmDown").addEventListener("click", () => setBpm(metro.bpm - 1));
  $t("bpmUp").addEventListener("click", () => setBpm(metro.bpm + 1));
  $t("bpmRange").addEventListener("input", (e) => setBpm(parseInt(e.target.value, 10)));
  $t("metroBeats").addEventListener("change", (e) => { metro.beats = parseInt(e.target.value, 10); metro.beat = 0; buildDots(); });
  $t("tapBtn").addEventListener("click", () => {
    const now = performance.now();
    if(metro.taps.length && now - metro.taps[metro.taps.length - 1] > 2000) metro.taps = [];
    metro.taps.push(now); if(metro.taps.length > 6) metro.taps.shift();
    if(metro.taps.length >= 2){
      const gaps = []; for(let i = 1; i < metro.taps.length; i++) gaps.push(metro.taps[i] - metro.taps[i - 1]);
      setBpm(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length));
    }
  });
  $t("metroSave").addEventListener("click", () => {
    if(guardReadLock()) return;
    const song = songs.find(s => s.id === activeId); if(!song) return;
    song.bpm = metro.bpm; persist(); toast("Tempo guardado: " + metro.bpm + " BPM");
  });
  $t("metroPill").addEventListener("click", (e) => { if(e.target.closest("#metroPillStop")) metroStop(); else openTools("metro"); });
  buildDots(); setBpm(100);

  /* tonos de referencia (afinar de oído) */
  const REF_NOTES = [["E2", 82.41, "Mi grave"], ["A2", 110, "La"], ["D3", 146.83, "Re"], ["G3", 196, "Sol"], ["B3", 246.94, "Si"], ["E4", 329.63, "Mi agudo"], ["A4", 440, "La 440"], ["C4", 261.63, "Do central"]];
  let refPlay = null;
  $t("refGrid").innerHTML = REF_NOTES.map((n, i) => '<button class="glass-btn" data-ref="' + i + '"><b>' + n[0].replace(/\d/, "") + '</b><small>' + n[2] + '</small></button>').join("");
  function refStop(){
    if(!refPlay) return;
    const { o, g } = refPlay, ac = tools.ac;
    try{ g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.05); o.stop(ac.currentTime + 0.3); }catch(e){}
    refPlay = null; document.querySelectorAll("[data-ref]").forEach(b => b.classList.remove("on"));
  }
  $t("refGrid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ref]"); if(!b) return;
    const was = b.classList.contains("on"); refStop(); if(was) return;
    const ac = audioCtx(); if(!ac) return;
    const o = ac.createOscillator(), g = ac.createGain(), f = REF_NOTES[+b.dataset.ref][1];
    o.type = "triangle"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.35, ac.currentTime + 0.05);
    o.connect(g).connect(ac.destination); o.start(); refPlay = { o, g }; b.classList.add("on");
  });

  /* afinador con micrófono (autocorrelación) */
  const tuner = { stream:null, src:null, an:null, raf:0, hist:[], last:0 };
  function autoCorrelate(buf, sr){
    let SIZE = buf.length, rms = 0;
    for(let i = 0; i < SIZE; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / SIZE); if(rms < 0.012) return -1;
    let r1 = 0, r2 = SIZE - 1; const th = 0.2;
    for(let i = 0; i < SIZE / 2; i++) if(Math.abs(buf[i]) < th){ r1 = i; break; }
    for(let i = 1; i < SIZE / 2; i++) if(Math.abs(buf[SIZE - i]) < th){ r2 = SIZE - i; break; }
    buf = buf.slice(r1, r2); SIZE = buf.length; if(SIZE < 200) return -1;
    const c = new Float32Array(SIZE);
    for(let i = 0; i < SIZE; i++) for(let j = 0; j < SIZE - i; j++) c[i] += buf[j] * buf[j + i];
    let d = 0; while(d < SIZE - 1 && c[d] > c[d + 1]) d++;
    let max = -1, pos = -1;
    for(let i = d; i < SIZE; i++) if(c[i] > max){ max = c[i]; pos = i; }
    if(pos < 1 || pos >= SIZE - 1) return -1;
    let T0 = pos; const x1 = c[T0 - 1], x2 = c[T0], x3 = c[T0 + 1], a = (x1 + x3 - 2 * x2) / 2, b = (x3 - x1) / 2;
    if(a) T0 = T0 - b / (2 * a);
    return sr / T0;
  }
  function tunerLoop(){
    if(!tuner.an) return;
    const buf = new Float32Array(tuner.an.fftSize); tuner.an.getFloatTimeDomainData(buf);
    const f = autoCorrelate(buf, tools.ac.sampleRate);
    if(f > 60 && f < 1200){
      tuner.hist.push(f); if(tuner.hist.length > 5) tuner.hist.shift();
      const m = [...tuner.hist].sort((a, b) => a - b)[Math.floor(tuner.hist.length / 2)];
      const n = 12 * Math.log2(m / 440) + 69, r = Math.round(n), cents = Math.round((n - r) * 100);
      const name = toNotation(SHARPS[((r % 12) + 12) % 12]);
      $t("tnNote").textContent = name; $t("tnHz").textContent = m.toFixed(1) + " Hz";
      $t("tnNeedle").style.left = (50 + Math.max(-50, Math.min(50, cents))) + "%";
      const ok = Math.abs(cents) <= 5;
      $t("tpTuner").classList.toggle("ok", ok);
      $t("tnCents").textContent = ok ? "✔ Afinada" : (cents < 0 ? "♭ Muy grave: sube " + Math.abs(cents) + "¢" : "♯ Muy aguda: baja " + cents + "¢");
      tuner.last = performance.now();
    } else if(performance.now() - tuner.last > 1200){
      tuner.hist = []; $t("tpTuner").classList.remove("ok");
    }
    tuner.raf = requestAnimationFrame(() => { tuner.tm = setTimeout(tunerLoop, 45); });
  }
  async function tunerStart(){
    if(tuner.starting || tuner.stream) return;
    const ac = audioCtx(); if(!ac){ toast("Tu navegador no permite audio"); return; }
    tuner.starting = true;
    let stream;
    try{
      stream = await navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:false, noiseSuppression:false, autoGainControl:false } });
    }catch(e){ tuner.starting = false; toast("No se pudo usar el micrófono (revisa el permiso del navegador)"); return; }
    tuner.starting = false;
    if(!$t("toolsVeil").classList.contains("open") || !$t("tpTuner").classList.contains("on")){
      stream.getTracks().forEach(t => t.stop());
      return;
    }
    tuner.stream = stream;
    tuner.src = ac.createMediaStreamSource(tuner.stream);
    tuner.an = ac.createAnalyser(); tuner.an.fftSize = 2048; tuner.src.connect(tuner.an);
    $t("tunerGo").textContent = "■ Detener"; $t("tnHz").textContent = "Escuchando…"; tunerLoop();
  }
  function tunerStop(){
    cancelAnimationFrame(tuner.raf);
    clearTimeout(tuner.tm);
    tuner.starting = false;
    if(tuner.stream){ tuner.stream.getTracks().forEach(t => t.stop()); tuner.stream = null; }
    if(tuner.src){ try{ tuner.src.disconnect(); }catch(e){} tuner.src = null; }
    tuner.an = null; tuner.hist = [];
    const g = $t("tunerGo"); if(g) g.textContent = "🎙 Activar micrófono";
    if($t("tnNote")){ $t("tnNote").textContent = "—"; $t("tnHz").textContent = "Pulsa «Activar» y toca una cuerda"; $t("tnCents").innerHTML = "&nbsp;"; $t("tnNeedle").style.left = "50%"; $t("tpTuner").classList.remove("ok"); }
  }
  $t("tunerGo").addEventListener("click", () => tuner.stream ? tunerStop() : tunerStart());

  /* ---------------- modo escenario: letra grande, sin botones, pantalla encendida ---------------- */
  const STAGE_KEY = "sonarium.escenario";
  const stage = { on:false, size:28, fs:false, lock:null, timer:0, dom:false, auto:true };
  function stageStoredSize(){
    let n = 0; try{ n = parseInt(localStorage.getItem(STAGE_KEY), 10); }catch(e){}
    return (n >= 16 && n <= 64) ? n : (window.innerWidth < 700 ? 22 : 30);
  }
  function stageDom(){
    let b = document.getElementById("stageBar");
    if(b) return b;
    b = document.createElement("div"); b.id = "stageBar";
    b.innerHTML =
      '<button data-st="exit" class="st-exit" title="Salir del modo escenario" aria-label="Salir">✕</button>' +
      '<span class="st-grp" id="stNav"><button data-st="prev" title="Canción anterior" aria-label="Anterior">‹</button><button data-st="next" title="Siguiente canción" aria-label="Siguiente">›</button></span>' +
      '<span class="st-grp"><button data-st="smaller" aria-label="Letra más pequeña">A−</button><button data-st="bigger" aria-label="Letra más grande">A+</button></span>' +
      '<span class="st-grp"><button data-st="down" aria-label="Bajar tono">−</button><b id="stKey">C</b><button data-st="up" aria-label="Subir tono">+</button></span>' +
      '<span class="st-grp"><button data-st="play" id="stPlay" aria-label="Auto-scroll">▶</button><input type="range" id="stSpeed" min="1" max="10" value="4" aria-label="Velocidad"></span>';
    document.body.appendChild(b);
    b.addEventListener("click", (e) => {
      const t = e.target.closest("[data-st]"); if(!t) return;
      const a = t.dataset.st;
      if(a === "exit") exitStage();
      else if(a === "prev") stepSpace(-1);
      else if(a === "next") stepSpace(1);
      else if(a === "bigger" || a === "smaller"){
        stage.auto = false;
        stage.size = Math.max(14, Math.min(64, stage.size + (a === "bigger" ? 2 : -2)));
        try{ localStorage.setItem(STAGE_KEY, String(stage.size)); }catch(_){}
        document.documentElement.style.setProperty("--stage-size", stage.size + "px");
      }
      else if(a === "up") updateTranspose(1);
      else if(a === "down") updateTranspose(-1);
      else if(a === "play"){ document.getElementById("playBtn").click(); stageSync(); }
      stageWake();
    });
    b.querySelector("#stSpeed").addEventListener("input", (e) => {
      el.speedRange.value = e.target.value; el.speedRange.dispatchEvent(new Event("input")); stageWake();
    });
    return b;
  }
  function stageSync(){
    if(!stage.on) return;
    const song = songs.find(s => s.id === activeId); if(!song) return;
    const k = document.getElementById("stKey"); if(k) k.textContent = el.keyLabel.textContent;
    if(stage.auto){   // sin tamaño elegido: el más grande que quepa sin cortar la línea más larga
      let sz = stageStoredSize();
      const apply = () => document.documentElement.style.setProperty("--stage-size", sz + "px");
      apply();
      while(sz > 14 && el.lyricsArea.scrollWidth > el.lyricsArea.clientWidth + 1){ sz -= 1; apply(); }
      stage.size = sz;
    }
    const L = spaceList(), i = L ? L.ids.indexOf(activeId) : -1, nav = document.getElementById("stNav");
    if(nav){
      nav.style.display = (L && i >= 0) ? "" : "none";
      nav.querySelector('[data-st="prev"]').disabled = i <= 0;
      nav.querySelector('[data-st="next"]').disabled = !L || i >= L.ids.length - 1;
    }
    const pl = document.getElementById("stPlay"); if(pl) pl.textContent = autoScroll.playing ? "❚❚" : "▶";
    const sp = document.getElementById("stSpeed"); if(sp) sp.value = el.speedRange.value;
  }
  function stageWake(){
    const b = document.getElementById("stageBar"); if(!b) return;
    b.classList.add("show"); clearTimeout(stage.timer);
    stage.timer = setTimeout(() => b.classList.remove("show"), 4200);
  }
  async function stageLock(){
    try{ if("wakeLock" in navigator && !stage.lock){ stage.lock = await navigator.wakeLock.request("screen"); stage.lock.addEventListener("release", () => { stage.lock = null; }); } }catch(e){}
  }
  function enterStage(){
    if(stage.on || activeId === null) return;
    stage.on = true; stage.size = stageStoredSize();
    let had = false; try{ had = !!localStorage.getItem(STAGE_KEY); }catch(e){}
    stage.auto = !had;
    document.documentElement.style.setProperty("--stage-size", stage.size + "px");
    document.body.classList.add("stage");
    stageDom(); stageSync(); stageWake(); stageLock();
    try{
      const r = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      if(r && r.then) r.then(() => { stage.fs = true; }).catch(() => {});
    }catch(e){}
    toast("Toca la letra para ver u ocultar los controles");
  }
  function exitStage(){
    if(!stage.on) return;
    stage.on = false;
    document.body.classList.remove("stage");
    const b = document.getElementById("stageBar"); if(b) b.classList.remove("show");
    clearTimeout(stage.timer);
    if(stage.lock){ try{ stage.lock.release(); }catch(e){} stage.lock = null; }
    if(document.fullscreenElement){ try{ document.exitFullscreen(); }catch(e){} }
    stage.fs = false;
  }
  document.getElementById("stageBtn").addEventListener("click", enterStage);
  el.lyricsArea.addEventListener("click", (e) => {
    if(!stage.on) return;
    e.stopImmediatePropagation();
    const sel = window.getSelection && String(window.getSelection()); if(sel) return;
    const b = document.getElementById("stageBar");
    if(b.classList.contains("show")){ b.classList.remove("show"); clearTimeout(stage.timer); } else stageWake();
  }, true);
  document.addEventListener("fullscreenchange", () => { if(stage.on && stage.fs && !document.fullscreenElement) exitStage(); });
  document.addEventListener("visibilitychange", () => { if(stage.on && !document.hidden) stageLock(); });
  document.addEventListener("keydown", (e) => {
    if(!stage.on) return;
    if(e.key === "Escape") exitStage();
    else if(e.key === "ArrowRight" || e.key === "PageDown"){ if(spaceList()) stepSpace(1); }
    else if(e.key === "ArrowLeft"){ if(spaceList()) stepSpace(-1); }
    else if(e.key === " " && e.target === document.body){ e.preventDefault(); document.getElementById("playBtn").click(); stageSync(); stageWake(); }
  });
  // si se sale de la canción (casa / volver), se sale también del escenario
  const _goHome0 = goHome; goHome = function(){ exitStage(); return _goHome0.apply(this, arguments); };

  /* ---------------- hoja "Más opciones" (celular) ---------------- */
  function closeMore(){ document.getElementById("moreVeil").classList.remove("open"); }
  document.getElementById("mobileMore").addEventListener("click", () => document.getElementById("moreVeil").classList.add("open"));
  document.getElementById("moreClose").addEventListener("click", closeMore);
  document.getElementById("moreVeil").addEventListener("click", (e) => { if(e.target.id === "moreVeil") closeMore(); });
  document.getElementById("moreList").addEventListener("click", (e) => { if(e.target.closest("button")) closeMore(); });
  document.getElementById("mobileView").addEventListener("click", () => document.getElementById("viewBtn").click());

  /* ---------------- barra lateral: los botones se mudan con animación ---------------- */
  const SIDE_KEY = "sonarium.barra";
  const SIDE_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>';
  const sideState = { on:false, holders:new Map() };
  document.getElementById("sideToggle").innerHTML = SIDE_SVG;
  document.querySelector("#sideCollapse .ic").innerHTML = SIDE_SVG;
  const isWide = () => window.matchMedia("(min-width:901px)").matches;
  function sidePref(){ try{ return localStorage.getItem(SIDE_KEY); }catch(e){ return null; } }
  function sideNodes(){
    const base = ["newFolderBtn", "newSpaceBtn", "importBtn", "exportBtn", "printBtn"]
      .map(id => document.getElementById(id)).filter(Boolean);
    const tr = document.getElementById("trashToggle");
    if(tr && tr.parentElement) base.push(tr.parentElement);
    return base;
  }
  function applySide(animate){
    const want = isWide() && sidePref() === "on";
    if(want === sideState.on) return;
    const home = el.homeScreen, slot = document.getElementById("sideSlot"), nodes = sideNodes();
    const manageWrap = document.getElementById("nbManageWrap"), manageBtn = document.getElementById("nbManageBtn");
    if(manageWrap){ manageWrap.classList.remove("open"); if(manageBtn) manageBtn.setAttribute("aria-expanded", "false"); }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const doAnim = !!animate && !reduce && home.style.display !== "none";
    const fallbackRect = manageBtn ? manageBtn.getBoundingClientRect() : null;
    const before = doAnim ? nodes.map(n => {
      const r = n.getBoundingClientRect();
      return (r.width > 0 || r.height > 0) ? r : fallbackRect;
    }) : null;
    if(want){
      nodes.forEach(n => {
        if(!n || !n.parentNode || sideState.holders.has(n)) return;
        const c = document.createComment("slot");
        n.parentNode.insertBefore(c, n); sideState.holders.set(n, c); slot.appendChild(n);
      });
    } else {
      sideState.holders.forEach((c, n) => { if(c && c.parentNode) c.parentNode.replaceChild(n, c); });
      sideState.holders.clear();
    }
    home.classList.toggle("has-side", want);
    sideState.on = want;
    updateTrashBadge();
    if(doAnim){
      nodes.forEach((n, i) => {
        const a = before[i], b = n.getBoundingClientRect();
        if(!a || (b.width === 0 && b.height === 0)) return;
        n.animate([
          { transform:"translate(" + (a.left - b.left) + "px," + (a.top - b.top) + "px) scale(.92)", opacity:.55 },
          { transform:"none", opacity:1 }
        ], { duration:760 + i*70, easing:"cubic-bezier(.34,1.25,.64,1)", fill:"backwards" });
      });
    }
  }
  function setSide(on, animate){
    try{ localStorage.setItem(SIDE_KEY, on ? "on" : "off"); }catch(e){}
    applySide(animate);
  }
  document.getElementById("sideToggle").addEventListener("click", () => setSide(true, true));
  document.getElementById("sideCollapse").addEventListener("click", () => setSide(false, true));
  document.getElementById("sideNewSong").addEventListener("click", () => openModal(null));
  window.addEventListener("resize", () => applySide(false));
  function afterSplash(fn){
    const t = () => { if(document.getElementById("splash")) setTimeout(t, 250); else setTimeout(fn, 800); };
    t();
  }

  /* ---------------- scroll desde cualquier parte del inicio (encabezado, barra, migas) ---------------- */
  (function forwardScroll(){
    const home = el.homeScreen, grid = el.songGrid;
    home.addEventListener("wheel", (e) => {
      if(e.target.closest(".song-grid")) return;
      if(Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      if(grid.scrollHeight <= grid.clientHeight) return;
      grid.scrollTop += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      e.preventDefault();
    }, { passive:false });
    let ty = null;
    home.addEventListener("touchstart", (e) => { ty = e.target.closest(".song-grid") ? null : e.touches[0].clientY; }, { passive:true });
    home.addEventListener("touchmove", (e) => {
      if(ty === null) return;
      const y = e.touches[0].clientY;
      grid.scrollTop += ty - y; ty = y;
    }, { passive:true });
  })();

  /* ---------------- recorrido guiado + guía completa ---------------- */
  const touchUI = () => window.matchMedia("(hover:none), (pointer:coarse)").matches || window.innerWidth <= 820;
  const tourPick = x => (x && typeof x === "object") ? (touchUI() ? x.m : x.pc) : x;
  const TOUR_HOME = [
    { sel:"", t:"¡Bienvenido a Sonarium! 🎶", d:"Un cancionero con acordes para todos: liturgia, alabanza, popular, lo que cantes. Te muestro cada botón; puedes saltarlo cuando quieras." },
    { sel:"#newSongBtn, #mobileNewSong, #sideNewSong", t:"Crea tu primera canción", d:"Escribe la letra y pon cada acorde entre corchetes, así: [Am]Vamos a [F]cantar. ¿Copiaste una con los acordes encima de la letra? Pégala y Sonarium la convierte." },
    { sel:"#searchInput", t:"Encuentra lo que sea", d:{ pc:"Busca por título, artista o por una frase de la letra; los resultados salen por secciones. Atajo: pulsa / o Ctrl+K desde cualquier parte del Cuaderno.", m:"Busca por título, artista o por una frase de la letra; los resultados salen por secciones." } },
    { sel:"#sortSel", t:"Ordena a tu gusto", d:"Por recientes, de la A a la Z o por artista." },
    { sel:"#viewBtn, #mobileView", t:"Lista o cuadrícula", d:"Cambia entre tarjetas grandes y una lista compacta, ideal para repertorios largos." },
    { sel:"#newFolderBtn", t:"Organiza con carpetas", d:{ pc:"Crea carpetas y subcarpetas, y arrastra las canciones hasta ellas. También puedes cargar las carpetas de la liturgia.", m:"Crea carpetas y subcarpetas. Para mover una canción, usa el botón 📁 de su tarjeta. También puedes cargar las carpetas de la liturgia." } },
    { sel:"#newSpaceBtn", t:"Espacios temporales", d:"Reúne las canciones de un momento dado, como la misa del domingo, y pasa de una a otra con ‹ ›. Al vencer, el espacio desaparece solo y las canciones siguen en tu Cuaderno." },
    { sel:"#libBtn", t:"Biblioteca compartida", d:"Canciones que otras personas comparten. Añade las que te sirvan a tu Cuaderno con un toque." },
    { sel:"#toolsHomeBtn", t:"Metrónomo y afinador", d:"Mantén el tempo y afina tu instrumento sin salir de la app. Si deja el metrónomo sonando, verás una pastilla para detenerlo." },
    { sel:"#themeBtn", t:"Tema claro u oscuro", d:"Cambia el aspecto de toda la app. También puede seguir el tema de tu dispositivo (en Tu cuenta)." },
    { sel:"#exportBtn", t:"Exportar, importar y PDF", d:"Exporta todo tu repertorio como copia (.json). Importa ese respaldo, o archivos ChordPro (.cho) y de texto (.txt), varios a la vez. «Desde PDF» saca canciones de un PDF." },
    { sel:"#mobileMore", t:"Más opciones", d:"Aquí están Exportar, Importar, Desde PDF, Biblioteca, Metrónomo, Tema y Copias de seguridad." },
    { sel:"#trashToggle, #mobileTrash", t:"Papelera", d:"Lo que eliminas pasa primero por aquí: puedes recuperarlo si te arrepientes." },
    { sel:"#backupBtn", t:"Copias de seguridad", d:"Sonarium guarda copias automáticas en este dispositivo y el historial de versiones de cada canción. Desde aquí restauras o descargas una." },
    { sel:"#accountBtn", t:"Tu cuenta", d:"Inicia sesión para guardar tu Cuaderno cifrado en la nube y verlo en tu celular, tablet y computador. Aquí también eliges avatar, tema, si ves acordes y la guía completa." },
    { sel:"#sideToggle", t:"Barra lateral", d:"En pantallas grandes puedes mover los botones a una barra a la izquierda; pasa el cursor para ver los nombres." },
    { sel:"", chain:true, t:"Y ahora, dentro de una canción", d:"Toca una canción para abrirla. Si ya tienes alguna, te la muestro por dentro para explicarte sus controles." }
  ];
  const TOUR_SONG = [
    { sel:"#backBtn", t:"Volver al Cuaderno", d:{ pc:"Te lleva de vuelta a tu lista (también con el botón 🏠 de abajo).", m:"Vuelve al Cuaderno. También sirve el gesto o botón «Atrás» de tu celular, y el botón 🏠 de abajo." } },
    { sel:".size-pill", t:"Tamaño de letra", d:"A− y A+ agrandan o achican la letra. Se recuerda para la próxima vez." },
    { sel:"#chordsBtn", t:"Mostrar u ocultar acordes", d:"Deja solo la letra cuando no necesites los acordes (por ejemplo, para cantar con la asamblea)." },
    { sel:"#notaBtn", t:"Cifrado: ABC o Do Re Mi", d:"Cambia cómo se escriben los acordes: americano (A B C) o latino (Do Re Mi)." },
    { sel:".key-pill:not(.capo-pill)", t:"Transportar el tono", d:"− y + suben o bajan el tono de a semitono y recalculan todos los acordes. La canción original no se modifica." },
    { sel:"#capoPill", t:"Capo (cejilla)", d:"Indica en qué traste pones la cejilla: Sonarium te muestra los acordes que debes tocar con ella." },
    { sel:"#favBtn", t:"Favorita", d:"Marca la canción con ⭐ para encontrarla rápido en el filtro de favoritas del Cuaderno." },
    { sel:"#songMoreBtn", t:"Más acciones", d:"Aquí se agrupan: Modo escenario, Proyectar letra, Metrónomo y afinador, Agregar a un espacio, Mover de carpeta, Descargar (.cho), Editar y Eliminar." },
    { sel:"#stageBtn", t:"Modo escenario", d:"Letra grande y sin distracciones para cantar frente al grupo." },
    { sel:"#projBtn", t:"Proyectar la letra", d:"Abre la letra, sin acordes, en pantalla grande para un proyector o televisor." },
    { sel:"#toolsBtn", t:"Metrónomo y afinador", d:"Tempo y afinación a mano mientras tocas." },
    { sel:"#spaceBtn", t:"Agregar a un espacio", d:"Suma la canción a un espacio temporal, como el repertorio del domingo." },
    { sel:"#moveBtn", t:"Mover de carpeta", d:"Cambia la canción a otra carpeta." },
    { sel:"#exportSongBtn", t:"Descargar la canción", d:"Guarda esta canción como archivo ChordPro (.cho), que abren casi todas las apps de acordes." },
    { sel:"#editBtn", t:"Editar", d:"Cambia título, artista, tono y letra. Con «Versiones anteriores» puedes volver a una versión previa." },
    { sel:"#deleteBtn", t:"Eliminar", d:"Envía la canción a la Papelera; no se pierde de inmediato." },
    { sel:".chord-tag", t:"Toca un acorde", d:"Verás su diagrama para guitarra, ukulele y piano." },
    { sel:"#playBtn", t:"Auto-scroll", d:{ pc:"▶ desplaza la letra sola mientras cantas. Con la barra espaciadora la activas o pausas.", m:"▶ desplaza la letra sola mientras cantas. Ajusta la velocidad con el control de al lado." } },
    { sel:"#speedRange", t:"Velocidad", d:"Más lento o más rápido, para ir al ritmo de la canción." },
    { sel:"#spaceNav", t:"Canciones del espacio", d:{ pc:"‹ Anterior y Siguiente › te pasan por el repertorio. También con las flechas ← y →.", m:"‹ Anterior y Siguiente › te pasan por el repertorio del espacio." } },
    { sel:"#lyricsArea", t:"Toca la letra", d:{ pc:"Un clic sobre la letra oculta los controles para leer sin distracciones; ▾ los trae de vuelta. La columnas se ajustan solas para que la canción quepa sin desplazarte.", m:"Un toque sobre la letra oculta los controles para leer sin distracciones; ▾ los trae de vuelta. Las columnas se ajustan solas (y mientras la canción está abierta, la pantalla no se apaga)." } },
    { sel:"", t:"¡Listo para cantar! 🎸", d:"Cuando quieras repasar todo con calma, abre «Guía completa de uso» en Tu cuenta" + " (o pulsa ? en el computador)." }
  ];
  const tour = { on:false, i:0, steps:[], kind:"casa" };
  function visibleEl(sel){
    return [...document.querySelectorAll(sel)].find(n => {
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== "hidden";
    }) || null;
  }
  function tourDom(){
    let t = document.getElementById("tour");
    if(t) return t;
    t = document.createElement("div"); t.id = "tour";
    t.innerHTML = '<div class="tour-block"></div><div class="tour-spot nofocus" id="tourSpot"></div>' +
      '<div class="tour-card" id="tourCard"><div class="tour-count" id="tourCount"></div><h4 id="tourTitle"></h4><p id="tourText"></p>' +
      '<div class="tour-dots" id="tourDots"></div>' +
      '<div class="tour-btns"><button class="tour-skip" id="tourSkip" type="button">Saltar</button><span style="flex:1"></span>' +
      '<button class="glass-btn" id="tourBack" type="button">Atrás</button><button class="glass-btn primary" id="tourNext" type="button">Siguiente</button></div></div>';
    document.body.appendChild(t);
    document.getElementById("tourSkip").addEventListener("click", () => endTour());
    document.getElementById("tourBack").addEventListener("click", () => showTourStep(tour.i - 1));
    document.getElementById("tourNext").addEventListener("click", () => {
      const s = tour.steps[tour.i];
      if(s && s.chain && songs.length){ finishTour(); setTimeout(() => startTour("cancion"), 350); return; }
      if(tour.i >= tour.steps.length - 1) endTour(); else showTourStep(tour.i + 1);
    });
    return t;
  }
  function showTourStep(i){
    if(i < 0 || i >= tour.steps.length) return;
    tour.i = i;
    const s = tour.steps[i], spot = document.getElementById("tourSpot"), card = document.getElementById("tourCard");
    document.getElementById("tourCount").textContent = (i + 1) + " / " + tour.steps.length;
    document.getElementById("tourTitle").textContent = s.t;
    document.getElementById("tourText").textContent = tourPick(s.d);
    document.getElementById("tourDots").innerHTML = tour.steps.length > 14 ? "" : tour.steps.map((_, k) => '<i' + (k === i ? ' class="on"' : '') + '></i>').join("");
    document.getElementById("tourBack").style.visibility = i ? "visible" : "hidden";
    document.getElementById("tourNext").textContent = (s.chain && songs.length) ? "Ver la canción" : i === tour.steps.length - 1 ? "¡Listo!" : "Siguiente";
    const W = window.innerWidth, H = window.innerHeight, cw = Math.min(340, W - 28);
    card.style.width = cw + "px";
    const ch = card.offsetHeight;
    const target = s.sel ? visibleEl(s.sel) : null;
    if(target){
      const r = target.getBoundingClientRect(), pad = 7;
      const rad = (parseFloat(getComputedStyle(target).borderTopLeftRadius) || 12) + pad;
      spot.classList.remove("nofocus");
      spot.style.cssText = "left:" + (r.left - pad) + "px;top:" + (r.top - pad) + "px;width:" + (r.width + pad*2) + "px;height:" + (r.height + pad*2) + "px;border-radius:" + rad + "px";
      let top = r.bottom + pad + 14;
      if(top + ch > H - 12) top = r.top - pad - 14 - ch;
      if(top < 12) top = Math.max(12, Math.min(H - ch - 12, H/2 - ch/2));
      card.style.left = Math.max(14, Math.min(W - cw - 14, r.left + r.width/2 - cw/2)) + "px";
      card.style.top = top + "px";
    } else {
      spot.classList.add("nofocus");
      spot.style.cssText = "left:50%;top:50%;width:0;height:0;border-radius:0";
      card.style.left = (W - cw)/2 + "px";
      card.style.top = Math.max(12, (H - ch)/2) + "px";
    }
  }
  function startTour(kind){
    if(tour.on) return;
    kind = kind === "cancion" ? "cancion" : "casa";
    document.querySelectorAll(".modal-veil.open").forEach(v => v.classList.remove("open"));
    if(kind === "cancion"){
      if(activeId === null){
        const first = songs[0];
        if(!first){ toast("Crea una canción para ver su recorrido"); return; }
        openSong(first.id);
      }
    } else if(activeId !== null) goHome();
    // la pantalla de la canción tarda un instante en aparecer
    setTimeout(() => {
      const all = kind === "cancion" ? TOUR_SONG : TOUR_HOME;
      tour.kind = kind;
      tour.steps = all.filter(s => !s.sel || visibleEl(s.sel));
      tour.on = true;
      tourDom().classList.add("on");
      showTourStep(0);
    }, kind === "cancion" ? 900 : 0);
  }
  function finishTour(){
    if(!tour.on) return;
    tour.on = false;
    const t = document.getElementById("tour"); if(t) t.classList.remove("on");
  }
  function endTour(){
    if(!tour.on) return;
    finishTour();
    if(tour.kind === "cancion" && activeId !== null) goHome();
    if(cloud.user && !(prefsNow() && prefsNow().tour)) setPref({ tour:true });
  }
  window.addEventListener("resize", () => { if(tour.on) showTourStep(tour.i); });
  document.addEventListener("keydown", (e) => {
    if(!tour.on) return;
    if(e.key === "ArrowRight" && tour.i < tour.steps.length - 1) showTourStep(tour.i + 1);
    else if(e.key === "ArrowLeft") showTourStep(tour.i - 1);
    else if(e.key === "Escape") endTour();
  });

  /* ---------------- guía completa de uso ---------------- */
  const GUIDE = [
    { id:"inicio", n:"Cuaderno", items:[
      ["➕","Nueva canción","Escribe la letra con los acordes entre corchetes: [Am]Vamos a [F]cantar.",{ pc:"El botón está arriba (o en la barra lateral).", m:"El botón «+ Nueva canción» está abajo, en la barra de herramientas." }],
      ["🔎","Búsqueda","Encuentra por título, artista o una frase de la letra. Los resultados se agrupan en secciones: título, artista y letra.",{ pc:"Atajo: / o Ctrl+K lleva el cursor a la búsqueda.", m:"" }],
      ["↕","Ordenar","Recientes, A–Z o por artista (agrupa las canciones bajo cada artista).",null],
      ["▦","Lista o cuadrícula","Tarjetas grandes o lista compacta para repertorios largos.",null],
      ["⭐","Favoritas","Toca la estrella de una canción y luego filtra por favoritas.",null],
      ["📁","Carpetas","Crea carpetas y subcarpetas; también puedes cargar las de la liturgia.",{ pc:"Arrastra una canción hasta una carpeta para moverla.", m:"Para mover una canción usa el botón 📁 de su tarjeta." }],
      ["⏱","Espacios temporales","Reúnen las canciones de un momento (la misa del domingo). Al vencer desaparece el espacio, no las canciones.",null],
      ["🗑","Papelera","Lo que eliminas pasa primero por aquí y puedes recuperarlo.",null],
      ["📚","Biblioteca compartida","Canciones de otras personas: añádelas con un toque o comparte las tuyas.",null],
      ["🎼","Metrónomo y afinador","Siempre a mano; el metrónomo puede seguir sonando mientras cantas.",null],
      ["🌓","Tema","Claro, oscuro o el del dispositivo.",null],
      ["⬇","Exportar e importar","Exporta todo como respaldo (.json). Importa ese respaldo o archivos ChordPro (.cho, .crd, .pro) y de texto (.txt), varios a la vez. «Desde PDF» extrae canciones de un PDF.",{ pc:"Están arriba, junto a los demás botones.", m:"Están en el botón ⋯ de la barra de abajo." }],
      ["🛟","Copias de seguridad","Copias automáticas en este dispositivo e historial de versiones por canción (cada cuaderno tiene las suyas).",null],
      ["Aa","Accesibilidad","Tamaño del texto, contraste alto y reducir animaciones. Se aplica a toda la página y se recuerda.",null]
    ]},
    { id:"cancion", n:"Canción", items:[
      ["←","Volver","Regresa al Cuaderno.",{ pc:"También con el botón 🏠 de abajo.", m:"También con el gesto o botón «Atrás» del celular y el botón 🏠." }],
      ["A±","Tamaño de letra","A− y A+; se recuerda.",null],
      ["🎸","Acordes","Muestra u oculta los acordes y deja solo la letra.",null],
      ["ABC","Cifrado","Alterna entre A B C y Do Re Mi.",null],
      ["−+","Tono","Sube o baja de a semitono y recalcula los acordes.",null],
      ["🎚","Capo","Elige el traste de la cejilla y ve qué acordes tocar con ella.",null],
      ["☆","Favorita","Marca la canción para encontrarla rápido.",null],
      ["🎤","Modo escenario","Letra grande y sin distracciones.",null],
      ["📽️","Proyectar","Letra sin acordes en pantalla grande.",null],
      ["⬇","Descargar (.cho)","Guarda la canción en formato ChordPro.",null],
      ["⋯","Más acciones",null,{ pc:"En el computador estos botones están a la vista en la barra superior.", m:"En celular y tablet se agrupan en el menú ⋯ de la barra superior: escenario, proyectar, metrónomo, espacio, mover, descargar, editar y eliminar." }],
      ["▶","Auto-scroll","Desplaza la letra sola; ajusta la velocidad con el control.",{ pc:"Barra espaciadora: activar o pausar.", m:"" }],
      ["♪","Diagramas de acordes","Toca un acorde para ver su posición en guitarra, ukulele y piano.",null],
      ["👆","Modo lectura","Toca la letra para ocultar los controles; ▾ los trae de vuelta. Las columnas se ajustan solas para que la canción quepa.",{ pc:"", m:"Con la canción abierta, la pantalla no se apaga." }]
    ]},
    { id:"editar", n:"Editar", items:[
      ["✎","Formato","Pon cada acorde entre corchetes justo antes de la sílaba: [Am]Vamos a [F]cantar.",null],
      ["🪄","Convertir acordes","Si pegas una canción con los acordes encima de la letra, Sonarium ofrece convertirla; también hay un botón para hacerlo cuando quieras.",null],
      ["🎶","Coro","Selecciona las líneas del coro y pulsa el botón de coro para marcarlas. Con {c: Estrofa} agregas etiquetas.",null],
      ["🕘","Versiones anteriores","Al editar una canción existente puedes volver a una versión previa. (No aparece al crear una nueva.)",null]
    ]},
    { id:"nube", n:"Cuenta y nube", items:[
      ["☁","Sincronización","Tu Cuaderno se guarda cifrado en la nube y se sincroniza solo, para verlo en todos tus dispositivos.",null],
      ["📓","Cuadernos","Con tu perfil puedes tener hasta 10 cuadernos, cada uno con sus propias canciones, carpetas y espacios. Aparece en Tu cuenta, arriba de «Sincronizar ahora», tras unas cuantas visitas o cuando tu repertorio crece (más de 50 canciones). Toca el «+» para crear uno, el lápiz para cambiar su nombre, ícono o color, y un cuaderno para abrirlo.",{ pc:"Con 2 o más cuadernos puedes mover o copiar canciones de uno a otro desde 📁 o con «Pasar canciones entre cuadernos».", m:"Con 2 o más cuadernos puedes mover o copiar canciones de uno a otro desde 📁 o con «Pasar canciones entre cuadernos»." }],
      ["♻️","Papelera de cuadernos","Un cuaderno eliminado se guarda " + TRASH_DAYS + " días y lo restauras desde la papelera de la pantalla de cuadernos. Para eliminar piden tu contraseña, el nombre del cuaderno y la frase «Eliminar cuaderno»; si tenía canciones, además se descarga una copia.",null],
      ["🙂","Avatar","Elige un ícono: también es el favicon de la pestaña y el ícono de la app instalada.",null],
      ["📲","Instalar la app","Instala Sonarium como app desde el menú del navegador o desde Tu cuenta. Funciona sin internet con lo que ya guardaste.",null],
      ["❔","Recorridos","En Tu cuenta puedes repetir el recorrido guiado del Cuaderno y el de la canción.",null]
    ]},
    { id:"atajos", n:"Atajos y gestos", items:[
      ["⌨","/  o  Ctrl+K","Ir a la búsqueda.",{ pc:"Solo en el computador, en el Cuaderno.", m:"" }],
      ["⌨","Espacio","Activar o pausar el auto-scroll dentro de una canción.",{ pc:"Solo en el computador.", m:"" }],
      ["⌨","←  →","Canción anterior o siguiente cuando abriste la canción desde un espacio.",{ pc:"Solo en el computador.", m:"" }],
      ["⌨","?","Abrir esta guía.",{ pc:"Solo en el computador.", m:"" }],
      ["⌨","Esc","Cerrar ventanas y menús.",{ pc:"Solo en el computador.", m:"" }],
      ["👆","Gesto Atrás","Cierra la ventana abierta o vuelve un nivel (canción → carpeta → Cuaderno) sin salir de la app.",{ pc:"", m:"En celular y tablet." }]
    ]}
  ];
  const guide = { dev: null, sec: "inicio" };
  function guideRender(){
    const body = document.getElementById("guideBody"); if(!body) return;
    const dev = guide.dev || (touchUI() ? "m" : "pc");
    const sec = GUIDE.find(x => x.id === guide.sec) || GUIDE[0];
    const rows = sec.items.filter(it => !(sec.id === "atajos" && it[3] && ((dev === "pc" && !it[3].pc) || (dev === "m" && !it[3].m)))).map(it => {
      const note = it[3] ? it[3][dev] : "";
      return '<div class="gd-item"><div class="gd-ic" aria-hidden="true">' + escapeHtml(it[0]) + '</div><div class="gd-tx"><b>' + escapeHtml(it[1]) + '</b>' +
        (it[2] ? '<span>' + escapeHtml(it[2]) + '</span>' : "") + (note ? '<em>' + (dev === "pc" ? "💻 " : "📱 ") + escapeHtml(note) + '</em>' : "") + '</div></div>';
    }).join("");
    body.innerHTML = '<div class="gd-chips" role="tablist">' + GUIDE.map(x => '<button type="button" role="tab" class="gd-chip' + (x.id === sec.id ? " on" : "") + '" data-gsec="' + x.id + '" aria-selected="' + (x.id === sec.id) + '">' + x.n + '</button>').join("") + '</div>' +
      '<div class="gd-dev" role="group" aria-label="Ver la guía para"><button type="button" class="gd-chip' + (dev === "pc" ? " on" : "") + '" data-gdev="pc">💻 Computador</button><button type="button" class="gd-chip' + (dev === "m" ? " on" : "") + '" data-gdev="m">📱 Celular y tablet</button></div>' +
      '<div class="gd-list">' + rows + '</div>' +
      '<div class="gd-foot"><button type="button" class="glass-btn" data-gtour="casa">▶ Recorrido del Cuaderno</button><button type="button" class="glass-btn" data-gtour="cancion">▶ Recorrido de la canción</button></div>';
  }
  function openGuide(sec){
    if(sec) guide.sec = sec;
    guideRender();
    document.getElementById("guideVeil").classList.add("open");
  }
  function closeGuide(){ document.getElementById("guideVeil").classList.remove("open"); }
  (function buildGuide(){
    const v = document.createElement("div");
    v.className = "modal-veil"; v.id = "guideVeil";
    v.innerHTML = '<div class="modal glass guide-modal" role="dialog" aria-modal="true" aria-labelledby="guideTitle"><div class="modal-head"><h3 id="guideTitle">Guía de uso</h3><button class="glass-btn icon-only" id="guideClose" type="button" aria-label="Cerrar">✕</button></div><div class="modal-body" id="guideBody"></div></div>';
    document.body.appendChild(v);
    v.addEventListener("click", (e) => {
      if(e.target === v){ closeGuide(); return; }
      const c = e.target.closest("[data-gsec],[data-gdev],[data-gtour]"); if(!c) return;
      if(c.dataset.gsec){ guide.sec = c.dataset.gsec; guideRender(); }
      else if(c.dataset.gdev){ guide.dev = c.dataset.gdev; guideRender(); }
      else { const k = c.dataset.gtour; closeGuide(); setTimeout(() => startTour(k), 350); }
    });
    document.getElementById("guideClose").addEventListener("click", closeGuide);
    const mg = document.getElementById("mobileGuide");
    if(mg) mg.addEventListener("click", () => setTimeout(() => openGuide(), 220));
    document.addEventListener("keydown", (e) => {
      if(e.key === "Escape" && v.classList.contains("open")) closeGuide();
      else if(e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || "")) && !e.target.isContentEditable && !document.querySelector(".modal-veil.open") && !tour.on){ e.preventDefault(); openGuide(); }
    });
  })();

  /* ================= CUADERNOS (varios cuadernos por cuenta) ================= */
  const NB_CLEF = "M434 2Q464 -103 464 -170Q464 -223 427.0 -257.0Q390 -291 337 -291Q287 -291 250.0 -261.5Q213 -232 213 -190Q213 -160 233.5 -133.5Q254 -107 283.5 -107.0Q313 -107 331.5 -128.5Q350 -150 350 -178Q350 -240 280 -240Q298 -268 338 -268Q353 -268 368.5 -263.5Q384 -259 401.0 -248.0Q418 -237 428.5 -213.5Q439 -190 439 -157Q439 -136 411 -6Q389 -12 356 -12Q259 -12 189.5 60.0Q120 132 120 232Q120 267 131.5 303.0Q143 339 157.5 366.5Q172 394 200.5 428.5Q229 463 248.5 483.5Q268 504 303 539Q280 621 280 689Q280 779 313.0 839.5Q346 900 379 900Q389 900 401.5 887.0Q414 874 426.0 851.0Q438 828 446.5 790.5Q455 753 455 710Q455 551 342 447L368 329Q384 332 397 332Q458 332 500.0 282.5Q542 233 542 162Q542 44 434 2ZM426 746Q426 801 394 801Q358 801 333.0 748.0Q308 695 308 630Q308 588 321 557Q359 580 392.5 639.5Q426 699 426 746ZM498 128Q498 183 466.0 216.0Q434 249 383 249L428 23Q498 52 498 128ZM407 17 361 247Q334 241 311.5 214.0Q289 187 289 158Q289 143 295.0 128.5Q301 114 309.5 104.0Q318 94 327.0 86.0Q336 78 342.0 74.5Q348 71 348 71L340 66Q307 75 277.5 106.0Q248 137 248 184Q248 231 277.5 270.5Q307 310 343 323L325 430Q168 299 168 177Q168 104 223.0 55.0Q278 6 348 6Q365 6 407 17Z";
  const NB_PAIRS = [[0,4],[1,6],[2,7],[3,1],[4,1],[5,0],[6,3],[7,3]];   // pares de colores de la paleta de canciones
  const NB_ICONS = [
    { id:"house", p:["M3 11 12 3l9 8","M5 10v10h14V10","M10 20v-6h4v6"] },
    { id:"book", p:["M4 19.5V5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z","M4 19.5A2 2 0 0 0 6 21h13v-3"] },
    { id:"note", p:["M9 18V5l11-2v13","M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z","M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"] },
    { id:"cross", p:["M12 3v18","M6.5 9h11"] },
    { id:"heart", p:["M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"] },
    { id:"star", p:["M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"] },
    { id:"sun", p:["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z","M12 2v2","M12 20v2","M2 12h2","M20 12h2","M4.9 4.9l1.4 1.4","M17.7 17.7l1.4 1.4","M4.9 19.1l1.4-1.4","M17.7 6.3l1.4-1.4"] },
    { id:"moon", p:["M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"] },
    { id:"leaf", p:["M5 19c0-9 5-14 15-14 0 10-5 15-14 15","M5 19c3-4 6-6 9-8"] },
    { id:"mic", p:["M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z","M6 11a6 6 0 0 0 12 0","M12 17v4"] },
    { id:"phones", p:["M4 15v-3a8 8 0 0 1 16 0v3","M4 15h3v5H5a1 1 0 0 1-1-1z","M20 15h-3v5h2a1 1 0 0 0 1-1z"] },
    { id:"mark", p:["M6 3h12v18l-6-4-6 4z"] },
    { id:"folder", p:["M3 6a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"] },
    { id:"flame", p:["M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"] },
    { id:"bell", p:["M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z","M10 21h4"] },
    { id:"users", p:["M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z","M3 20a6 6 0 0 1 12 0","M16 5.4a3 3 0 0 1 0 5.2","M17 14a5 5 0 0 1 4 6"] }
  ];
  const NB_PEN = '<svg viewBox="0 0 24 24" class="nb-svg" aria-hidden="true"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z"/><path d="M14.5 7.5l3 3"/></svg>';
  const NB_PLUS = '<svg viewBox="0 0 24 24" class="nb-svg" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const NB_BIN = '<svg viewBox="0 0 24 24" class="nb-svg" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/></svg>';
  const nbIcon = id => '<svg viewBox="0 0 24 24" class="nb-svg" aria-hidden="true">' + (NB_ICONS.find(x => x.id === id) || NB_ICONS[0]).p.map(d => '<path d="' + d + '"/>').join("") + '</svg>';
  const nbGrad = c => { const pr = NB_PAIRS[(c || 0) % NB_PAIRS.length]; return "linear-gradient(135deg," + PALETTE[pr[0]].hex + "," + PALETTE[pr[1]].hex + ")"; };
  const nbSaveIdx = () => { try{ localStorage.setItem(NB_KEY, JSON.stringify(nbx)); }catch(e){} };
  const nbById = id => document.getElementById(id);
  const nbAlive = () => nbx.items.filter(x => !x.deletedAt && !x.purged);
  const nbList = () => [Object.assign({ id:NB_MAIN, isMain:true }, nbx.main)].concat(nbAlive().sort((a, b) => (a.ord || 0) - (b.ord || 0)));
  const nbTrashed = () => nbx.items.filter(x => x.deletedAt && !x.purged);
  const nbGet = id => id === NB_MAIN ? Object.assign({ id:NB_MAIN, isMain:true }, nbx.main) : nbx.items.find(x => x.id === id);
  const nbCanUse = () => !!(cloud.user && nbx.unlocked);
  const nbNorm = t => normTitle(t);

  function nbMainSongCount(){
    const arr = nbActive === NB_MAIN ? songs : ((nbReadStored(NB_MAIN) || {}).songs || []);
    return arr.filter(s => !s.trashedAt).length;
  }
  // Desbloqueo: solo con cuenta; 5 visitas o más de 50 canciones; o ya hay cuadernos en la cuenta
  function nbCheckUnlock(){
    if(!cloud.user) return;
    const p = prefsNow();
    if(!nbx.unlocked && ((p && p.nbUnlocked) || visits >= 5 || nbMainSongCount() > 50 || nbAlive().length)){
      nbx.unlocked = true; nbSaveIdx();
    }
    if(nbx.unlocked && !(p && p.nbUnlocked) && p) setPref({ nbUnlocked:true });
    nbUpdateUI();
  }
  function nbUpdateUI(){
    const chip = nbById("nbChip");
    const list = nbList();
    const show = nbCanUse() && list.length >= 2;
    if(chip){
      chip.hidden = !show;
      if(show){
        const cur = nbGet(nbActive) || nbGet(NB_MAIN);
        const html = '<span class="nb-chip-ic" style="background:' + nbGrad(cur.c) + '">' + nbIcon(cur.icon) + '</span><span class="nb-chip-tx">' + escapeHtml(cur.name) + '</span>';
        if(chip.dataset.h !== html){ chip.innerHTML = html; chip.dataset.h = html; }
        chip.title = "Cuaderno abierto: " + cur.name + " · toca para cambiar";
      }
    }
    const trBtn = nbById("nbTransferBtn");
    if(trBtn) trBtn.hidden = !show;
    const mvBtn = document.getElementById("moveBtn");
    if(mvBtn){
      const lbl = show ? "Mover a carpeta o cuaderno" : "Mover a otra carpeta";
      mvBtn.setAttribute("data-label", lbl);
      mvBtn.title = lbl;
    }
    const tb = nbById("nbTrashBtn");
    if(tb){
      const nT = nbTrashed().length;
      tb.hidden = !(list.length >= 2 || nT > 0);
      const bd = nbById("nbTrashBadge"); if(bd){ bd.hidden = !nT; bd.textContent = nT; }
    }
  }

  /* ---- cambiar de cuaderno ---- */
  function nbSwitch(id){
    if(id === nbActive) return;
    writeLocal();
    clearTimeout(BK.timer);
    if(nbActive === NB_MAIN) mainMeta = meta;
    nbActive = id; nbx.active = id; nbSaveIdx();
    loadState();
    if(id === NB_MAIN) mainMeta = null;
    loc = { type:"folder", id:null };
    filt.fav = false; filt.tag = null; filt.key = null;
    el.searchInput.value = "";
    BK.lastData = ""; BK.last = 0;
    document.documentElement.style.removeProperty("--accent");
    document.documentElement.style.removeProperty("--accent-soft");
    applyChordsPref();
    if(activeId !== null) goHome(); else renderHome(true);
    updateTrashBadge();
    nbUpdateUI();
    const chip = nbById("nbChip");
    if(chip && !chip.hidden){
      chip.removeAttribute("data-morph");
      requestAnimationFrame(() => {
        chip.setAttribute("data-morph", "1");
        clearTimeout(chip.__mt);
        chip.__mt = setTimeout(() => chip.removeAttribute("data-morph"), 620);
      });
    }
    if(cloud.user) cloudPushSoon(500);
  }

  /* ---- limpieza de la papelera de cuadernos y estado tras sincronizar ---- */
  async function nbEmptyCloud(id){
    const { doc, getDoc } = cloud.fs;
    const ref = doc(cloud.db, FB_COLLECTION, cloud.user, "libros", id), snap = await getDoc(ref);
    if(!snap.exists()) return;
    const pk = await packState({ v:3, songs:[], folders:[], spaces:[], tombs:[], meta:{} });
    await cloudWrite(ref, "l:" + cloud.user + ":" + id, snap.data(), { datos:pk.datos, comp:pk.comp, version:3, actualizado:Date.now() }, false);
  }
  async function nbPurgeExpired(){
    const now = Date.now(); let changed = false;
    for(const it of nbx.items){
      if(it.deletedAt && !it.purged && now - it.deletedAt >= TRASH_DAYS*DAY_MS){
        try{ await nbEmptyCloud(it.id); }catch(e){ if(!(e && e.code === "permission-denied")) continue; }
        it.purged = true; it.updatedAt = now; changed = true;
        try{ kvDel(nbStateKey(it.id)); }catch(e){}
      }
    }
    if(changed){ nbSaveIdx(); cloud.dirty.add("idx"); cloud.again = true; }
  }
  async function nbAfterSync(){
    await nbPurgeExpired();
    if(nbActive !== NB_MAIN && !nbAlive().some(x => x.id === nbActive)){   // el cuaderno abierto se borró en otro equipo: vuelve al principal
      const gone = nbGet(nbActive);
      nbSwitch(NB_MAIN);
      toast("«" + ((gone && gone.name) || "El cuaderno") + "» se eliminó desde otro dispositivo · está en la papelera de cuadernos");
    }
    nbCheckUnlock();
    if(nbById("nbVeil").classList.contains("open")) nbRender();
    if(nbById("nbMoveVeil") && nbById("nbMoveVeil").classList.contains("open")) nbSyncTransferBooks();
  }

  /* ---- pantalla de cuadernos ---- */
  function nbBuild(){
    const mk = (id, cls, html) => { const v = document.createElement("div"); v.className = "modal-veil " + cls; v.id = id; v.innerHTML = html; document.body.appendChild(v); return v; };
    mk("nbVeil", "nb-veil", '<div class="nb-screen" role="dialog" aria-modal="true" aria-labelledby="nbTitle">' +
      '<div class="nb-aurora" aria-hidden="true"><i></i><i></i></div>' +
      '<button class="glass-btn icon-only nb-close" id="nbClose" type="button" aria-label="Cerrar">✕</button>' +
      '<button class="glass-btn icon-only nb-trash" id="nbTrashBtn" type="button" aria-label="Papelera de cuadernos" title="Papelera de cuadernos" hidden>' + NB_BIN + '<span class="badge" id="nbTrashBadge" hidden>0</span></button>' +
      '<div class="nb-hero"><div class="nb-logo" aria-hidden="true"><div class="nb-hue"></div><svg class="nb-clef" viewBox="90 -930 482 1251"><path transform="scale(1 -1)" fill="#fff" d="' + NB_CLEF + '"/></svg></div>' +
      '<div class="nb-brand">SONARIUM</div><h2 id="nbTitle">Tus cuadernos</h2><p>Cada cuaderno guarda sus propias canciones, carpetas y espacios.</p>' +
      '<button class="glass-btn nb-hero-btn" id="nbTransferBtn" type="button" hidden>⇄ Pasar canciones entre cuadernos</button></div>' +
      '<div class="nb-grid" id="nbGrid"></div></div>');
    mk("nbEditVeil", "", '<div class="modal glass narrow" role="dialog" aria-modal="true" aria-labelledby="nbEditTitle"><div class="modal-head"><h3 id="nbEditTitle">Nuevo cuaderno</h3><button class="glass-btn icon-only" id="nbEditClose" type="button" aria-label="Cerrar">✕</button></div>' +
      '<div class="modal-body"><div class="field"><label>Ícono</label><div class="nb-icons" id="nbIcons"></div></div>' +
      '<div class="field"><label for="nbName">Nombre</label><input type="text" id="nbName" maxlength="24" autocomplete="off" placeholder="Ej: Coro, Misa del domingo…"></div>' +
      '<div class="field"><label>Color</label><div class="nb-cols" id="nbCols"></div></div><div class="acc-err" id="nbEditErr"></div></div>' +
      '<div class="modal-foot"><button class="glass-btn danger" id="nbEditDel" type="button" style="margin-right:auto" hidden>Eliminar cuaderno…</button><button class="glass-btn" id="nbEditShare" type="button" hidden>🔗 Compartir</button><button class="glass-btn" id="nbEditCancel" type="button">Cancelar</button><button class="glass-btn primary" id="nbEditOk" type="button">Crear</button></div></div>');
    mk("nbDelVeil", "", '<div class="modal glass narrow" role="dialog" aria-modal="true" aria-labelledby="nbDelTitle"><div class="modal-head"><h3 id="nbDelTitle">Eliminar cuaderno</h3><button class="glass-btn icon-only" id="nbDelClose" type="button" aria-label="Cerrar">✕</button></div>' +
      '<div class="modal-body"><p class="confirm-text" id="nbDelText"></p>' +
      '<div class="field"><label for="nbDelPass">Tu contraseña</label><input type="password" id="nbDelPass" autocomplete="current-password"></div>' +
      '<div class="field"><label for="nbDelName">Escribe el nombre del cuaderno</label><input type="text" id="nbDelName" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></div>' +
      '<div class="field"><label for="nbDelPhrase">Escribe «Eliminar cuaderno»</label><input type="text" id="nbDelPhrase" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></div>' +
      '<div class="acc-err" id="nbDelErr"></div></div>' +
      '<div class="modal-foot"><button class="glass-btn" id="nbDelCancel" type="button">Cancelar</button><button class="glass-btn danger" id="nbDelOk" type="button">Eliminar</button></div></div>');
    mk("nbTrashVeil", "", '<div class="modal glass" role="dialog" aria-modal="true" aria-labelledby="nbTrashTitle"><div class="modal-head"><h3 id="nbTrashTitle">Papelera de cuadernos</h3><button class="glass-btn icon-only" id="nbTrashClose" type="button" aria-label="Cerrar">✕</button></div>' +
      '<div class="modal-body" id="nbTrashBody"></div><div class="modal-foot"><button class="glass-btn" id="nbTrashDone" type="button">Cerrar</button></div></div>');
    mk("nbMoveVeil", "", '<div class="modal glass nb-mv-modal" role="dialog" aria-modal="true" aria-labelledby="nbMoveTitle"><div class="modal-head"><h3 id="nbMoveTitle">⇄ Pasar canciones</h3><button class="glass-btn icon-only" id="nbMoveClose" type="button" aria-label="Cerrar">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="nb-mv-books">' +
      '<div class="field"><label for="nbMvFrom">De</label><select id="nbMvFrom"></select></div>' +
      '<button class="glass-btn icon-only nb-mv-swap" id="nbMvSwap" type="button" title="Invertir origen y destino" aria-label="Invertir origen y destino">⇄</button>' +
      '<div class="field"><label for="nbMvTo">A</label><select id="nbMvTo"></select></div></div>' +
      '<div class="nb-mv-mode"><div class="tabs" id="nbMvTabs" role="tablist" aria-label="Acción">' +
      '<button type="button" role="tab" class="tab on" data-nbm="move" aria-selected="true">Mover</button>' +
      '<button type="button" role="tab" class="tab" data-nbm="copy" aria-selected="false">Copiar</button></div>' +
      '<span class="nb-mv-hint" id="nbMvHint">Se quitan del cuaderno de origen y pasan al de destino.</span></div>' +
      '<div class="nb-mv-bar"><input type="search" id="nbMvSearch" placeholder="Buscar por título, artista o carpeta…" autocomplete="off">' +
      '<button class="glass-btn nb-mv-all" id="nbMvAll" type="button">Marcar todas</button></div>' +
      '<div class="list-scroll nb-mv-list" id="nbMvList"></div></div>' +
      '<div class="modal-foot"><span class="nb-mv-cnt" id="nbMvCount">0 elegidas</span><button class="glass-btn" id="nbMvCancel" type="button">Cancelar</button><button class="glass-btn primary" id="nbMvOk" type="button" disabled>Mover</button></div></div>');
    mk("nbNoticeVeil", "", '<div class="modal glass narrow" role="dialog" aria-modal="true" aria-labelledby="nbNoticeTitle"><div class="modal-head"><h3 id="nbNoticeTitle">Novedad: Cuadernos</h3><button class="glass-btn icon-only" id="nbNoticeClose" type="button" aria-label="Cerrar">✕</button></div>' +
      '<div class="modal-body"><div class="nb-demo" aria-hidden="true"><span style="background:' + nbGrad(7) + '">' + nbIcon("house") + '</span><span style="background:' + nbGrad(1) + '">' + nbIcon("note") + '</span><span style="background:' + nbGrad(5) + '">' + nbIcon("book") + '</span></div>' +
      '<p class="confirm-text">Ya puedes tener <strong>varios cuadernos</strong> en tu cuenta, cada uno con sus propias canciones, carpetas y espacios: uno para el coro, otro para la misa, otro para ti.</p>' +
      '<p class="confirm-text">Los encuentras en tu perfil, justo arriba de «Sincronizar ahora».</p></div>' +
      '<div class="modal-foot"><button class="glass-btn" id="nbNoticeLater" type="button">Ahora no</button><button class="glass-btn primary" id="nbNoticeGo" type="button">Ver mis cuadernos</button></div></div>');
  }
  nbBuild();

  function nbRender(){
    const list = nbList(), g = nbById("nbGrid");
    let html = list.map((n, i) => {
      const nm = escapeHtml(n.name), anm = attr(n.name), nid = attr(n.id);
      return '<div class="nb-item' + (n.id === nbActive ? " cur" : "") + '" style="--i:' + i + '" data-nbid="' + nid + '">' +
        '<button class="nb-bubble" type="button" data-nbopen="' + nid + '" style="background:' + nbGrad(n.c) + '" aria-label="Abrir ' + anm + '"' + (n.id === nbActive ? ' aria-current="true"' : "") + '>' + nbIcon(n.icon) + '</button>' +
        '<button class="nb-pen" type="button" data-nbedit="' + nid + '" aria-label="Editar ' + anm + '" title="Editar">' + NB_PEN + '</button>' +
        '<span class="nb-name">' + nm + '</span>' + (n.id === nbActive ? '<span class="nb-open-dot">Abierto</span>' : "") + '</div>';
    }).join("");
    if(list.length < NB_MAX) html += '<div class="nb-item nb-add" style="--i:' + list.length + '"><button class="nb-bubble nb-plus" type="button" data-nbadd="1" aria-label="Nuevo cuaderno" title="Nuevo cuaderno">' + NB_PLUS + '</button><span class="nb-name">Nuevo</span></div>';
    g.innerHTML = html;
    nbUpdateUI();
  }
  let nbCloseT = 0;
  function nbOpenScreen(){
    if(!cloud.user){ toast("Los cuadernos son para quien tiene perfil · inicia sesión"); return; }
    if(!cloud.wkey){ toast("Cierra sesión y vuelve a entrar para activar los cuadernos"); return; }
    clearTimeout(nbCloseT);
    nbRender();
    const v = nbById("nbVeil");
    v.classList.remove("go"); v.classList.add("intro", "open");
    setTimeout(() => v.classList.remove("intro"), 1100);
    setTimeout(() => { const b = document.querySelector("#nbGrid .nb-item.cur .nb-bubble"); if(b) b.focus({ preventScroll:true }); }, 60);
  }
  function nbCloseScreen(){
    const v = nbById("nbVeil");
    v.classList.remove("open");
    clearTimeout(nbCloseT);
    nbCloseT = setTimeout(() => {
      v.classList.remove("go");
      v.querySelectorAll(".nb-item.pick").forEach(el => el.classList.remove("pick"));
    }, 440);
  }
  function nbOpenNotebook(id){
    const veil = nbById("nbVeil"), it = nbGet(id);
    if(!it || veil.classList.contains("go")) return;
    const reduced = document.documentElement.getAttribute("data-motion") === "reduced";
    if(id === nbActive){ nbCloseScreen(); return; }
    veil.classList.add("go");
    const item = veil.querySelector('.nb-item[data-nbid="' + id + '"]'); if(item) item.classList.add("pick");
    setTimeout(() => {
      nbSwitch(id);
      nbCloseScreen();
      toast("Cuaderno «" + it.name + "»");
    }, reduced ? 0 : 280);
  }

  /* ---- crear / editar ---- */
  const nbEd = { id:null, icon:"note", c:0 };
  function nbOpenEdit(id){
    nbEd.id = id || null;
    const it = id ? nbGet(id) : null;
    nbEd.icon = it ? it.icon : NB_ICONS[(nbAlive().length + 2) % NB_ICONS.length].id;
    nbEd.c = it ? (it.c || 0) : (nbAlive().length + 1) % 8;
    nbById("nbEditTitle").textContent = it ? "Editar cuaderno" : "Nuevo cuaderno";
    nbById("nbName").value = it ? it.name : "";
    nbById("nbEditOk").textContent = it ? "Guardar" : "Crear";
    nbById("nbEditErr").textContent = "";
    nbById("nbEditDel").hidden = !(it && !it.isMain && nbList().length >= 2);
    nbById("nbEditShare").hidden = !it;
    nbPaintEdit();
    nbById("nbEditVeil").classList.add("open");
    setTimeout(() => nbById("nbName").focus(), 60);
  }
  function nbPaintEdit(){
    nbById("nbIcons").innerHTML = NB_ICONS.map(x => '<button type="button" class="nb-ico' + (x.id === nbEd.icon ? " on" : "") + '" data-nbico="' + x.id + '" aria-pressed="' + (x.id === nbEd.icon) + '" aria-label="Ícono ' + x.id + '" style="' + (x.id === nbEd.icon ? "background:" + nbGrad(nbEd.c) : "") + '">' + nbIcon(x.id) + '</button>').join("");
    nbById("nbCols").innerHTML = NB_PAIRS.map((_, c) => '<button type="button" class="nb-col' + (c === nbEd.c ? " on" : "") + '" data-nbcol="' + c + '" aria-pressed="' + (c === nbEd.c) + '" aria-label="Color ' + (c + 1) + '" style="background:' + nbGrad(c) + '"></button>').join("");
  }
  function nbSaveEdit(){
    const name = nbById("nbName").value.trim().replace(/\s+/g, " "), err = nbById("nbEditErr");
    if(!name){ err.textContent = "Ponle un nombre al cuaderno."; nbById("nbName").focus(); return; }
    if(nbList().some(n => n.id !== nbEd.id && nbNorm(n.name) === nbNorm(name))){ err.textContent = "Ya tienes un cuaderno con ese nombre."; nbById("nbName").focus(); return; }
    const now = Date.now();
    if(nbEd.id === NB_MAIN){
      nbx.main = Object.assign({}, nbx.main, { name, icon:nbEd.icon, c:nbEd.c, updatedAt:now });
    } else if(nbEd.id){
      const it = nbx.items.find(x => x.id === nbEd.id);
      Object.assign(it, { name, icon:nbEd.icon, c:nbEd.c, updatedAt:now });
    } else {
      if(nbList().length >= NB_MAX){ err.textContent = "Llegaste al máximo de " + NB_MAX + " cuadernos."; return; }
      const id = uid("n").toLowerCase().replace(/[^a-z0-9]/g, "");
      nbx.items.push({ id, name, icon:nbEd.icon, c:nbEd.c, ord:Math.max(0, ...nbx.items.map(x => x.ord || 0)) + 1, createdAt:now, updatedAt:now });
      nbEd.newId = id;
    }
    nbSaveIdx(); cloud.dirty.add("idx"); cloudPushSoon();
    nbById("nbEditVeil").classList.remove("open");
    nbRender();
    if(nbEd.newId){
      const it = document.querySelector('#nbGrid .nb-item[data-nbid="' + nbEd.newId + '"]');
      if(it){ it.classList.add("fresh"); setTimeout(() => it.classList.remove("fresh"), 900); }
      nbEd.newId = null;
    }
  }

  /* ---- eliminar (con contraseña + nombre + frase) y papelera ---- */
  async function nbCheckPassword(pass){
    try{
      if(!pass) return false;
      const bits = await kdf(pass, b64d(cloud.sal));
      return b64e(bits.slice(0, 32)) === cloud.verifier;
    }catch(e){ return false; }
  }
  const nbDel = { id:null };
  function nbOpenDelete(id){
    const it = nbGet(id); if(!it || it.isMain) return;
    nbDel.id = id;
    nbById("nbDelText").textContent = "Vas a eliminar «" + it.name + "». Quedará en la papelera de cuadernos " + TRASH_DAYS + " días y podrás restaurarlo; después se borra para siempre.";
    ["nbDelPass", "nbDelName", "nbDelPhrase"].forEach(k => nbById(k).value = "");
    nbById("nbDelErr").textContent = "";
    nbById("nbEditVeil").classList.remove("open");
    nbById("nbDelVeil").classList.add("open");
    setTimeout(() => nbById("nbDelPass").focus(), 60);
  }
  function nbDownloadBackup(it, st){
    try{
      const blob = new Blob([JSON.stringify(st, null, 2)], { type:"application/json" });
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = "sonarium-" + (slug(it.name) || "cuaderno") + ".json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return true;
    }catch(e){ return false; }
  }
  async function nbConfirmDelete(){
    const it = nbGet(nbDel.id), err = nbById("nbDelErr"), btn = nbById("nbDelOk");
    if(!it) return;
    if(nbNorm(nbById("nbDelName").value) !== nbNorm(it.name)){ err.textContent = "El nombre no coincide con el del cuaderno."; nbById("nbDelName").focus(); return; }
    const phrase = nbNorm(nbById("nbDelPhrase").value);
    if(phrase !== nbNorm("Eliminar cuaderno") && phrase !== nbNorm("Delete notebook")){ err.textContent = "Escribe la frase «Eliminar cuaderno»."; nbById("nbDelPhrase").focus(); return; }
    btn.disabled = true; err.textContent = "Verificando…";
    const ok = await nbCheckPassword(nbById("nbDelPass").value);
    btn.disabled = false;
    if(!nbById("nbDelVeil").classList.contains("open")) return;
    if(!ok){ err.textContent = "La contraseña no es correcta."; nbById("nbDelPass").focus(); return; }
    err.textContent = "";
    const st = it.id === nbActive ? currentState() : nbReadStored(it.id);
    const nSongs = st ? st.songs.filter(s => !s.trashedAt).length : 0;
    if(it.id === nbActive) nbSwitch(NB_MAIN);
    const now = Date.now();
    it.deletedAt = now; it.updatedAt = now;
    nbSaveIdx(); cloud.dirty.add("idx"); cloudPushSoon();
    nbById("nbDelVeil").classList.remove("open");
    nbRender();
    if(nSongs >= 2){
      const got = nbDownloadBackup(it, st);
      askDialog({ title:"Cuaderno en la papelera", ok:"Entendido",
        text:"Vimos que eliminaste un cuaderno con canciones adentro. Recuerda que puedes restaurarlo durante los próximos " + TRASH_DAYS + " días" +
          (got ? "; de igual forma descargamos una copia de sus canciones por si las necesitas." : ". Si quieres una copia de sus canciones, restáuralo y expórtalo desde ahí.") });
    } else toast("«" + it.name + "» está en la papelera · " + TRASH_DAYS + " días para restaurarlo");
  }
  function nbRenderTrash(){
    const body = nbById("nbTrashBody"), list = nbTrashed().sort((a, b) => b.deletedAt - a.deletedAt);
    if(!list.length){ body.innerHTML = '<p class="confirm-text">No hay cuadernos en la papelera.</p>'; return; }
    body.innerHTML = '<p class="confirm-text">Los cuadernos eliminados se guardan ' + TRASH_DAYS + ' días antes de borrarse para siempre.</p>' + list.map(it => {
      const left = Math.max(1, Math.ceil((TRASH_DAYS*DAY_MS - (Date.now() - it.deletedAt)) / DAY_MS));
      return '<div class="nb-trow"><span class="nb-chip-ic" style="background:' + nbGrad(it.c) + '">' + nbIcon(it.icon) + '</span><div class="nb-trow-t"><b>' + escapeHtml(it.name) + '</b><small>Se borra en ' + left + (left === 1 ? " día" : " días") + '</small></div><button class="glass-btn" type="button" data-nbrestore="' + it.id + '">Restaurar</button></div>';
    }).join("");
  }
  function nbRestore(id){
    const it = nbx.items.find(x => x.id === id); if(!it) return;
    let name = it.name, k = 2;
    while(nbList().some(n => nbNorm(n.name) === nbNorm(name))) name = it.name.slice(0, 20) + " (" + (k++) + ")";
    if(nbList().length >= NB_MAX){ toast("Ya tienes " + NB_MAX + " cuadernos · elimina uno para restaurar este"); return; }
    it.name = name; it.deletedAt = null; it.updatedAt = Date.now();
    nbSaveIdx(); cloud.dirty.add("idx"); cloud.dirty.add(id); cloudPushSoon();
    nbRenderTrash(); nbRender();
    toast("Cuaderno «" + name + "» restaurado");
  }

  /* ---- pasar canciones entre cuadernos (mover o copiar, una o varias) ---- */
  function nbReadBook(id){
    if(id === nbActive) return currentState();
    const st = nbReadStored(id);
    if(st) return st;
    return { v:3, songs:[], folders:[], spaces:[], tombs:[], meta: id === NB_MAIN ? {} : { seedFolders:true } };
  }
  function nbBookFolderPath(fid, flist){
    if(!fid || !Array.isArray(flist) || !flist.length) return "";
    const out = []; let cur = flist.find(f => f.id === fid), guard = 0;
    while(cur && guard++ < 30){
      out.unshift(cur.name);
      cur = cur.parentId ? flist.find(f => f.id === cur.parentId) : null;
    }
    return out.join(" › ");
  }
  function nbMatchDestFolder(song, srcFolders, destFolders){
    if(!song || !song.folderId || !Array.isArray(srcFolders) || !Array.isArray(destFolders)) return null;
    const sf = srcFolders.find(f => f.id === song.folderId);
    if(!sf) return null;
    const targetName = normTitle(sf.name);
    const cands = destFolders.filter(df => normTitle(df.name) === targetName);
    if(!cands.length) return null;
    if(sf.parentId){
      const sp = srcFolders.find(f => f.id === sf.parentId);
      if(sp){
        const pName = normTitle(sp.name);
        const exact = cands.find(df => {
          const dp = df.parentId ? destFolders.find(f => f.id === df.parentId) : null;
          return dp && normTitle(dp.name) === pName;
        });
        if(exact) return exact.id;
      }
    }
    const rootCand = cands.find(df => !df.parentId || !destFolders.some(f => f.id === df.parentId));
    return (rootCand || cands[0]).id;
  }
  function nbTransferSongs(srcId, destId, songIds, mode){
    if(!srcId || !destId || srcId === destId || !Array.isArray(songIds) || !songIds.length) return 0;
    const isMove = mode !== "copy";
    const now = Date.now(), idSet = new Set(songIds);
    const srcSt = nbReadBook(srcId), destSt = nbReadBook(destId);
    const moving = (srcSt.songs || []).filter(s => !s.trashedAt && idSet.has(s.id));
    if(!moving.length) return 0;
    destSt.songs = destSt.songs || [];
    moving.slice().reverse().forEach(s => {
      const copy = Object.assign({}, s, {
        id: uid("s-"),
        folderId: nbMatchDestFolder(s, srcSt.folders, destSt.folders),
        updatedAt: now
      });
      delete copy.trashedAt;
      destSt.songs.unshift(copy);
    });
    if(isMove){
      const movedIds = new Set(moving.map(s => s.id));
      srcSt.songs = (srcSt.songs || []).filter(s => !movedIds.has(s.id));
      (srcSt.spaces || []).forEach(sp => {
        if(Array.isArray(sp.songIds) && sp.songIds.some(id => movedIds.has(id))){
          sp.songIds = sp.songIds.filter(id => !movedIds.has(id));
          sp.updatedAt = now;
        }
      });
      srcSt.tombs = srcSt.tombs || [];
      movedIds.forEach(id => {
        const t = srcSt.tombs.find(x => x.k === "s" && x.id === id);
        if(t) t.at = now; else srcSt.tombs.push({ k:"s", id, at:now });
      });
      const limit = now - 90*DAY_MS;
      srcSt.tombs = srcSt.tombs.filter(t => t.at > limit);
    }
    const saveBook = (id, st) => {
      if(id === nbActive){ applyState(st); bkSoon(); }
      else nbWriteStored(id, st);
      cloud.dirty.add(id);
    };
    saveBook(destId, destSt);
    if(isMove) saveBook(srcId, srcSt);
    if(nbActive === destId || (isMove && nbActive === srcId)){
      if(isMove && nbActive === srcId && activeId && idSet.has(activeId)) goHome();
      else if(activeId === null) renderHome(false);
      else updateSpaceNav();
      updateTrashBadge();
    }
    if(cloud.user) cloudPushSoon(500);
    return moving.length;
  }

  const nbMv = { from:"", to:"", mode:"move", sel:new Set(), visIds:[] };
  function nbSyncTransferBooks(){
    const list = nbList();
    if(list.length < 2){ nbById("nbMoveVeil").classList.remove("open"); return; }
    if(!list.some(n => n.id === nbMv.from)) nbMv.from = nbActive;
    if(!list.some(n => n.id === nbMv.to) || nbMv.to === nbMv.from){
      const other = list.find(n => n.id !== nbMv.from) || list[0];
      nbMv.to = other.id;
    }
    const opts = list.map(n => '<option value="' + attr(n.id) + '">' + escapeHtml(n.name) + '</option>').join("");
    const fEl = nbById("nbMvFrom"), tEl = nbById("nbMvTo");
    fEl.innerHTML = opts; tEl.innerHTML = opts;
    fEl.value = nbMv.from; tEl.value = nbMv.to;
    nbRenderTransfer();
  }
  function nbSetTransferMode(m){
    nbMv.mode = m === "copy" ? "copy" : "move";
    nbById("nbMvTabs").querySelectorAll("[data-nbm]").forEach(b => {
      const on = b.dataset.nbm === nbMv.mode;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", String(on));
    });
    nbById("nbMvHint").textContent = nbMv.mode === "copy"
      ? "Se conservan en ambos cuadernos como copias independientes."
      : "Se quitan del cuaderno de origen y pasan al de destino.";
    nbUpdateTransferFoot();
  }
  function nbUpdateTransferFoot(){
    const n = nbMv.sel.size;
    nbById("nbMvCount").textContent = n === 1 ? "1 elegida" : (n + " elegidas");
    const ok = nbById("nbMvOk");
    ok.disabled = n === 0 || nbMv.from === nbMv.to;
    const verb = nbMv.mode === "copy" ? "Copiar" : "Mover";
    ok.textContent = n > 0 ? (verb + " " + n + (n === 1 ? " canción" : " canciones")) : verb;
    const allBtn = nbById("nbMvAll"), vis = nbMv.visIds;
    if(allBtn){
      allBtn.disabled = !vis.length;
      const allSel = vis.length > 0 && vis.every(id => nbMv.sel.has(id));
      allBtn.textContent = allSel ? "Quitar selección" : "Marcar todas";
    }
  }
  function nbRenderTransfer(){
    const srcSt = nbReadBook(nbMv.from), destSt = nbReadBook(nbMv.to);
    const alive = (srcSt.songs || []).filter(s => !s.trashedAt);
    const aliveSet = new Set(alive.map(s => s.id));
    [...nbMv.sel].forEach(id => { if(!aliveSet.has(id)) nbMv.sel.delete(id); });
    const destTitles = new Set((destSt.songs || []).filter(s => !s.trashedAt).map(s => normTitle(s.title)));
    const q = nbById("nbMvSearch").value.trim().toLowerCase();
    const words = searchWords(q);
    const flist = srcSt.folders || [];
    const filtered = alive.filter(s => {
      if(!words.length) return true;
      const fp = nrm(nbBookFolderPath(s.folderId, flist));
      return words.every(w => songMatches(s, [w]) || fp.includes(w));
    }).sort((a, b) => a.title.localeCompare(b.title, "es"));
    nbMv.visIds = filtered.map(s => s.id);
    const box = nbById("nbMvList");
    if(!alive.length){
      const fn = (nbGet(nbMv.from) || { name:"este cuaderno" }).name;
      box.innerHTML = '<div class="trash-empty">«' + escapeHtml(fn) + '» todavía no tiene canciones.</div>';
    } else if(!filtered.length){
      box.innerHTML = '<div class="trash-empty">Ninguna canción coincide con la búsqueda.</div>';
    } else {
      box.innerHTML = filtered.map(s => {
        const sub = nbBookFolderPath(s.folderId, flist) || artistLabel(s.artist) || "";
        const dup = destTitles.has(normTitle(s.title));
        return '<label class="check-row nb-mv-row"><input type="checkbox" data-nbms="' + attr(s.id) + '"' + (nbMv.sel.has(s.id) ? " checked" : "") + '>' +
          '<span class="cr-t">' + escapeHtml(s.title) + (dup ? ' <span class="nb-dup-tag" title="Ya hay una canción con este nombre en el cuaderno de destino">ya está</span>' : "") + '</span>' +
          (sub ? '<span class="cr-s">' + escapeHtml(sub) + '</span>' : "") + '</label>';
      }).join("");
    }
    nbUpdateTransferFoot();
  }
  function nbOpenTransfer(opts){
    if(!nbCanUse() || nbList().length < 2){ toast("Necesitas al menos 2 cuadernos para pasar canciones"); return; }
    const list = nbList();
    nbMv.from = (opts && opts.from && list.some(n => n.id === opts.from)) ? opts.from : nbActive;
    const defTo = list.find(n => n.id !== nbMv.from) || list[0];
    nbMv.to = (opts && opts.to && opts.to !== nbMv.from && list.some(n => n.id === opts.to)) ? opts.to : defTo.id;
    nbMv.sel = new Set(opts && opts.songId ? [opts.songId] : []);
    nbById("nbMvSearch").value = "";
    nbSetTransferMode("move");
    nbSyncTransferBooks();
    nbById("nbMoveVeil").classList.add("open");
  }
  async function nbExecTransfer(){
    let ids = [...nbMv.sel];
    if(!ids.length || nbMv.from === nbMv.to) return;
    const srcNb = nbGet(nbMv.from), dstNb = nbGet(nbMv.to);
    if(!srcNb || !dstNb) return;
    const isCopy = nbMv.mode === "copy";
    const srcSongs = (nbReadBook(nbMv.from).songs || []).filter(s => !s.trashedAt && nbMv.sel.has(s.id));
    const dstTitles = new Set((nbReadBook(nbMv.to).songs || []).filter(s => !s.trashedAt).map(s => normTitle(s.title)));
    const dups = srcSongs.filter(s => dstTitles.has(normTitle(s.title))).map(s => s.id);
    if(dups.length){
      const canSkip = dups.length < ids.length;
      const msg = dups.length === 1
        ? "En «" + dstNb.name + "» ya existe 1 canción con el mismo nombre."
        : "En «" + dstNb.name + "» ya existen " + dups.length + " canciones con el mismo nombre.";
      const ans = await askDialog({
        title: "Canciones repetidas",
        text: msg + " ¿Cómo quieres continuar?",
        ok: (isCopy ? "Copiar" : "Mover") + (ids.length === 1 ? " de todos modos" : " todas (" + ids.length + ")"),
        extra: canSkip ? ("Omitir repetidas (" + (ids.length - dups.length) + ")") : ""
      });
      if(!ans) return;
      if(typeof ans === "object" && ans.extra){
        const dupSet = new Set(dups);
        ids = ids.filter(id => !dupSet.has(id));
      }
    }
    const n = nbTransferSongs(nbMv.from, nbMv.to, ids, nbMv.mode);
    nbById("nbMoveVeil").classList.remove("open");
    if(n){
      const verb = isCopy ? (n === 1 ? "copió en" : "copiaron en") : (n === 1 ? "movió a" : "movieron a");
      toast((n === 1 ? "1 canción se " : n + " canciones se ") + verb + " «" + dstNb.name + "»");
    }
  }

  /* ---- aviso de novedad (una sola vez por cuenta) ---- */
  function nbMaybeNotice(){
    if(!nbCanUse() || !cloud.lastSync) return;
    const p = prefsNow();
    if(!p || p.nbNotice || activeId !== null || tour.on || document.getElementById("splash") || document.querySelector(".modal-veil.open")) return;
    setPref({ nbNotice:true });
    nbById("nbNoticeVeil").classList.add("open");
  }
  setInterval(nbMaybeNotice, 12000);

  /* ---- eventos ---- */
  nbById("nbClose").addEventListener("click", nbCloseScreen);
  nbById("nbTransferBtn").addEventListener("click", () => nbOpenTransfer({ from: nbActive }));
  nbById("nbMoveClose").addEventListener("click", () => nbById("nbMoveVeil").classList.remove("open"));
  nbById("nbMvCancel").addEventListener("click", () => nbById("nbMoveVeil").classList.remove("open"));
  nbById("nbMvOk").addEventListener("click", nbExecTransfer);
  nbById("nbMvFrom").addEventListener("change", (e) => {
    const prev = nbMv.from, next = e.target.value;
    if(next === nbMv.to){ nbMv.to = prev; nbById("nbMvTo").value = nbMv.to; }
    nbMv.from = next; nbMv.sel.clear();
    nbRenderTransfer();
  });
  nbById("nbMvTo").addEventListener("change", (e) => {
    const prev = nbMv.to, next = e.target.value;
    if(next === nbMv.from){ nbMv.from = prev; nbById("nbMvFrom").value = nbMv.from; nbMv.sel.clear(); }
    nbMv.to = next;
    nbRenderTransfer();
  });
  nbById("nbMvSwap").addEventListener("click", () => {
    const tmp = nbMv.from; nbMv.from = nbMv.to; nbMv.to = tmp;
    nbById("nbMvFrom").value = nbMv.from; nbById("nbMvTo").value = nbMv.to;
    nbMv.sel.clear();
    nbRenderTransfer();
  });
  nbById("nbMvTabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-nbm]"); if(b) nbSetTransferMode(b.dataset.nbm);
  });
  nbById("nbMvSearch").addEventListener("input", nbRenderTransfer);
  nbById("nbMvAll").addEventListener("click", () => {
    const vis = nbMv.visIds; if(!vis.length) return;
    const allSel = vis.every(id => nbMv.sel.has(id));
    vis.forEach(id => { if(allSel) nbMv.sel.delete(id); else nbMv.sel.add(id); });
    nbRenderTransfer();
  });
  nbById("nbMvList").addEventListener("change", (e) => {
    const id = e.target.getAttribute("data-nbms");
    if(!id) return;
    if(e.target.checked) nbMv.sel.add(id); else nbMv.sel.delete(id);
    nbUpdateTransferFoot();
  });
  nbById("nbTrashBtn").addEventListener("click", () => { nbRenderTrash(); nbById("nbTrashVeil").classList.add("open"); });
  nbById("nbTrashClose").addEventListener("click", () => nbById("nbTrashVeil").classList.remove("open"));
  nbById("nbTrashDone").addEventListener("click", () => nbById("nbTrashVeil").classList.remove("open"));
  nbById("nbTrashBody").addEventListener("click", (e) => { const b = e.target.closest("[data-nbrestore]"); if(b) nbRestore(b.dataset.nbrestore); });
  nbById("nbGrid").addEventListener("click", (e) => {
    const o = e.target.closest("[data-nbopen]"); if(o){ nbOpenNotebook(o.dataset.nbopen); return; }
    const ed = e.target.closest("[data-nbedit]"); if(ed){ nbOpenEdit(ed.dataset.nbedit); return; }
    const ad = e.target.closest("[data-nbadd]");
    if(ad){ ad.classList.remove("jump"); void ad.offsetWidth; ad.classList.add("jump"); setTimeout(() => { ad.classList.remove("jump"); nbOpenEdit(null); }, 240); }
  });
  nbById("nbIcons").addEventListener("click", (e) => { const b = e.target.closest("[data-nbico]"); if(b){ nbEd.icon = b.dataset.nbico; nbPaintEdit(); } });
  nbById("nbCols").addEventListener("click", (e) => { const b = e.target.closest("[data-nbcol]"); if(b){ nbEd.c = +b.dataset.nbcol; nbPaintEdit(); } });
  nbById("nbEditOk").addEventListener("click", nbSaveEdit);
  nbById("nbName").addEventListener("keydown", (e) => { if(e.key === "Enter"){ e.preventDefault(); nbSaveEdit(); } });
  nbById("nbEditCancel").addEventListener("click", () => nbById("nbEditVeil").classList.remove("open"));
  nbById("nbEditClose").addEventListener("click", () => nbById("nbEditVeil").classList.remove("open"));
  nbById("nbEditDel").addEventListener("click", () => nbOpenDelete(nbEd.id));
  nbById("nbEditShare").addEventListener("click", () => { const id = nbEd.id; nbById("nbEditVeil").classList.remove("open"); nbShare(id); });
  nbById("nbDelOk").addEventListener("click", nbConfirmDelete);
  ["nbDelPass", "nbDelName", "nbDelPhrase"].forEach(k => nbById(k).addEventListener("keydown", (e) => { if(e.key === "Enter"){ e.preventDefault(); nbConfirmDelete(); } }));
  nbById("nbDelCancel").addEventListener("click", () => nbById("nbDelVeil").classList.remove("open"));
  nbById("nbDelClose").addEventListener("click", () => nbById("nbDelVeil").classList.remove("open"));
  nbById("nbNoticeLater").addEventListener("click", () => nbById("nbNoticeVeil").classList.remove("open"));
  nbById("nbNoticeClose").addEventListener("click", () => nbById("nbNoticeVeil").classList.remove("open"));
  nbById("nbNoticeGo").addEventListener("click", () => { nbById("nbNoticeVeil").classList.remove("open"); setTimeout(nbOpenScreen, 200); });
  ["nbVeil", "nbEditVeil", "nbDelVeil", "nbTrashVeil", "nbMoveVeil", "nbNoticeVeil"].forEach(id => nbById(id).addEventListener("click", (e) => {
    if(e.target.id === id && id !== "nbVeil") nbById(id).classList.remove("open");
  }));
  document.addEventListener("keydown", (e) => {
    if(e.key !== "Escape" || e.defaultPrevented) return;
    const dlg = document.getElementById("dlgVeil");
    if(dlg && dlg.classList.contains("open")) return;
    for(const id of ["nbDelVeil", "nbEditVeil", "nbTrashVeil", "nbMoveVeil", "nbNoticeVeil"]){
      const v = nbById(id); if(v.classList.contains("open")){ v.classList.remove("open"); return; }
    }
    if(nbById("nbVeil").classList.contains("open")) nbCloseScreen();
  });
  const nbChipEl = document.getElementById("nbChip");
  if(nbChipEl) nbChipEl.addEventListener("click", nbOpenScreen);


  /* ---------------- primera carga ---------------- */
  loadState();
  applyChordsPref();
  cleanupTrash();
  purgeExpiredSpaces();
  persist({ noSync:true });
  goHome();
  updateAccountChip();
  restoreSession();
  nbCheckUnlock();
  afterSplash(receiveShared);
  // sin internet: la página y tus canciones (guardadas en el dispositivo) siguen funcionando
  if("serviceWorker" in navigator && /^https?:$/.test(location.protocol)){
    window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); });
  }
  window.addEventListener("offline", () => toast("Sin conexión: tus canciones siguen aquí"));
  window.addEventListener("online", () => toast("Conexión recuperada"));
  // recordatorio suave (como mucho cada 30 días): sin cuenta, las canciones viven solo en este dispositivo
  afterSplash(() => setTimeout(() => {
    try{
      if(cloud.user || songs.length < 5) return;
      const last = parseInt(localStorage.getItem("sonarium.respaldo"), 10) || 0, DAY = 864e5;
      if(Date.now() - last < 30 * DAY) return;
      localStorage.setItem("sonarium.respaldo", String(Date.now()));
      toast("Tus canciones solo están en este dispositivo · guarda una copia con Exportar o inicia sesión");
    }catch(e){}
  }, 8000));
  // a partir de la 4.ª visita, los botones se mudan solos a la barra lateral (una sola vez, con animación)
  if(sidePref() === null && visits >= 4 && isWide()){
    afterSplash(() => { setSide(true, true); toast("Tus herramientas ahora están en la barra de la izquierda · pasa el cursor para ver los nombres"); });
  } else applySide(false);

})();
