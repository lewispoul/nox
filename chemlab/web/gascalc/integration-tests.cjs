const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/index.html','utf8'),els={};class Element{set value(x){this._value=String(x)}get value(){return this._value}constructor(){this.value='';this.textContent='';this.children=[];this.classList={toggle(){}};this.width=1000;this.height=350}add(o){this.children.push(o);if(this.children.length===1)this.value=String(o.value)}replaceChildren(){this.children=[]}append(...items){this.children.push(...items)}getContext(){return new Proxy({},{get:()=>()=>{}})}}
for(const m of html.matchAll(/<(input|select)[^>]*id="([^"]+)"[^>]*>/g)){const e=els[m[2]]=new Element();e.value=(m[0].match(/value="([^"]*)"/)||[])[1]||''}els.ccmode.value='T';els.database=new Element();els.database.textContent=html.match(/<script id="database" type="application\/json">([\s\S]*?)<\/script>/)[1];const context={console,module:{exports:{}},Option:function(t,v){this.text=t;this.value=v},document:{getElementById:id=>els[id]||(els[id]=new Element()),createElement:()=>new Element(),querySelectorAll:()=>[]},setTimeout,Blob,URL};vm.createContext(context);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],context);
assert.match(els.ccout.textContent,/43.95 °C/);els.ccpreset.value='43';els.ccpreset.onchange();assert.equal(els.dh.value,'43');els.ccunit.value='mmHg';els.ccunit.onchange();els.cp1.value='760';els.cx.value='15';els.cx.oninput();assert.match(els.ccout.textContent,/17.64 °C/);els.ccunit.value='Pa';els.ccunit.onchange();assert(Math.abs(Number(els.cp1.value)-101325)<1e-7);assert.match(els.ccout.textContent,/17.64 °C/);els.ccfromdb.onclick();assert.match(els.ccorigin.textContent,/CAS 7732-18-5/);els.ct1.value='';els.ct1.oninput();assert.match(els.ccout.textContent,/remplis/);console.log('Integration DOM simulé: unités, presets, calibration, champs invalides: OK');

function field(prefix, key) {
  return els[prefix + '-inputs'].children.find(group => group.children[1].id === prefix + '-' + key).children[1];
}

function enter(input, value) {
  input.value = value;
  input.oninput();
}

function choose(select, value) {
  select.value = value;
  select.onchange();
}

enter(field('gas', 'P'), 130);
enter(field('gas', 'V'), 1100);
enter(field('gas', 'T'), 25);
assert.match(els['gas-result'].textContent, /^n = 5,768555/);
enter(field('gas', 'n'), 5.7685550129498);
choose(els['gas-target'], 'T');
choose(els['gas-figures'], '4');
assert.equal(els['gas-result'].textContent, 'T = 25,00 °C');
enter(field('gas', 'P'), -130);
assert.match(els['gas-result'].textContent, /positive/);
els['gas-clear'].onclick();
assert.equal(field('gas', 'T').value, '');

enter(field('mole', 'M'), 2.02);
enter(field('mole', 'n'), 2.875);
assert.equal(els['mole-result'].textContent, 'm = 5,8075 g');
assert.match(els['mole-count'].textContent, /1,7313655e\+24/);
enter(field('mole', 'm'), 5.8075);
choose(els['mole-target'], 'n');
assert.equal(els['mole-result'].textContent, 'n = 2,875 mol');

const comparisonRows = () => Object.fromEntries(els['compare-rows'].children.map(row =>
  [row.children[0].textContent, row.children[2].textContent]));
assert.match(comparisonRows().Buck, /^0,031/);
enter(els['compare-t'], 328);
assert.equal(comparisonRows().Buck, 'Hors domaine');
assert.match(comparisonRows()['DIPPR 101'], /bar$/);
choose(els['compare-tu'], 'K');
assert.equal(Number(els['compare-t'].value), 601.15);
assert.equal(comparisonRows().Magnus, 'Hors domaine');

enter(els['boil-p2'], 500);
assert.match(els['boil-t2'].textContent, /81[,\d]* °C$/);
assert.match(els['boil-heat'].textContent, /kJ\/mol$/);
assert.match(els['boil-custom'].textContent, /80[,\d]* °C$/);
const initialBoiling = els['boil-t2'].textContent;
choose(els['boil-pu'], 'bar');
assert.equal(Number(els['boil-p2'].value), 0.5);
assert.equal(els['boil-t2'].textContent, initialBoiling);
enter(els['boil-p2'], '');
assert.equal(els['boil-t2'].textContent, 'Saisir la pression.');

enter(els.search, 'Éthanol');
els.list.children[0].onclick();
assert.equal(comparisonRows().Buck, undefined);
assert.match(els['boil-t1'].textContent, /78[,\d]* °C$/);
console.log('GasCalc : comparaison, deux états, gaz parfaits et moles : OK');

const parr = Object.fromEntries(['limits', 'volumes', 'gas'].flatMap(group =>
  els['parr-' + group].children.map(wrapper => {
    const input = wrapper.children[1];
    return [input.id.slice(5), input];
  })));
const parrOutput = els['parr-result'];
assert.match(parrOutput.textContent, /Renseigner/);
for (const [key, value] of Object.entries({
  rating: 1900, disk: 2000, target: 1000, hot: 200, occupiedCold: 500,
  occupiedHot: 600, vaporCold: 0, vaporHot: 0, otherCold: 0, reserve: 0,
  residual: 0, zCold: 1, zHot: 1
})) enter(parr[key], value);
const parrLines = () => parrOutput.children.map(line => line.textContent);
assert.match(parrLines()[0], /2,48972/);
assert.match(parrLines()[1], /582,076 psig/);
assert.match(parrLines()[2], /1.?500 mL à froid.*1.?400 mL à chaud/);
enter(parr.disk, 1000);
assert.match(parrOutput.textContent, /900 psig/);
assert.equal(parrLines().length, 0);
enter(parr.disk, 2000);
enter(parr.hot, 328);
assert.match(parrOutput.textContent, /325 °C/);
enter(parr.hot, 200);
enter(parr.vaporHot, 1100);
assert.match(parrOutput.textContent, /épuisent/);
enter(parr.vaporHot, 0);
enter(parr.occupiedHot, 1900);
assert.match(parrOutput.textContent, /90 %/);
enter(parr.occupiedHot, 600);
enter(parr.residual, 700);
assert.match(parrOutput.textContent, /résiduel dépasse/);
console.log('Parr : charge, limite du disque, température, vapeur et espace de tête : OK');

choose(els['parr-reaction'], 'Methanation');
assert.match(els['parr-reaction-note'].textContent, /CO₂.*CH₄/);
choose(els['parr-gas-choice'], 'H2');
assert.match(els['parr-properties'].textContent, /2,01588 g\/mol.*33,15 K/);
assert.match(els['parr-gas-source'].href, /C1333740/);
assert.equal(parr.zCold.value, '');
assert.equal(parr.zHot.value, '');
assert.equal(parr.residual.value, '');
assert.match(parrOutput.textContent, /Renseigner/);
enter(parr.residual, 0);
enter(parr.zCold, 1);
enter(parr.zHot, 1);
assert.match(parrLines()[0], /2,48972 mol · 5,01897 g/);
choose(els['parr-gas-choice'], '');
assert.match(els['parr-properties'].textContent, /mélange/);
console.log('Parr : propriétés, familles de réaction et changement de gaz : OK');
