const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const VP=require('./engine.js'),db=require('./data.json');
// Hand-checked against the supplied Stull PDF, printed page 519, ethanol row.
// Header: 100, 200, 400 and 760 mmHg; corresponding temperatures in degrees C.
const points=[[100,34.9],[200,48.4],[400,63.5],[760,78.4]],results=[];
for(const set of db.find(c=>c.cas==='64-17-5').sets){
  if(set.model==='StullTable')continue;
  for(const [mmHg,reference_C]of points){
    const calculated_C=VP.temperature(set,mmHg*VP.units.mmHg)-273.15;
    const deviation_C=calculated_C-reference_C;
    assert.ok(Math.abs(deviation_C)<1,'Historical Stull comparison exceeds 1 C regression threshold');
    results.push({cas:'64-17-5',model:set.model,pressure_mmHg:mmHg,Stull_C:reference_C,calculated_C,deviation_C});
  }
}
const report={reference:'Stull, 1947, Industrial & Engineering Chemistry 39(4), printed page 519, ethanol row',doi:'10.1021/ie50448a022',date:'2026-11-20',points:results.length,max_abs_deviation_C:Math.max(...results.map(r=>Math.abs(r.deviation_C))),note:'Historical tabulation compared with newer correlations. Regression threshold is not an uncertainty estimate.',results};
fs.writeFileSync(path.join(__dirname,'stull-comparison.json'),JSON.stringify(report,null,2));
console.log(`${results.length} historical Stull points checked; max difference ${report.max_abs_deviation_C.toFixed(3)} C.`);
