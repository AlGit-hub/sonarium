const {chromium}=require('playwright');const crypto=require('crypto');
const H=require('fs').readFileSync(__dirname+'/seed.txt','utf8');eval(H.replace('function seed','global.seed=function'));
const salt=crypto.randomBytes(16);const bits=crypto.pbkdf2Sync('secreto1',salt,150000,96,'sha256');
const sess={u:'al',s:salt.toString('base64'),v:bits.subarray(0,32).toString('base64'),k:bits.subarray(32,64).toString('base64'),w:bits.subarray(64,96).toString('base64')};
const store=new Map();
const mockApp=`export const initializeApp=()=>({});`;
const mockFs=`export const initializeFirestore=()=>({});export const getFirestore=()=>({});export const serverTimestamp=()=>Date.now();
export const doc=(db,...p)=>({path:p.join('/')});
export const getDoc=async(r)=>{const d=await window.__get(r.path);return {exists:()=>d!==null,data:()=>d};};
export const setDoc=async(r,d)=>{await window.__set(r.path,JSON.parse(JSON.stringify(d)));};`;
const mockAc=`export class ReCaptchaEnterpriseProvider{};export const initializeAppCheck=()=>({});`;
const T=(ok,m)=>console.log((ok?'✔ ':'✘ ')+m);
async function device(b,sessn,init,hash){
  const ctx=await b.newContext({viewport:{width:390,height:800},hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.exposeFunction('__get',path=>store.has(path)?JSON.parse(JSON.stringify(store.get(path))):null);
  await p.exposeFunction('__set',(path,d)=>{store.set(path,d);return 'ok';});
  await p.route(/fonts\./,r=>r.abort());
  await p.route(/firebase-app-check/,r=>r.fulfill({contentType:'text/javascript',body:mockAc}));
  await p.route(/firebase-firestore/,r=>r.fulfill({contentType:'text/javascript',body:mockFs}));
  await p.route(/firebase-app\.js/,r=>r.fulfill({contentType:'text/javascript',body:mockApp}));
  await p.addInitScript(([i,se])=>{if(localStorage.getItem('x'))return;localStorage.setItem('x','1');localStorage.setItem('sonarium.tema','dark');if(se)localStorage.setItem('sonarium.sesion',JSON.stringify(se));for(const k in i)localStorage.setItem(k,i[k]);},[init,sessn]);
  await p.goto('http://localhost:8766/index.html'+(hash||''));await p.waitForTimeout(5600);await p.evaluate(()=>document.querySelectorAll('#splash').forEach(e=>e.remove()));await p.waitForTimeout(1500);
  return {p,errs};
}
(async()=>{const b=await chromium.launch();
const s1=seed();s1.meta={seedFolders:false};
const st2={songs:[{id:'c1',title:'Coro uno',artist:'X',body:'[Re]hola',updatedAt:5,folderId:'fa'},{id:'c2',title:'Coro dos',artist:'Y',body:'[Mi]adios',updatedAt:5,folderId:null}],folders:[{id:'fa',name:'Entrada',parentId:null,ord:0,color:'#2fd8c4',updatedAt:5}],spaces:[],tombs:[],meta:{seedFolders:true}};
const init={'cancionero.estado.v3':JSON.stringify(s1),'sonarium.visitas':'6',
 'sonarium.cuadernos':JSON.stringify({v:1,active:'main',unlocked:true,main:{name:'Mi cuaderno',icon:'house',c:7,updatedAt:0},items:[{id:'nabc123xyz',name:'Coro',icon:'note',c:1,ord:1,createdAt:1,updatedAt:1}]}),
 'cancionero.cuaderno.nabc123xyz':JSON.stringify(st2)};
const A=await device(b,sess,init);const p=A.p;
await p.evaluate(()=>document.querySelector('#accountBtn').click());await p.waitForTimeout(400);
await p.click('[data-acc=notebooks]');await p.waitForTimeout(900);
await p.click('[data-nbedit=nabc123xyz]');await p.waitForTimeout(400);
T(await p.evaluate(()=>!document.getElementById('nbEditShare').hidden),'1. botón Compartir visible al editar');
await p.click('#nbEditShare');await p.waitForTimeout(2500);
const link=await p.evaluate(()=>document.getElementById('dlgVeil').classList.contains('open')?document.getElementById('dlgExtra').textContent:'');
T(/#n=[a-z2-9]{8}$/.test(link),'2. enlace generado: '+link);
const code=link.split('#n=')[1];
T(store.has('compartidos/'+code),'3. la nube guardó el contenido');
// B: invitado abre el enlace
const B=await device(b,null,{'sonarium.visitas':'1'},'#n='+code);
const dlg=await B.p.evaluate(()=>[document.getElementById('dlgTitle').textContent,document.getElementById('dlgText').textContent]);
T(/compartieron un cuaderno/.test(dlg[0])&&/2 canciones en 1 carpeta/.test(dlg[1]),'4. diálogo al abrir: '+dlg.join(' | '));
await B.p.click('#dlgOk');await B.p.waitForTimeout(1500);
const body=await B.p.evaluate(()=>document.body.textContent);
T(/Coro uno/.test(body)||/Entrada/.test(body),'5. se importó (carpeta/canciones visibles)');
const st=await B.p.evaluate(()=>new Promise(r=>{const q=indexedDB.open('sonarium',1);q.onsuccess=()=>{const g=q.result.transaction('kv').objectStore('kv').get('cancionero.estado.v3');g.onsuccess=()=>r(g.result);};}));
const o=JSON.parse(st);const root=o.folders.find(f=>f.name==='Coro');const sub=o.folders.find(f=>f.name==='Entrada');
T(root&&sub&&sub.parentId===root.id,'6. carpeta raíz «Coro» con subcarpeta «Entrada»');
T(o.songs.find(x=>x.title==='Coro uno').folderId===sub.id&&o.songs.find(x=>x.title==='Coro dos').folderId===root.id,'7. canciones en su carpeta correcta');
console.log('errs',A.errs,B.errs);
await b.close();})();
