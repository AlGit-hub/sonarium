const {chromium}=require('playwright');
const H=require('fs').readFileSync(__dirname+'/seed.txt','utf8');eval(H.replace('function seed','global.seed=function'));
const T=(ok,m)=>console.log((ok?'✔ ':'✘ ')+m);
const idbGet=p=>p.evaluate(()=>new Promise(r=>{const q=indexedDB.open('sonarium',1);q.onsuccess=()=>{const o=q.result.transaction('kv').objectStore('kv').getAllKeys();o.onsuccess=()=>r(o.result);};q.onerror=()=>r('err');}));
async function boot(b,noIdb){
  const ctx=await b.newContext({viewport:{width:390,height:800},hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.route(/fonts\./,r=>r.abort());
  const s=seed();s.songs.push({id:'zz1',title:'Cancion migrada',artist:'T',body:'[Re]hola',updatedAt:9});
  await p.addInitScript(([st,no])=>{if(no)Object.defineProperty(window,'indexedDB',{value:undefined});if(localStorage.getItem('x'))return;localStorage.setItem('x','1');localStorage.setItem('sonarium.tema','dark');localStorage.setItem('sonarium.visitas','6');localStorage.setItem('cancionero.estado.v3',JSON.stringify(st));},[s,noIdb]);
  await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(5600);await p.evaluate(()=>document.querySelectorAll('#splash').forEach(e=>e.remove()));await p.waitForTimeout(1200);
  return {p,errs,ctx};
}
(async()=>{const b=await chromium.launch();
const A=await boot(b,false);const p=A.p;
T(await p.evaluate(()=>!localStorage.getItem('cancionero.estado.v3')),'1. el estado salió de localStorage');
T((await idbGet(p)).includes('cancionero.estado.v3'),'1. el estado quedó en IndexedDB');
T(await p.evaluate(()=>document.body.textContent.includes('Cancion migrada')),'1. la canción migrada se ve');
// agregar canción por el modal
await p.evaluate(()=>document.getElementById('mobileNewSong').click());await p.waitForTimeout(500);
await p.fill('#fieldTitle','Nueva en idb');await p.fill('#fieldBody','[Do]prueba');
await p.click('#saveModal');await p.waitForTimeout(800);
T(await p.evaluate(()=>document.body.textContent.includes('Nueva en idb')),'2. se creó una canción nueva');
await p.waitForTimeout(400);
await p.reload();await p.waitForTimeout(5600);await p.evaluate(()=>document.querySelectorAll('#splash').forEach(e=>e.remove()));await p.waitForTimeout(1200);
T(await p.evaluate(()=>document.body.textContent.includes('Nueva en idb')&&document.body.textContent.includes('Cancion migrada')),'3. tras recargar siguen ambas canciones');
console.log('errs',A.errs);
// plan B sin IndexedDB
const B=await boot(b,true);
T(await B.p.evaluate(()=>!!localStorage.getItem('cancionero.estado.v3')&&document.body.textContent.includes('Cancion migrada')),'4. sin IndexedDB funciona con localStorage');
console.log('errs',B.errs);
await b.close();})();
