'use strict';
// SI internally; public liquid and vessel volumes are in mL, temperatures in °C.
var ParrHeating = (() => {
  const E = typeof require === 'function' ? require('./parr-estimates.js') : ParrEstimate;
  const R = 8.31446261815324, atmosphere = 101325;
  // CoolProp dev/fluids/{name}.json, retrieved 2026-11-26. These constants do
  // not turn the screening PR model into CoolProp's reference Helmholtz EOS.
  const gases = {
    generic: {name:'Gaz générique', M:null},
    // CIPM-2007 dry-air molar mass; no pure-fluid PR constants for this mixture.
    air:{name:'Air sec — mélange',M:28.96546,source:'https://www.nist.gov/system/files/documents/calibrations/CIPM-2007.pdf'},
    N2:{name:'Azote (N₂)',M:28.01348,Tc:126.192,Pc:3395800,omega:.0372,source:'Nitrogen'},
    H2:{name:'Hydrogène (H₂)',M:2.01588,Tc:33.145,Pc:1296400,omega:-.219,source:'Hydrogen'},
    Ar:{name:'Argon (Ar)',M:39.948,Tc:150.687,Pc:4863000,omega:-.00219,source:'Argon'},
    O2:{name:'Oxygène (O₂)',M:31.9988,Tc:154.581,Pc:5043000,omega:.0222,source:'Oxygen'},
    CO:{name:'Monoxyde de carbone (CO)',M:28.0101,Tc:132.86,Pc:3494000,omega:.0497,source:'CarbonMonoxide'},
    CH4:{name:'Méthane (CH₄)',M:16.0428,Tc:190.564,Pc:4599200,omega:.01142,source:'Methane'},
    CO2:{name:'Dioxyde de carbone (CO₂)',M:44.0095},
    NH3:{name:'Ammoniac (NH₃)',M:17.0305},
    C2H4:{name:'Éthylène (C₂H₄)',M:28.0532},
    C3H6:{name:'Propylène (C₃H₆)',M:42.0797},
    N2O:{name:'Protoxyde d’azote (N₂O)',M:44.0128},
    H2S:{name:'Sulfure d’hydrogène (H₂S)',M:34.0809}
  };
  function finite(x, name, min=0) {
    if (!Number.isFinite(x) || x < min) throw Error(name+' : valeur invalide.');
    return x;
  }
  function pr(gas, temperature) {
    const g=gases[gas], T=temperature+273.15;
    if (!g?.Tc || T<=g.Tc) throw Error('Peng–Robinson : gaz pris en charge et T > Tc requis; condensation non calculée.');
    const k=.37464+1.54226*g.omega-.26992*g.omega**2;
    return {a:.45724*R*R*g.Tc*g.Tc/g.Pc*(1+k*(1-Math.sqrt(T/g.Tc)))**2,
      b:.07780*R*g.Tc/g.Pc};
  }
  function gasPressure(n, head, temperature, model, gas, z=1) {
    finite(n,'Inventaire gazeux'); finite(head,'Espace de tête',Number.MIN_VALUE);
    finite(temperature+273.15,'Température absolue',Number.MIN_VALUE);
    if (!n) return 0;
    if (model!=='pr') return n*R*(temperature+273.15)*z/(head*1e-6);
    const {a,b}=pr(gas,temperature),v=head*1e-6/n;
    if(v<=b)throw Error('Volume molaire incompatible avec Peng–Robinson.');
    const p=R*(temperature+273.15)/(v-b)-a/(v*v+2*b*v-b*b);
    return finite(p,'Pression du gaz');
  }
  function gasMoles(p, head, temperature, model, gas, z=1) {
    finite(p,'Pression du gaz');
    if (model!=='pr') return p*head*1e-6/(z*R*(temperature+273.15));
    let lo=0,hi=head*1e-6/pr(gas,temperature).b*.999;
    for(let i=0;i<90;i++) {
      const mid=(lo+hi)/2;
      if(gasPressure(mid,head,temperature,model,gas)>p)hi=mid;else lo=mid;
    }
    return (lo+hi)/2;
  }
  function calculate(input) {
    const o={vessel:2000,volume:500,internals:0,cold:25,hot:325,liquid:'water',
      expansion:20,gas:'generic',model:'auto',zCold:1,zHot:1,
      direction:'inverse',pressure:1900*6894.757293168+atmosphere,basis:'absolute',
      atmosphere,step:5,consumed:0,...input};
    ['vessel','volume','internals'].forEach(k=>finite(o[k],k));
    finite(o.cold+273.15,'Température froide',Number.MIN_VALUE);
    finite(o.hot,'Température chaude',o.cold); finite(o.step,'Pas',.1);
    if(o.hot>325)throw Error('Le profil Parr inclus est limité à 325 °C.');
    if(o.hot-o.cold>1000)throw Error('Intervalle de température trop grand.');
    if(!['water','other','dry'].includes(o.liquid) || !['inverse','forward'].includes(o.direction))throw Error('Mode de calcul inconnu.');
    if(!['auto','ideal','pr','custom'].includes(o.model))throw Error('Modèle de gaz inconnu.');
    if(!gases[o.gas])throw Error('Gaz inconnu.');
    if(o.liquid==='dry')o.volume=0;
    if(o.internals+o.volume>=o.vessel || o.vessel<=0)throw Error('Aucun espace de tête disponible.');
    if(o.liquid!=='dry' && o.volume<=0)throw Error('Renseigner un volume de liquide positif, ou choisir sans liquide.');
    finite(o.atmosphere,'Pression atmosphérique',Number.MIN_VALUE);
    finite(o.pressure,'Pression',-Number.MAX_VALUE);
    finite(o.expansion,'Dilatation',-99);
    finite(o.consumed+0,'Variation de moles',-Number.MAX_VALUE);
    if(!['gauge','absolute'].includes(o.basis))throw Error('Base de pression inconnue.');
    const abs=o.pressure+(o.basis==='gauge'?o.atmosphere:0);
    finite(abs,'Pression absolue',Number.MIN_VALUE);
    let model=o.model==='auto'?(gases[o.gas].Tc?'pr':'ideal'):o.model;
    if(model==='custom'){finite(o.zCold,'Z froid',Number.MIN_VALUE);finite(o.zHot,'Z chaud',Number.MIN_VALUE);}
    const warnings=[];
    warnings.push(model==='pr'?'Peng–Robinson du gaz pur : estimation de dépistage, pas une équation de référence; mélange gaz/vapeur traité par addition approximative des pressions.':model==='custom'?'Z saisis : interpolation linéaire avec la température, sans dépendance à la pression.':'Gaz parfait Z = 1 : approximation, notamment à haute pression.');
    if(o.model==='auto' && model==='ideal')warnings.push('Pas de modèle réel intégré pour ce gaz : Z = 1 est utilisé explicitement.');
    if(o.gas==='air')warnings.push('Air sec : mélange, masse molaire de référence CIPM-2007 = 28,96546 g/mol. Humidité initiale non incluse; aucun modèle PR de mélange.');
    if(o.gas==='H2' && model==='pr')warnings.push('Hydrogène : PR peut être peu précis; comparer à une équation de référence ou à des Z documentés.');
    if(o.liquid==='other')warnings.push('Autre liquide/mélange : dilatation linéaire hypothétique, masse évaporée non déduite; ce n’est pas un équilibre multicomposant.');
    const available=o.vessel-o.internals;
    let mass=0,coldWater;
    if(o.liquid==='water') {
      coldWater=E.water(o.cold);
      mass=(coldWater.rho*o.volume+coldWater.rhoV*(available-o.volume))*1e-6;
      warnings.push('Eau : propriétés IAPWS à saturation; compression du liquide, fugacités et dissolution du gaz non calculées.');
    }
    const liquidAt=t=>{
      if(o.liquid==='dry')return {occupied:0,vapor:0,F:1};
      if(o.liquid==='water') {
        const w=E.water(t),vl=(mass-w.rhoV*available*1e-6)/(w.rho-w.rhoV)*1e6;
        if(vl<=0)throw Error('Toute l’eau serait vaporisée : modèle de vapeur non saturée requis.');
        if(vl>=available)throw Error('L’eau occupe tout le volume disponible.');
        return {occupied:vl,vapor:w.pressure,F:coldWater.rho/w.rho,
          density:w.rho,vaporDensity:w.rhoV,waterMass:mass};
      }
      const fraction=o.hot===o.cold?0:(t-o.cold)/(o.hot-o.cold);
      const F=1+o.expansion/100*fraction;
      if(typeof o.vaporAt!=='function')throw Error('Choisir une méthode de pression de vapeur pour le liquide.');
      return {occupied:o.volume*F,vapor:finite(o.vaporAt(t),'Pression de vapeur'),F};
    };
    const temperatures=[o.cold];
    for(let t=o.cold+o.step;t<o.hot-1e-9;t+=o.step)temperatures.push(t);
    if(o.hot!==o.cold)temperatures.push(o.hot);
    const geometry=temperatures.map(t=>{
      const l=liquidAt(t),head=available-l.occupied;
      if(head<=0)throw Error('L’expansion ne laisse aucun espace de tête.');
      const z=model==='custom'?o.zCold+(o.zHot-o.zCold)*(o.hot===o.cold?0:(t-o.cold)/(o.hot-o.cold)):1;
      if(model==='pr')pr(o.gas,t);
      return {...l,t,head,z};
    });
    const maxF=Math.max(...geometry.map(s=>s.F));
    const maxVolume=Math.max(0,Math.min(.75*o.vessel-o.internals,(.9*o.vessel-o.internals)/maxF));
    if(o.volume>maxVolume+1e-7 || o.internals+o.volume>.75*o.vessel+1e-7 || Math.max(...geometry.map(s=>s.occupied))+o.internals>.9*o.vessel+1e-7) {
      if(o.direction==='inverse')throw Error('Charge au-delà des fractions volumiques D4-050 du profil : maximum froid '+maxVolume.toFixed(1)+' mL (accessoires déduits).');
      warnings.push('Charge au-delà des fractions volumiques D4-050 du profil; le calcul avant ne valide pas ce chargement.');
    }
    let initialMoles;
    if(o.direction==='forward') {
      const s=geometry[0];
      if(abs<s.vapor)throw Error('Pression froide inférieure à la vapeur : conditions initiales incompatibles.');
      initialMoles=gasMoles(abs-s.vapor,s.head,s.t,model,o.gas,s.z);
    } else {
      // Do not credit reaction consumption when choosing the cold charge.
      // Limit every sampled state, not just the final temperature.
      initialMoles=Math.min(...geometry.map(s=>{
        if(abs<=s.vapor)throw Error('La vapeur seule atteint ou dépasse la limite de pression pendant la chauffe.');
        return gasMoles(abs-s.vapor,s.head,s.t,model,o.gas,s.z);
      }));
      if(o.consumed<0){
        const s=geometry[geometry.length-1];
        initialMoles=Math.min(initialMoles,gasMoles(abs-s.vapor,s.head,s.t,model,o.gas,s.z)+o.consumed);
        if(initialMoles<0)throw Error('La production de gaz supposée dépasse à elle seule le budget de pression final.');
      }
    }
    const state=(s,n)=>{
      const gasPressurePa=gasPressure(n,s.head,s.t,model,o.gas,s.z),total=gasPressurePa+s.vapor;
      return {...s,n,gasPressure:gasPressurePa,total,gauge:total-o.atmosphere,
        Z:n?gasPressurePa*s.head*1e-6/(n*R*(s.t+273.15)):s.z,
        expansion:o.volume?(s.occupied/o.volume-1)*100:0,
        headPercent:s.head/o.vessel*100,grams:gases[o.gas].M===null?null:n*gases[o.gas].M};
    };
    const rows=geometry.map(s=>state(s,initialMoles));
    const peak=rows.reduce((a,b)=>a.total>=b.total?a:b);
    const afterMoles=initialMoles-o.consumed;
    let reaction=null;
    if(o.consumed!==0) {
      if(afterMoles<0)warnings.push('Gaz libre insuffisant pour la consommation supposée. Gaz dissous et alimentation non inclus.');
      else reaction=state(geometry[geometry.length-1],afterMoles);
      if(o.consumed<0)warnings.push('Production de gaz supposée : la courbe sans réaction ne borne pas la pression réelle.');
    }
    if(peak.gauge>1900*6894.757293168+1e-5 || (reaction && reaction.gauge>1900*6894.757293168))warnings.push('Le scénario dépasse 1 900 psi manométriques, plafond du profil Parr inclus.');
    if(rows[0].gauge<0)warnings.push('La solution inverse nécessite une pression froide sous atmosphère : ne pas la lire comme une charge positive au manomètre.');
    warnings.push('Réacteur isolé, température imposée. Exothermie, cinétique, dissolution, fuite, alimentation et gaz résiduels non calculés. Les limites réelles du montage restent à vérifier.');
    return {rows,peak,cold:rows[0],hot:rows[rows.length-1],initialMoles,reaction,maxVolume,model,warnings,options:o};
  }
  return {calculate,gasPressure,gasMoles,gases,R,atmosphere};
})();
if(typeof module!=='undefined')module.exports=ParrHeating;
