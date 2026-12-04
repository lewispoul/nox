const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/index.html','utf8'),els={};
class Element{
 set value(x){this._value=String(x)}get value(){return this._value}
 constructor(){this.value='';this.textContent='';this.children=[];this.classList={toggle(){}};this.width=1000;this.height=350}
 add(o){this.children.push(o);if(this.children.length===1)this.value=String(o.value)}
 replaceChildren(){this.children=[]}append(o){this.children.push(o)}
 getContext(){return new Proxy({},{get:()=>()=>{}})}
}
for(const m of html.matchAll(/<(input|select)[^>]*id="([^"]+)"[^>]*>/g)){const e=els[m[2]]=new Element();e.value=(m[0].match(/value="([^"]*)"/)||[])[1]||''}
els.ccmode.value='T';els.database=new Element();els.database.textContent=html.match(/<script id="database" type="application\/json">([\s\S]*?)<\/script>/)[1];
const context={console,module:{exports:{}},Option:function(t,v){this.text=t;this.value=v},document:{getElementById:id=>els[id]||(els[id]=new Element()),createElement:()=>new Element(),querySelectorAll:()=>[]},setTimeout,Blob,URL};
vm.createContext(context);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],context);
assert.deepEqual(JSON.parse(els.database.textContent),require('./data.json'),'standalone catalogue must match the exported database');
assert.ok(html.replace(/\r\n/g,'\n').includes(fs.readFileSync(__dirname+'/engine.js','utf8').replace(/\r\n/g,'\n').trim()),'standalone engine must match tested engine');
vm.runInContext("chem=DB.find(c=>c.stullOnly&&c.sets[0].points.length<2);select()",context);
assert.match(els.error.textContent,/Pas assez de points/);assert.equal(els.csv.disabled,true);assert.equal(els.result.textContent,'—');
assert.match(els.cas.textContent,/aucun CAS/);assert.ok(els['stull-raw'].textContent.length>0);
vm.runInContext("chem=DB.find(c=>c.cas==='64-17-5');select();document.getElementById('model').value=chem.sets.findIndex(s=>s.model==='StullTable'&&s.provenance.pdf_page===3);mode='T';document.getElementById('unit').value='Torr';document.getElementById('value').value=200;update()",context);
assert.match(els.result.textContent,/48.40 °C/);assert.equal(els.csv.disabled,false);assert.match(els['source-note'].textContent,/vérifiée visuellement/);
vm.runInContext("document.getElementById('model').value=0;document.getElementById('value').value=4;update()",context);
assert.match(els.result.textContent,/extrapolé/);assert.match(els.error.textContent,/hors du domaine/);
console.log('Stull: uncertain series blocked, raw cells retained, verified interpolation and labelled extrapolation in UI: OK');
