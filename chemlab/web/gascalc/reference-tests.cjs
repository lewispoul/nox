const fs=require('node:fs'), path=require('node:path'),assert=require('node:assert/strict');
const root=__dirname;
const VP=require(root+'/engine.js'),db=require(root+'/data.json');
// NIST SRD 69 native units: K, bar, log10. Retrieved 2026-11-20.
const refs=[
['7732-18-5','Water','C7732185',[[273,303,5.40221,1838.675,-31.737],[304,333,5.20389,1733.926,-39.485]]],
['64-17-5','Ethanol','C64175',[[273,351.70,5.37229,1670.409,-40.191]]],
['67-64-1','Acetone','C67641',[[259.16,507.60,4.42448,1312.253,-32.445]]],
['67-56-1','Methanol','C67561',[[288.1,356.83,5.20409,1581.341,-33.50]]],
['141-78-6','Ethyl acetate','C141786',[[288.73,348.98,4.22809,1245.702,-55.189]]],
['108-88-3','Toluene','C108883',[[273,323,4.14157,1377.578,-50.507],[308.52,384.66,4.07827,1343.943,-53.773]]],
];
const results=[];
for(const [cas,name,id,bands]of refs){const c=db.find(c=>c.cas===cas);for(const tc of [25,40,55]){const T=tc+273.15,b=bands.find(b=>T>=b[0]&&T<=b[1]);if(!b)continue;const reference=1e5*10**(b[2]-b[3]/(T+b[4]));for(const set of c.sets){if(set.model==='StullTable'||T<set.Tmin||T>set.Tmax)continue;const calculated=VP.pressure(set,T),deviation=100*(calculated/reference-1);results.push({cas,name,model:set.model,temperature_C:tc,app_Pa:calculated,NIST_Pa:reference,deviation_percent:deviation,source:`https://webbook.nist.gov/cgi/cbook.cgi?ID=${id}&Mask=4&Type=ANTOINE`});assert.ok(Math.abs(deviation)<2,`${name} ${set.model} ${tc} C: ${deviation}% difference exceeds regression threshold`);}}}
const report={date:'2026-11-20',points:results.length,max_abs_deviation_percent:Math.max(...results.map(r=>Math.abs(r.deviation_percent))),scope:'Six common solvents, 25/40/55 C where domains overlap. External correlation comparison, not certified uncertainty or validation of all compounds.',results};
fs.writeFileSync(path.join(__dirname,'nist-comparison.json'),JSON.stringify(report,null,2));
console.log(`${results.length} comparisons with NIST: max deviation ${report.max_abs_deviation_percent.toFixed(3)}%. All within 2% regression threshold (not uncertainty).`);

