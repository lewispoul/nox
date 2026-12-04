const assert=require('node:assert/strict');
const fs=require('node:fs');
const H=require('./parr-heating.js'),E=require('./parr-estimates.js');
const psi=6894.757293168,atm=101325;
const close=(a,b,tol=1e-9)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${a} != ${b}`);
// Independently calculable temperature-only result from the patent comparison.
const dry=H.calculate({liquid:'dry',vessel:300,gas:'H2',model:'ideal',direction:'forward',pressure:800*psi,basis:'gauge',hot:188});
close(dry.hot.gauge/psi,1245.39808705148,1e-8);
close(dry.cold.total,800*psi+atm);
assert(dry.rows.every(s=>s.n===dry.initialMoles));
assert.equal(dry.hot.occupied,0);
// Water mass conservation, including initial and hot saturated vapour.
const water=H.calculate({gas:'N2',model:'ideal'});
for(const s of water.rows){
  close(s.density*s.occupied*1e-6+s.vaporDensity*s.head*1e-6,s.waterMass);
  close(s.total,s.gasPressure+s.vapor);
  close(s.gasPressure*s.head*1e-6,H.R*(s.t+273.15)*s.n);
}
close(water.cold.occupied,500);
assert(water.hot.occupied<500*E.water(25).rho/E.water(325).rho);
close(water.peak.total,water.options.pressure);
const recovered=H.calculate({...water.options,direction:'forward',pressure:water.cold.total});
close(recovered.hot.total,water.hot.total);
// Inverse uses the worst sampled temperature even with a nonmonotonic vapour input.
const interior=H.calculate({liquid:'other',expansion:0,pressure:2e6,hot:325,vaporAt:t=>t===175?1.9e6:1e3});
assert.equal(interior.peak.t,175);
close(interior.peak.total,2e6);
// PR pressure/inventory round trips, and dilute gas limit, for every supported gas.
for(const gas of Object.keys(H.gases).filter(g=>H.gases[g].Tc)){
  for(const t of [25,100,200,325])for(const p of [1000,1e5,1e6,13e6]){
    const n=H.gasMoles(p,1500,t,'pr',gas);
    close(H.gasPressure(n,1500,t,'pr',gas),p);
  }
  const n=H.gasMoles(100,1500,25,'pr',gas);
  close(100*1.5e-3/(n*H.R*298.15),1,1e-4);
  const inverse=H.calculate({gas});
  const forward=H.calculate({...inverse.options,direction:'forward',pressure:inverse.cold.total});
  close(inverse.hot.total,forward.hot.total);
}
assert.throws(()=>H.calculate({gas:'CH4',cold:-100,liquid:'dry'}),/Tc/);
assert.throws(()=>H.calculate({gas:'CO2',model:'pr'}),/pris en charge/);
assert.equal(H.calculate({gas:'CO2'}).model,'ideal');
const air=H.calculate({gas:'air'});
assert.equal(air.model,'ideal');
close(air.initialMoles,water.initialMoles);
close(air.cold.grams,air.initialMoles*28.96546);
assert(air.warnings.some(w=>w.includes('Air sec')));
assert.throws(()=>H.calculate({gas:'air',model:'pr'}),/pris en charge/);
assert.notEqual(H.calculate({gas:'H2'}).initialMoles,H.calculate({gas:'N2'}).initialMoles);
// No consumption credited to the initial charge; optional endpoint is separate.
const consumed=water.initialMoles/2;
const reacted=H.calculate({model:'ideal',consumed});
close(reacted.initialMoles,water.initialMoles);
close(reacted.reaction.n,water.initialMoles-consumed);
assert(reacted.reaction.total<reacted.hot.total);
const production=H.calculate({model:'ideal',consumed:-.1});
close(production.reaction.total,production.options.pressure);
assert(production.initialMoles<water.initialMoles);
assert.throws(()=>H.calculate({consumed:-100}),/production/);
assert.equal(H.calculate({consumed:100}).reaction,null);
// Gauge and absolute must describe the same physical state.
const gauge=H.calculate({pressure:800*psi,basis:'gauge',liquid:'dry',hot:188});
const absolute=H.calculate({...gauge.options,pressure:800*psi+atm,basis:'absolute'});
close(gauge.initialMoles,absolute.initialMoles);
close(H.calculate({liquid:'dry',direction:'forward',pressure:0,basis:'gauge'}).cold.total,atm);
assert.throws(()=>H.calculate({liquid:'dry',internals:1600}),/fractions volumiques/);
assert.throws(()=>H.calculate({volume:10}),/vaporisée/);
assert.throws(()=>H.calculate({volume:1200}),/fractions volumiques/);
assert.throws(()=>H.calculate({volume:1600}),/volume disponible/);
assert.throws(()=>H.calculate({internals:1700}),/espace de tête/);
assert.throws(()=>H.calculate({hot:326}),/325/);
assert.throws(()=>H.calculate({pressure:NaN}),/invalide/);
assert.throws(()=>H.calculate({pressure:1e5}),/vapeur seule/);
assert.throws(()=>H.calculate({liquid:'other'}),/méthode/);
assert(H.calculate({liquid:'dry',direction:'forward',pressure:2e7}).warnings.some(s=>s.includes('1 900')));
// The shared HTML must contain the exact maintained sources and no runtime loads.
const html=fs.readFileSync(__dirname+'/index.html','utf8');
for(const file of ['parr-estimates.js','parr-simple-ui.js','parr-heating.js','parr-heating-ui.js'])assert(html.includes(fs.readFileSync(__dirname+'/'+file,'utf8').trim()),file+' is not synchronized');
assert(!/<script\b[^>]*\bsrc\s*=/i.test(html));
assert(!/\bfetch\s*\(/.test(html));
assert(!/<link\b[^>]*\brel=["']stylesheet/i.test(html));
console.log('Chauffe Parr : masse eau/vapeur, gaz parfait/PR, bilan inverse/avant, pic intermédiaire, réaction, unités, limites et HTML autonome : OK');
