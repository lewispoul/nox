const assert=require('node:assert/strict'),VP=require('./engine.js'),db=require('./data.json');
const ethanol=db.find(c=>c.cas==='64-17-5'),s=ethanol.sets.find(s=>s.model==='Antoine');
const estimated=VP.estimate(s,4*VP.units.Torr,true);
assert.equal(estimated.extrapolated,true);
assert.ok(estimated.value>200&&estimated.value<s.Tmin);
assert.match(estimated.method,/Clausius/);
const reverse=VP.estimate(s,estimated.value,false);
assert.ok(Math.abs(reverse.value-4*VP.units.Torr)<1e-7);
const inside=VP.estimate(s,298.15,false);assert.equal(inside.extrapolated,false);
assert.equal(inside.value,VP.pressure(s,298.15));
for(const x of [0,-1,Infinity,NaN]){assert.throws(()=>VP.estimate(s,x,true));assert.throws(()=>VP.estimate(s,x,false))}
const rows=db.flatMap(c=>c.sets).filter(s=>s.model==='StullTable');
assert.equal(rows.length,1634);
assert.ok(db.length>1700);
for(const row of rows){assert.ok(row.provenance.pdf_page>=2&&row.provenance.pdf_page<=31);if(row.points.length<2)assert.throws(()=>VP.estimate(row,298.15,false))}
const historical=ethanol.sets.find(s=>s.model==='StullTable'&&s.provenance.pdf_page===3);
assert.equal(historical.points.length,10);
assert.ok(Math.abs(VP.temperature(historical,200*VP.units.Torr)-273.15-48.4)<1e-8);
console.log(`Extrapolation 4 Torr ethanol: ${(estimated.value-273.15).toFixed(2)} C; labelled, reversible, valid inputs checked. Stull provenance and manual anchor verified.`);
