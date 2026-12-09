const {chromium}=require('playwright');const fs=require('fs');
const H=fs.readFileSync(__dirname+'/seed.txt','utf8');eval(H.replace('function seed','global.seed=function'));
const axeSrc=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');
async function audit(p,label){
  await p.evaluate(axeSrc);
  const r=await p.evaluate(async()=>await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','best-practice'],resultTypes:['violations']}));
  console.log('\n== '+label+': '+r.violations.length+' tipos de problema');
  r.violations.forEach(v=>console.log(' ['+v.impact+'] '+v.id+' ×'+v.nodes.length+' · '+v.help+' → '+v.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' ; ').slice(0,160)));
}
(async()=>{const b=await chromium.launch();
for(const theme of ['dark','light']){
const ctx=await b.newContext({viewport:{width:1100,height:800}});const p=await ctx.newPage();
await p.route(/fonts\./,r=>r.abort());
const s=seed();
await p.addInitScript(([st,th])=>{if(localStorage.getItem('x'))return;localStorage.setItem('x','1');localStorage.setItem('sonarium.tema',th);localStorage.setItem('sonarium.visitas','6');localStorage.setItem('cancionero.estado.v3',JSON.stringify(st));},[s,theme]);
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(5600);await p.evaluate(()=>document.querySelectorAll('#splash').forEach(e=>e.remove()));await p.waitForTimeout(900);
await audit(p,theme+' · inicio');
await p.evaluate(()=>document.getElementById('accountBtn').click());await p.waitForTimeout(500);await audit(p,theme+' · cuenta (sin sesión)');await p.evaluate(()=>document.getElementById('accClose').click());await p.waitForTimeout(300);
await p.evaluate(()=>{const c=document.querySelector('.song-card');c&&c.click();});await p.waitForTimeout(1200);await audit(p,theme+' · canción');
await ctx.close();}
await b.close();})();
