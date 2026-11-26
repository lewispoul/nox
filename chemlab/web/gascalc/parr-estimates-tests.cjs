const assert=require('node:assert/strict');
const E=require('./parr-estimates.js'),VP=require('./engine.js');
// IAPWS saturation reference magnitudes, independent of reactor calculations.
assert(Math.abs(E.water(25).rho-997.0)<.1);
assert(Math.abs(E.water(100).pressure-101418)<50);
assert.throws(()=>E.water(374));
assert.throws(()=>E.waterExpansionForCharge(25,325,2000,10));
assert(E.waterExpansionForCharge(25,325,2000,500)>1.5);
assert.equal(E.waterTable.find(row=>row[0]===300)[1],1.4);
assert(Math.abs(E.expansion('density',25,325,.90,.75)-1.2)<1e-12);
assert(Math.abs(E.expansion('beta',25,325,.0007)-1.21)<1e-12);
assert.throws(()=>E.expansion('beta',25,325,NaN));
const base={vessel:2000,volume:500,F:1.21,cold:25,hot:325,
 target:(1900+14.696)*VP.units.psi,atmosphere:14.696*VP.units.psi,
 vaporCold:0,vaporHot:0,reserve:0,zCold:1,zHot:1,residual:0};
const a=E.charge(base);
assert.equal(a.occupied,605);
assert(Math.abs(a.gauge/VP.units.psi-872.883951)<.00001);
// Forward inventory calculation recovers the hot target, including non-ideality.
for(const [zc,zh] of [[1,1],[1.1,1.05]]){
 const r=E.charge({...base,zCold:zc,zHot:zh,vaporCold:5000,vaporHot:100000,reserve:50000});
 const recovered=r.moles*8.31446261815324*(base.hot+273.15)*zh/(r.headHot*1e-6)+100000+50000;
 assert(Math.abs(recovered/base.target-1)<1e-12);
}
assert(E.charge({...base,F:1.3}).moles<a.moles);
assert.throws(()=>E.charge({...base,volume:1600}));
assert.throws(()=>E.charge({...base,vaporHot:base.target}));
assert.throws(()=>E.charge({...base,hot:326}));
// The directive's worked example: 0.9 * 1000 / 1.4 = 643 mL rounded.
assert.equal(Math.round(.9*1000/1.4),643);
const h=VP.calibrate(333.15,19946,373.15,101325);
assert(Math.abs(VP.cc(333.15,19946,h,373.15,false)-101325)<1e-6);
console.log('Parr simplifié : références eau, expansion, bilan inverse/avant, limites et calibration : OK');

const db=require('./data.json');
const waterSet=db.find(c=>c.cas==='7732-18-5').sets.find(s=>s.model==='IAPWS-Saturation');
assert(waterSet);
assert(Math.abs(VP.pressure(waterSet,598.15)/E.water(325).pressure-1)<1e-12);
assert.throws(()=>VP.estimate(waterSet,648,false));
