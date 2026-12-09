const {chromium}=require('playwright');const crypto=require('crypto');
const H=require('fs').readFileSync(__dirname+'/seed.txt','utf8');eval(H.replace('function seed','global.seed=function'));
const store=new Map();const log=[];
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const MAINK=['usuario','sal','verificador','kp','kr','sr','datos','comp','version','actualizado','seq','sello','permiso'];
const LIBK=['datos','comp','version','actualizado','seq','sello','permiso'];
const credsOk=n=>(!('kp' in n)||(typeof n.kp==='string'&&n.kp.length<200))&&(!('kr' in n)||(typeof n.kr==='string'&&n.kr.length<200))&&(!('sr' in n)||(typeof n.sr==='string'&&n.sr.length<64));
function allowed(path,d,prev){
  const parts=path.split('/');const lib=parts.length===4;const ks=Object.keys(d);const okKeys=a=>ks.every(k=>a.includes(k));
  if(!lib){
    if(!prev) return okKeys(MAINK.filter(k=>k!=='permiso'))&&credsOk(d)&&(!('sello' in d)||(d.seq===0&&d.sello.length===64));
    if(!okKeys(MAINK)||!credsOk(d)||d.usuario!==prev.usuario) return false;
    if(!('sello' in prev)){ if(d.sal!==prev.sal||d.verificador!==prev.verificador||'kp' in d||'kr' in d||'sr' in d) return false; return !('sello' in d)||(d.seq===0&&!('permiso' in d)&&d.sello.length===64); }
    return d.seq===prev.seq+1&&typeof d.permiso==='string'&&d.permiso.length===64&&sha(d.permiso)===prev.sello&&d.sello.length===64;
  }
  if(!prev) return store.has('cuadernos/'+parts[1])&&okKeys(LIBK.filter(k=>k!=='permiso'))&&d.seq===0&&d.sello.length===64;
  return okKeys(LIBK)&&d.seq===prev.seq+1&&d.permiso.length===64&&sha(d.permiso)===prev.sello&&d.sello.length===64;
}
const mockApp=`export const initializeApp=()=>({});`;
const mockFs=`export const initializeFirestore=()=>({});export const getFirestore=()=>({});
export const doc=(db,...p)=>({path:p.join('/')});
export const getDoc=async(r)=>{const d=await window.__get(r.path);return {exists:()=>d!==null,data:()=>d};};
export const setDoc=async(r,d)=>{const x=await window.__set(r.path,JSON.parse(JSON.stringify(d)));if(x!=='ok'){const e=new Error('denied');e.code='permission-denied';throw e;}};`;
const mockAc=`export class ReCaptchaEnterpriseProvider{};export const initializeAppCheck=()=>({});`;
async function device(b,name,sess,init){
  const ctx=await b.newContext({viewport:{width:390,height:800},hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.exposeFunction('__get',path=>store.has(path)?JSON.parse(JSON.stringify(store.get(path))):null);
  await p.exposeFunction('__set',(path,d)=>{const prev=store.get(path)||null;const ok=allowed(path,d,prev);log.push(name+' '+(prev?'upd':'new')+' '+path+' seq'+d.seq+(d.permiso?'+p':'')+(prev&&d.verificador!==prev.verificador?' [CAMBIA CLAVE]':'')+' → '+(ok?'OK':'DENEGADO'));if(!ok)return 'denied';store.set(path,d);return 'ok';});
  await p.route(/fonts\./,r=>r.abort());
  await p.route(/firebase-app-check/,r=>r.fulfill({contentType:'text/javascript',body:mockAc}));
  await p.route(/firebase-firestore/,r=>r.fulfill({contentType:'text/javascript',body:mockFs}));
  await p.route(/firebase-app\.js/,r=>r.fulfill({contentType:'text/javascript',body:mockApp}));
  await p.addInitScript(([i,se])=>{if(localStorage.getItem('x'))return;localStorage.setItem('x','1');localStorage.setItem('sonarium.tema','dark');if(se)localStorage.setItem('sonarium.sesion',JSON.stringify(se));for(const k in i)localStorage.setItem(k,i[k]);},[init||{},sess]);
  await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(5600);await p.evaluate(()=>document.querySelectorAll('#splash').forEach(e=>e.remove()));await p.waitForTimeout(1500);
  return {p,errs};
}
const T=(ok,msg)=>console.log((ok?'✔ ':'✘ ')+msg);
const stat=p=>p.evaluate(()=>{const s=document.getElementById('accStatus');return s?s.textContent:'';});
(async()=>{const b=await chromium.launch();
const s1=seed();s1.meta={seedFolders:false};
const init={'cancionero.estado.v3':JSON.stringify(s1),'sonarium.visitas':'6'};
// ===== 1. crear cuenta nueva
const A=await device(b,'A',null,init);const p=A.p;
await p.evaluate(()=>document.querySelector('#accountBtn').click());await p.waitForTimeout(400);
await p.click('[data-accmode=create]');await p.fill('#accUser','prueba');await p.fill('#accPass','secreto1');
await p.click('[data-chords="1"]');await p.click('[data-av]');await p.click('#accSubmit');await p.waitForTimeout(3500);
let doc=store.get('cuadernos/prueba');
T(doc&&doc.kp&&doc.kr&&doc.sr,'1. documento creado con kp, kr y sr');
const code=await p.evaluate(()=>{const c=document.getElementById('accCode');return c?c.textContent:null;});
T(/^([A-Z2-9]{4}-){7}[A-Z2-9]{4}$/.test(code||''),'1. se muestra el código: '+code);
T(await p.evaluate(()=>document.getElementById('accCodeGo').disabled),'1. «Continuar» bloqueado hasta confirmar');
await p.check('#accCodeOk');await p.click('#accCodeGo');await p.waitForTimeout(500);
T(!(await p.evaluate(()=>!!document.getElementById('accCode'))),'1. tras confirmar vuelve al menú de cuenta');
T(!(await p.evaluate(()=>/Protege tu cuenta/.test(document.getElementById('accBody').textContent))),'1. sin aviso de protección');
// cancion nueva para comprobar el cifrado
await p.click('[data-acc=logout]');await p.waitForTimeout(1500);
// ===== 2. login con la misma clave
await p.click('[data-accmode=login]');await p.fill('#accUser','prueba');await p.fill('#accPass','secreto1');await p.click('#accSubmit');await p.waitForTimeout(3500);
console.log('DBG',await p.evaluate(()=>[document.getElementById('accErr')&&document.getElementById('accErr').textContent, document.getElementById('accBody').textContent.slice(0,200)]));
T(/ok|Sincronizado|al día|Guardado/i.test(await stat(p))||(await stat(p)).length>0,'2. login con kp: estado «'+await stat(p)+'»');
// ===== 3. cambiar contraseña
await p.click('[data-acc=view-pass]');await p.fill('#accCur','mala');await p.fill('#accNew','nuevaclave');await p.fill('#accNew2','nuevaclave');await p.click('#accGo');await p.waitForTimeout(1500);
T(/no es correcta/.test(await p.evaluate(()=>document.getElementById('accErr').textContent)),'3. clave actual incorrecta rechazada');
await p.fill('#accCur','secreto1');await p.fill('#accNew2','otra');await p.click('#accGo');await p.waitForTimeout(500);
T(/no coinciden/.test(await p.evaluate(()=>document.getElementById('accErr').textContent)),'3. claves nuevas distintas rechazadas');
await p.fill('#accNew2','nuevaclave');await p.click('#accGo');await p.waitForTimeout(3000);
T(log.some(l=>/CAMBIA CLAVE\] → OK/.test(l)),'3. la nube aceptó el cambio de clave');
await p.click('[data-acc=logout]');await p.waitForTimeout(1500);
await p.click('[data-accmode=login]');await p.fill('#accUser','prueba');await p.fill('#accPass','secreto1');await p.click('#accSubmit');await p.waitForTimeout(2500);
T(/incorrectos/.test(await p.evaluate(()=>document.getElementById('accErr').textContent)),'3. la clave vieja ya no entra');
await p.fill('#accPass','nuevaclave');await p.click('#accSubmit');await p.waitForTimeout(3500);
T((await stat(p)).length>0&&!/error|dañad/i.test(await stat(p)),'3. la clave nueva entra: «'+await stat(p)+'»');
// ===== 4. olvidé mi clave con el código
await p.click('[data-acc=logout]');await p.waitForTimeout(1500);
await p.click('[data-acc=view-forgot]');await p.fill('#accUser','prueba');await p.fill('#accRecCode','AAAA-BBBB');await p.fill('#accNew','x12345');await p.fill('#accNew2','x12345');await p.click('#accGo');await p.waitForTimeout(800);
T(/32 letras/.test(await p.evaluate(()=>document.getElementById('accErr').textContent)),'4. código con formato malo rechazado');
const bad=code.replace(/^./,c=>c==='A'?'B':'A');
await p.fill('#accRecCode',bad);await p.click('#accGo');await p.waitForTimeout(3000);
T(/no coincide/.test(await p.evaluate(()=>document.getElementById('accErr').textContent)),'4. código equivocado rechazado');
await p.fill('#accRecCode',code.toLowerCase().replace(/-/g,' '));await p.click('#accGo');await p.waitForTimeout(4500);
T(await p.evaluate(()=>!!document.getElementById('accStatus')),'4. con el código correcto (en minúsculas y con espacios) queda dentro de la cuenta');
T(!/error|dañad/i.test(await stat(p)),'4. los datos descifran bien tras restablecer: «'+await stat(p)+'»');
await p.click('[data-acc=logout]');await p.waitForTimeout(1500);
await p.click('[data-accmode=login]');await p.fill('#accUser','prueba');await p.fill('#accPass','x12345');await p.click('#accSubmit');await p.waitForTimeout(3500);
T(await p.evaluate(()=>!!document.getElementById('accStatus')),'4. entra con la clave restablecida');
// ===== 5. ataque: escribir sin permiso cambiando la clave
const r=await p.evaluate(async()=>{const cur=await window.__get('cuadernos/prueba');const evil=Object.assign({},cur,{verificador:'AAAA',seq:cur.seq+1,permiso:'0'.repeat(64)});return await window.__set('cuadernos/prueba',evil);});
T(r==='denied','5. cambiar la clave sin permiso válido: denegado');
// ===== 6. dispositivo viejo tras cambio de clave
const D2=await device(b,'B',{u:'prueba',s:'x',v:'viejo',k:'AAAA',w:'AAAA'},init);
console.log('errores de página:',A.errs,D2.errs);
// ===== 7. cuenta antigua (sin kp/kr): crear recuperación desde el menú y restablecer
const salt=crypto.randomBytes(16);const bits=crypto.pbkdf2Sync('secreto1',salt,150000,96,'sha256');
const sess={u:'viejo',s:salt.toString('base64'),v:bits.subarray(0,32).toString('base64'),k:bits.subarray(32,64).toString('base64'),w:bits.subarray(64,96).toString('base64')};
const L=await device(b,'L',sess,init);const q=L.p;
await q.waitForTimeout(3000);
const d0=store.get('cuadernos/viejo');T(d0&&!d0.kp&&!d0.kr&&d0.sello,'7. cuenta antigua sincronizada sin llavero (modo compatible)');
await q.evaluate(()=>document.querySelector('#accountBtn').click());await q.waitForTimeout(400);
T(await q.evaluate(()=>/Protege tu cuenta/.test(document.getElementById('accBody').textContent)),'7. aparece el aviso para crear la clave de recuperación');
await q.click('.acc-warn [data-acc=view-rec]');await q.fill('#accCur','secreto1');await q.click('#accGo');await q.waitForTimeout(2500);
const code2=await q.evaluate(()=>{const c=document.getElementById('accCode');return c?c.textContent:null;});
T(!!code2&&store.get('cuadernos/viejo').kr,'7. se generó el código y la nube guardó kr: '+code2);
await q.check('#accCodeOk');await q.click('#accCodeGo');await q.waitForTimeout(400);
await q.click('[data-acc=logout]');await q.waitForTimeout(1500);
await q.click('[data-acc=view-forgot]');await q.fill('#accUser','viejo');await q.fill('#accRecCode',code2);await q.fill('#accNew','nueva99');await q.fill('#accNew2','nueva99');await q.click('#accGo');await q.waitForTimeout(4500);
T(await q.evaluate(()=>!!document.getElementById('accStatus'))&&!/error|dañad/i.test(await stat(q)),'7. cuenta antigua restablecida con su código y datos intactos: «'+await stat(q)+'»');
await q.click('[data-acc=logout]');await q.waitForTimeout(1500);
await q.click('[data-accmode=login]');await q.fill('#accUser','viejo');await q.fill('#accPass','nueva99');await q.click('#accSubmit');await q.waitForTimeout(3500);
T(await q.evaluate(()=>!!document.getElementById('accStatus'))&&!/error|dañad/i.test(await stat(q)),'7. login posterior con kp ok');
console.log('\nregistro de la nube:\n'+log.filter(l=>/CAMBIA|DENEG/.test(l)).join('\n'));
console.log('errores de página:',A.errs,L.errs);
await b.close();})();
