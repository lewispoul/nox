'use strict';
var ParrEstimate = (() => {
  const R = 8.31446261815324;
  // D4-050, illustration « Liquid volumes and vapor pressures for water ».
  // The source pressures are gauge pressures, NOT absolute pressures.
  const waterTable = [[25,1,null],[100,1.04,0],[200,1.15,211],[250,1.25,562],
    [282,1.34,948],[300,1.40,1230],[321,1.50,1650],[349,1.73,2350],
    [363,1.96,2780],[371,2.30,3070],[372,2.40,3120],[373,2.55,3160],[374,3.13,3190]];
  const positive = x => {if (!Number.isFinite(x) || x <= 0) throw Error('Valeur positive requise.'); return x;};
  function water(c) {
    const T = c + 273.15, Tc = 647.096, tau = 1-T/Tc;
    if (!Number.isFinite(T) || T < 273.16 || T >= Tc) throw Error('Eau IAPWS : 0,01 à moins de 373,946 °C.');
    const rho = 322 * (1 + [1.99274064,1.09965342,-0.510839303,-1.75493479,-45.5170352,-674694.45]
      .reduce((s,b,i)=>s+b*tau**([1,2,5,16,43,110][i]/3),0));
    const pressure = 22064000*Math.exp(Tc/T*[-7.85951783,1.84408259,-11.7866497,22.6807411,-15.9618719,1.80122502]
      .reduce((s,a,i)=>s+a*tau**[1,1.5,3,3.5,4,7.5][i],0));
    const rhoV=322*Math.exp([-2.03150240,-2.68302940,-5.38626492,-17.2991605,-44.7586581,-63.9201063]
      .reduce((s,c,i)=>s+c*tau**([2,4,8,18,37,71][i]/6),0));
    return {rho,pressure,rhoV};
  }
  function expansion(mode, cold, hot, a, b) {
    if (![cold,hot].every(Number.isFinite) || cold <= -273.15 || hot < cold) throw Error('Températures invalides.');
    let F;
    if (mode === 'water') F=water(cold).rho/water(hot).rho;
    else if (mode === 'density') F=positive(a)/positive(b);
    else if (mode === 'beta') {positive(a);F=1+a*(hot-cold);}
    else F=positive(a);
    return positive(F);
  }
  function charge({vessel,volume,F,cold,hot,target,atmosphere,vaporCold,vaporHot,reserve,zCold,zHot,residual}) {
    [vessel,volume,F,target,atmosphere,zCold,zHot].forEach(positive);
    if (![cold,hot].every(Number.isFinite) || cold <= -273.15 || hot < cold || hot > 325) throw Error('Températures hors du profil (maximum 325 °C).');
    if (![vaporCold,vaporHot,reserve,residual].every(x=>Number.isFinite(x)&&x>=0)) throw Error('Pressions partielles et réserve : valeurs positives ou nulles.');
    const occupied=volume*F,headCold=vessel-volume,headHot=vessel-occupied;
    const maxVolume=Math.min(.75*vessel,.9*vessel/F);
    if(volume>maxVolume || headCold<=0 || headHot<=0) throw Error('Charge au-delà de la limite volumique D4-050.');
    const hotGas=target-vaporHot-reserve;
    if(hotGas<=0)throw Error('La vapeur et la réserve dépassent la pression cible.');
    const coldGas=hotGas*headHot/headCold*(cold+273.15)/(hot+273.15)*zCold/zHot;
    const moles=(coldGas-residual)*headCold*1e-6/(zCold*R*(cold+273.15));
    const gauge=coldGas+vaporCold-atmosphere;
    if(moles<0 || gauge<0)throw Error('Conditions initiales incompatibles avec cette cible de charge.');
    if(![moles,gauge,occupied].every(Number.isFinite))throw Error('Résultat hors limites numériques.');
    return {occupied,headCold,headHot,maxVolume,coldGas,gauge,moles,gramsH2:moles*2.01588};
  }
  function waterExpansionForCharge(cold,hot,vessel,volume){
    const a=water(cold),b=water(hot);
    const mass=a.rho*volume+a.rhoV*(vessel-volume);
    if(mass<=b.rhoV*vessel)throw Error('Quantité d’eau insuffisante pour supposer de l’eau liquide à chaud. Utiliser un modèle de vapeur non saturée.');
    // Conservative occupied-volume estimate: do not subtract evaporated water.
    return a.rho/b.rho;
  }
  return {waterTable,water,expansion,charge,waterExpansionForCharge};
})();
if(typeof module!=='undefined')module.exports=ParrEstimate;
