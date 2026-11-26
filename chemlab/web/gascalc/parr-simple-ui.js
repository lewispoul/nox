'use strict';
if (typeof window !== 'undefined') (() => {
  const el = id => document.getElementById('plan-'+id), E=ParrEstimate;
  const pressure=VP.units, volume={mL:1,L:1000};
  const fmt=x=>new Intl.NumberFormat('fr',{maximumSignificantDigits:6}).format(x);
  const gasData={generic:['Gaz générique (Z = 1)',null],N2:['Azote (N₂)',28.0134],H2:['Hydrogène (H₂)',2.01588],Ar:['Argon (Ar)',39.948],CO2:['Dioxyde de carbone (CO₂)',44.0095],NH3:['Ammoniac (NH₃)',17.0305],O2:['Oxygène (O₂)',31.9988],CO:['Monoxyde de carbone (CO)',28.0101],CH4:['Méthane (CH₄)',16.0425],C2H4:['Éthylène (C₂H₄)',28.0532],C3H6:['Propylène (C₃H₆)',42.0797],N2O:['Protoxyde d’azote (N₂O)',44.0128],H2S:['Sulfure d’hydrogène (H₂S)',34.0809]};
  const quickVolume=document.getElementById('quick-volume'),quickUnit=document.getElementById('quick-unit');
  const quickGas=document.getElementById('quick-gas'),quickLiquid=document.getElementById('quick-liquid');
  for(const [key,[name]] of Object.entries(gasData))quickGas.add(new Option(name,key));
  quickGas.value='generic';
  const quickOutput=document.getElementById('quick-answer');
  document.getElementById('quick-form').onsubmit=event=>{event.preventDefault();quick();};
  function quick(){
    quickOutput.replaceChildren();
    try{
      if(!quickVolume.value.trim())throw Error('Entre simplement la quantité chargée en mL ou L.');
      const V=Number(quickVolume.value)*(quickUnit.value==='L'?1000:1),isWater=quickLiquid.value==='water';
      const cold=25,hot=325,vaporCold=isWater?E.water(cold).pressure:0,vaporHot=isWater?E.water(hot).pressure:0;
      const factors=isWater?[E.waterExpansionForCharge(cold,hot,2000,V)]:[1.1,1.2,1.3];
      const cases=factors.map(F=>({F,r:E.charge({vessel:2000,volume:V,F,cold,hot,
        target:(1900+14.696)*pressure.psi,atmosphere:14.696*pressure.psi,
        vaporCold,vaporHot,reserve:0,zCold:1,zHot:1,residual:0})}));
      const middle=cases[isWater?0:1].r,[gasName,mass]=gasData[quickGas.value];
      const headline=document.createElement('p');headline.className='quick-number';
      headline.textContent='≈ '+Math.round(middle.gauge/pressure.psi)+' psi à froid';quickOutput.append(headline);
      const amount=document.createElement('p');amount.textContent='Inventaire du gaz libre : '+middle.moles.toFixed(2).replace('.',',')+' mol'+(mass?' · '+(middle.moles*mass).toFixed(1).replace('.',',')+' g de '+gasName:'')+'.';quickOutput.append(amount);
      const table=document.createElement('table');
      const heading=document.createElement('tr');for(const label of ['Dilatation du liquide','Pression totale à froid','Volume occupé à chaud']){const th=document.createElement('th');th.textContent=label;heading.append(th);}table.append(heading);
      for(const {F,r} of cases){const tr=document.createElement('tr');for(const text of ['+'+((F-1)*100).toFixed(1).replace('.',',')+' %',Math.round(r.gauge/pressure.psi)+' psi mano',Math.round(r.occupied)+' mL']){const td=document.createElement('td');td.textContent=text;tr.append(td);}table.append(tr);}quickOutput.append(table);
      const source=document.createElement('p');source.textContent=isWater?'Eau : densité et vapeur IAPWS à saturation. À 325 °C, vapeur ≈ '+Math.round(vaporHot/pressure.psi)+' psi absolus; cette contribution est déduite du budget de pression du gaz.':'Autre liquide : scénarios +10/+20/+30 % et vapeur négligée; aucune propriété mesurée du liquide n’est présumée.';quickOutput.append(source);
      const note=document.createElement('p');note.textContent='Modèle gaz parfait Z = 1, sans gaz résiduel initial. Consommation, dissolution, gaz produits et exothermie non calculés. Ordre de grandeur du bilan physique, pas une consigne de charge validée.';quickOutput.append(note);
    }catch(error){quickOutput.textContent=error.message;}
  }
  quickVolume.addEventListener('input',()=>{if(quickVolume.value.trim())quick();else quickOutput.textContent='Entre une quantité de liquide.';});
  for(const input of [quickVolume,quickUnit,quickGas,quickLiquid])input.addEventListener('change',()=>{if(quickVolume.value.trim())quick();});
  document.getElementById('quick-refine').onclick=()=>{
    const panel=document.getElementById('parr-refine');panel.open=true;
    el('example').onclick();el('volume').value=Number(quickVolume.value)*(quickUnit.value==='L'?1000:1);
    el('expansion').value=quickLiquid.value==='water'?'water':'factor';el('factor').value=1.2;
    el('vapor').value=quickLiquid.value==='water'?'bank':'zero';
    if(quickLiquid.value==='water'){chem=DB.find(c=>c.cas==='7732-18-5');select();}
    el('notice').textContent='Mode rapide repris. Modifier les données ou les hypothèses ci-dessous.';render();
    panel.scrollIntoView({block:'start',behavior:'smooth'});
  };
  function n(id) {const x=el(id).value;if(!x.trim()||!Number.isFinite(+x))throw Error('Renseigner « '+el(id).getAttribute('aria-label')+' ».');return +x;}
  function options(id,units,initial,fields) {
    const select=el(id);for(const key of Object.keys(units))select.add(new Option(key,key));select.value=initial;
    let previous=initial;select.onchange=()=>{for(const field of fields)if(el(field).value.trim())el(field).value=+(+el(field).value*units[previous]/units[select.value]).toPrecision(12);previous=select.value;render();};
  }
  options('pu',pressure,'psi',['target','rating','disk','reserve','atmosphere']);
  options('vu',volume,'mL',['vessel','volume']);
  options('refunit',pressure,'bar',['p1','p2','manualCold','manualHot']);
  const savedKey='nox.gascalc.personal-vapor-v1';let saved=[];
  try{saved=JSON.parse(localStorage.getItem(savedKey)||'[]');if(!Array.isArray(saved))saved=[];}catch{}
  function personalList(){el('personal').replaceChildren(new Option('Choisir une référence personnelle',''));saved.forEach((s,i)=>el('personal').add(new Option(s.name,i)));}
  personalList();
  function reference() {
    const T=n('t1')+273.15,P=n('p1')*pressure[el('refunit').value];
    const H=el('vapor').value==='two'?VP.calibrate(T,P,n('t2')+273.15,n('p2')*pressure[el('refunit').value]):n('dh')*1000;
    VP.cc(T,P,H,T,false);return {T,P,H,name:el('name').value.trim()};
  }
  el('save').onclick=()=>{try{const s=reference();if(!s.name)throw Error('Nommer la référence personnelle.');saved.push(s);localStorage.setItem(savedKey,JSON.stringify(saved));personalList();el('notice').textContent='Référence personnelle enregistrée sur ce navigateur, distincte des données publiées.';}catch(e){el('notice').textContent=e.message;}};
  el('personal').onchange=()=>{const s=saved[el('personal').value];if(!s)return;el('vapor').value='dh';el('name').value=s.name;el('t1').value=s.T-273.15;el('p1').value=s.P/pressure[el('refunit').value];el('dh').value=s.H/1000;render();};
  el('example').onclick=()=>{
    el('vu').value='mL';el('pu').value='psi'; // Keep conversion handlers coherent.
    el('vu').onchange();el('pu').onchange();
    for(const [id,x] of Object.entries({vessel:2000,volume:500,cold:25,hot:325,target:1900,beta:.0007,atmosphere:14.696,reserve:0}))el(id).value=x;
    el('expansion').value='water';el('vapor').value='bank';el('zmode').value='ideal';chem=DB.find(c=>c.cas==='7732-18-5');select();
    el('notice').textContent='Exemple de référence : 500 mL d’eau pure, gaz générique, propriétés IAPWS; Z = 1 reste une approximation pour le gaz.';render();
  };
  function render(){
    const mode=el('expansion').value,vm=el('vapor').value;
    for(const [id,show] of [['beta-fields',mode==='beta'],['density-fields',mode==='density'],['factor-fields',mode==='factor'],['water-note',mode==='water'],['reference-fields',['dh','two'].includes(vm)],['second-point',vm==='two'],['manual-fields',vm==='manual'],['z-fields',el('zmode').value==='custom']])el(id).hidden=!show;
    el('rows').replaceChildren();el('answer').textContent='';
    const pu=el('pu').value,ps=pressure[pu],vs=volume[el('vu').value];
    const row=(name,equation,value)=>{const tr=document.createElement('tr');for(const text of [name,equation,value]){const td=document.createElement('td');td.textContent=text;tr.append(td);}el('rows').append(tr);};
    try{
      const cold=n('cold'),hot=n('hot');
      const F=E.expansion(mode,cold,hot,mode==='beta'?n('beta'):mode==='density'?n('rhoCold'):mode==='factor'?n('factor'):0,mode==='density'?n('rhoHot'):0);
      const vessel=n('vessel')*vs,V=n('volume')*vs,atmosphere=n('atmosphere')*ps;
      row('Dilatation','F = ρf/ρh ou 1 + β(Th − Tf)',fmt(F));
      row('Volume à chaud','Vh = Vf × F',fmt(V*F/vs)+' '+el('vu').value);
      row('Charge volumique maximale D4-050','Vf,max = min(0,75 Vr ; 0,9 Vr / F)',fmt(Math.min(.75*vessel,.9*vessel/F)/vs)+' '+el('vu').value);
      let vaporCold,vaporHot,method;
      if(vm==='unknown')throw Error('Choisir une méthode pour la vapeur de l’huile/du solvant. Zéro doit être un choix explicite.');
      if(vm==='zero'){vaporCold=vaporHot=0;method='Vapeur négligée : hypothèse choisie, à justifier pour l’huile.';}
      else if(vm==='manual'){vaporCold=n('manualCold')*pressure[el('refunit').value];vaporHot=n('manualHot')*pressure[el('refunit').value];method='Pressions de vapeur saisies';}
      else if(vm==='bank'){
        if(chem.cas==='7732-18-5'){vaporCold=E.water(cold).pressure;vaporHot=E.water(hot).pressure;method='Eau pure : IAPWS SR1-86(1992), pas une propriété de l’huile.';}
        else {
          const critical={'1333-74-0':33.15,'124-38-9':304.13,'7664-41-7':405.4,'74-85-1':282.35,'7782-44-7':154.58,'7727-37-9':126.19,'7440-37-1':150.69,'630-08-0':132.86,'74-82-8':190.56,'115-07-1':364.21,'10024-97-2':309.52,'7783-06-4':373.1}[chem.cas];
          if(critical && Math.max(cold,hot)+273.15>=critical)throw Error('Au-dessus du point critique du composé sélectionné : pas de pression de vapeur saturante. Choisir la charge liquide, pas le gaz H₂.');
          const candidates=[...chem.sets].sort((a,b)=>(b.model==='StullTable')-(a.model==='StullTable'));
          const at=c=>{for(const set of candidates){try{return {p:VP.pressure(set,c+273.15),set,extra:false};}catch{}}
            if(el('extrapolate').checked){for(const set of candidates){try{return {p:VP.estimate(set,c+273.15,false).value,set,extra:true};}catch{}}}
            throw Error('Aucune série utilisable à cette température : autoriser une extrapolation ou saisir ΔH/deux points.');};
          const a=at(cold),b=at(hot);vaporCold=a.p;vaporHot=b.p;
          method=chem.name+' · '+a.set.provenance.compilation+' / '+b.set.provenance.compilation+((a.extra||b.extra)?' · EXTRAPOLÉ, ΔH constante':' · dans les domaines publiés');
        }
      }else{const s=reference();vaporCold=VP.cc(s.T,s.P,s.H,cold+273.15,false);vaporHot=VP.cc(s.T,s.P,s.H,hot+273.15,false);method='ESTIMATION personnelle, ΔH effective constante = '+fmt(s.H/1000)+' kJ/mol';}
      row('Vapeur à froid / à chaud','ln(P/P₁) = ΔH/R × (1/T₁ − 1/T), si estimation',fmt(vaporCold/ps)+' / '+fmt(vaporHot/ps)+' '+pu+' absolus');
      row('Source vapeur','Tables Stull / corrélations / référence personnelle',method);
      const target=n('target')*ps+(el('basis').value==='gauge'?atmosphere:0);
      const cap=1900*pressure.psi+atmosphere;
      if(target>cap+1e-5)throw Error('La cible dépasse le profil de 1 900 psi manométriques.');
      const zCold=el('zmode').value==='ideal'?1:n('zc'),zHot=el('zmode').value==='ideal'?1:n('zh');
      const r=E.charge({vessel,volume:V,F,cold,hot,target,atmosphere,vaporCold,vaporHot,reserve:n('reserve')*ps,zCold,zHot,residual:0});
      row('Espace de tête froid / chaud','Vgaz = Vr − Voccupé',fmt(r.headCold/vs)+' / '+fmt(r.headHot/vs)+' '+el('vu').value);
      row('Pression du gaz à froid, absolue','Pgaz,f = (Pcible,abs − Pvap,h − Préserve) × Vgaz,h/Vgaz,f × Tf/Th × Zf/Zh',fmt(r.coldGas/ps)+' '+pu+' abs');
      row('Pression totale à froid, manométrique','Pf,mano = Pgaz,f + Pvap,f − Patm',fmt(r.gauge/ps)+' '+pu+' mano');
      row('Inventaire initial du gaz libre','n = Pgaz,f Vgaz,f / (Zf R Tf) ; m = n × M du gaz',fmt(r.moles)+' mol'+(gasData[quickGas.value][1]?' · '+fmt(r.moles*gasData[quickGas.value][1])+' g':''));
      let limits='Limites du montage non renseignées : scénario de calcul, pas une consigne de charge.';
      if(el('rating').value.trim()&&el('disk').value.trim()){
        const ceiling=Math.min(1900*pressure.psi,n('rating')*ps,n('disk')*ps-100*pressure.psi);
        if(target-atmosphere>ceiling+1e-5 || r.gauge>ceiling+1e-5)throw Error('La cible chaude ou froide dépasse le minimum du profil, du montage et du disque moins 100 psi.');
        limits='Limites saisies respectées par ce calcul. Ce calcul ne garantit pas la pression réelle.';
      }
      el('answer').textContent='Scénario estimé : '+fmt(r.gauge/ps)+' '+pu+' manométriques à froid · '+fmt(r.moles)+' mol de gaz. '+limits;
      if(el('zmode').value==='ideal')el('answer').textContent+=' Gaz parfait Z=1 : approximation, notamment à haute pression.';
    }catch(e){el('answer').textContent=e.message;}
  }
  for(const input of document.querySelectorAll('#parr-simple input'))input.addEventListener('input',render);
  for(const select of document.querySelectorAll('#parr-simple select'))if(!select.onchange)select.addEventListener('change',render);
  const oldSelect=select;select=()=>{oldSelect();render();};
  const oldModel=$('model').onchange;$('model').onchange=()=>{oldModel();render();};
  el('water-table').replaceChildren();for(const [t,F,p] of E.waterTable){const tr=document.createElement('tr');for(const x of [t,F,p===null?'—':p]){const td=document.createElement('td');td.textContent=x;tr.append(td);}el('water-table').append(tr);}
  render();
})();
