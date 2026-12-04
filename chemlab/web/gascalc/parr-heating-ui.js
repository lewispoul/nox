'use strict';
/* GasCalc heating UI */
if(typeof window!=='undefined') (()=>{
  const H=ParrHeating, $h=id=>document.getElementById('heat-'+id);
  const q=id=>document.getElementById('quick-'+id);
  const fmt=x=>new Intl.NumberFormat('fr',{maximumSignificantDigits:4}).format(x);
  let result=null, sources=new Set(), extra=false,pressureOrigin='',pressureExact=null;
  const seriesStyle={total:{stroke:'#19644f',dash:''},vapor:{stroke:'#406e98',dash:'8 5'},limit:{stroke:'#99501d',dash:'3 5'},point:{stroke:'#193d35'}};
  const ns='http://www.w3.org/2000/svg';
  for(const sample of document.querySelectorAll('[data-heat-key]')){
    const key=sample.dataset.heatKey,style=seriesStyle[key],shape=document.createElementNS(ns,key==='point'?'circle':'line');
    const attrs=key==='point'?{cx:24,cy:7,r:5,fill:style.stroke,stroke:'white','stroke-width':2}:{x1:4,x2:44,y1:7,y2:7,stroke:style.stroke,'stroke-width':3,'stroke-dasharray':style.dash};
    for(const [name,value]of Object.entries(attrs))shape.setAttribute(name,String(value));sample.append(shape);
  }
  const units={...VP.units,MPa:1e6};
  for(const unit of Object.keys(units))$h('unit').add(new Option(unit,unit));
  $h('unit').value='psi';
  q('gas').replaceChildren();
  for(const [key,g] of Object.entries(H.gases))q('gas').add(new Option(g.name,key));
  q('gas').value='generic';
  for(const [i,c] of DB.entries())$h('compound').add(new Option(c.name+' · '+c.cas,String(i)));
  $h('compound').value=String(DB.findIndex(c=>c.cas==='7732-18-5'));
  function number(el){
    if(!el.value.trim()||!Number.isFinite(+el.value))throw Error('Renseigner « '+(document.querySelector('label[for="'+el.id+'"]')?.textContent||el.id)+' ».');
    return +el.value;
  }
  const n=id=>number($h(id));
  const displayPressure=p=>p/units[$h('unit').value];
  const basisText=()=>$h('basis').value==='gauge'?'mano':'abs';
  const totalDisplay=s=>$h('basis').value==='gauge'?s.gauge:s.total;
  function vaporFunction(){
    const mode=$h('vapor').value;
    if(mode==='zero'){sources.add('Vapeur négligée par choix explicite');return ()=>0;}
    if(mode==='bank'){
      const c=DB[Number($h('compound').value)];
      const critical={'7732-18-5':647.096,'1333-74-0':33.145,'124-38-9':304.13,'7664-41-7':405.4,'74-85-1':282.35,'7782-44-7':154.581,'7727-37-9':126.192,'7440-37-1':150.687,'630-08-0':132.86,'74-82-8':190.564,'115-07-1':364.21,'10024-97-2':309.52,'7783-06-4':373.1}[c.cas];
      return t=>{
        if(critical && t+273.15>=critical)throw Error('Le constituant vapeur est au-dessus de son point critique : pas de pression saturante.');
        const candidates=[...c.sets].sort((a,b)=>(b.model==='IAPWS-Saturation')-(a.model==='IAPWS-Saturation')||(b.model==='StullTable')-(a.model==='StullTable'));
        for(const s of candidates){try{const p=VP.pressure(s,t+273.15);sources.add(c.name+' : '+(s.provenance?.compilation||s.model));return p;}catch{}}
        if($h('extrapolate').checked)for(const s of candidates){try{
          const estimate=VP.estimate(s,t+273.15,false);extra=extra||estimate.extrapolated;
          sources.add(c.name+' : '+(s.provenance?.compilation||s.model));return estimate.value;
        }catch{}}
        throw Error('Aucune série de vapeur utilisable à '+fmt(t)+' °C. Choisir une autre référence ou autoriser explicitement l’estimation hors plage.');
      };
    }
    const t1=n('t1')+273.15,p1=n('p1')*units[$h('unit').value];
    const dh=mode==='two'?VP.calibrate(t1,p1,n('t2')+273.15,n('p2')*units[$h('unit').value]):n('dh')*1000;
    sources.add('ESTIMATION personnelle : Clausius–Clapeyron, ΔH effective constante = '+fmt(dh/1000)+' kJ/mol');
    return t=>VP.cc(t1,p1,dh,t+273.15,false);
  }
  function addCells(parent,values,header=false){
    const tr=document.createElement('tr');
    values.forEach((value,i)=>{
      const cell=document.createElement(header||i===0?'th':'td');
      if(header||i===0)cell.scope=header?'col':'row';
      cell.textContent=value;tr.append(cell);
    });parent.append(tr);
  }
  function card(label,value){
    const div=document.createElement('div');div.className='heat-card';
    const text=document.createElement('span');text.textContent=label;
    const strong=document.createElement('strong');strong.textContent=value;div.append(text,strong);$h('cards').append(div);
  }
  function equation(label,formula,value){addCells($h('equation-rows'),[label,formula,value]);}
  function draw(){
    if(!result)return;
    const svg=$h('chart'),rows=result.rows;
    for(const child of [...svg.children])if(!['title','desc'].includes(child.localName))child.remove();
    const make=(name,attrs,text)=>{const el=document.createElementNS(ns,name);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,String(v));if(text!==undefined)el.textContent=text;svg.append(el);return el;};
    const minT=rows[0].t,maxT=rows[rows.length-1].t;
    const total=rows.map(s=>displayPressure(totalDisplay(s))),vap=rows.map(s=>displayPressure(s.vapor));
    const limit=result.options.direction==='inverse'?displayPressure(result.options.pressure+(result.options.basis==='gauge'?result.options.atmosphere:0)-($h('basis').value==='gauge'?result.options.atmosphere:0)):null;
    const low=Math.min(0,...total),high=Math.max(1,...total,...vap,limit??0)*1.10;
    const x=t=>66+(t-minT)/(maxT-minT||1)*670,y=p=>248-(p-low)/(high-low)*220;
    for(let i=0;i<=4;i++){
      const p=low+(high-low)*i/4,yy=y(p);
      make('line',{x1:66,x2:736,y1:yy,y2:yy,stroke:'#dce5dc'});
      make('text',{x:58,y:yy+4,'text-anchor':'end','font-size':12,fill:'#193d35'},fmt(p));
      const t=minT+(maxT-minT)*i/4;
      make('text',{x:x(t),y:269,'text-anchor':'middle','font-size':12,fill:'#193d35'},fmt(t));
    }
    make('text',{x:70,y:17,'font-size':12,fill:'#193d35'},$h('unit').value+' · total '+basisText()+' / vapeur abs');
    make('text',{x:402,y:290,'text-anchor':'middle','font-size':12,fill:'#193d35'},'Température (°C)');
    $h('legend-limit').hidden=limit===null;
    $h('legend-total').textContent='Pression totale sans réaction ('+$h('unit').value+' '+basisText()+')';
    $h('legend-vapor').textContent='Pression de vapeur du liquide ('+$h('unit').value+' abs)';
    if(limit!==null)make('line',{x1:66,x2:736,y1:y(limit),y2:y(limit),stroke:seriesStyle.limit.stroke,'stroke-dasharray':seriesStyle.limit.dash});
    for(const [values,style] of [[total,seriesStyle.total],[vap,seriesStyle.vapor]])make('polyline',{points:values.map((p,i)=>x(rows[i].t)+','+y(p)).join(' '),fill:'none',stroke:style.stroke,'stroke-width':3,'stroke-dasharray':style.dash});
    const s=rows[+$h('slider').value];
    make('circle',{cx:x(s.t),cy:y(displayPressure(totalDisplay(s))),r:5,fill:seriesStyle.point.stroke,stroke:'white','stroke-width':2});
  }
  function inspect(){
    if(!result)return;
    const s=result.rows[+$h('slider').value];
    $h('slider-value').textContent=fmt(s.t)+' °C';
    $h('point').textContent=fmt(displayPressure(totalDisplay(s)))+' '+$h('unit').value+' '+basisText()+' · liquide '+fmt(s.occupied)+' mL · tête '+fmt(s.head)+' mL ('+fmt(s.headPercent)+' %) · '+fmt(s.n)+' mol de gaz libre';
    draw();
  }
  function calculate(){
    const answer=q('answer');result=null;$h('results').hidden=true;sources=new Set();extra=false;
    $h('pressure-label').textContent=$h('direction').value==='inverse'?'Limite de pression totale pendant la chauffe':'Pression totale initiale à froid';
    $h('pressure-help').textContent=pressureOrigin||($h('direction').value==='inverse'?'Limite choisie pour le scénario : elle sert à estimer la charge froide. Ce n’est pas la pression initiale.':'Pression totale à froid après ajout du gaz, et non pression de vapeur du liquide. Entre ici ta propre pression.');
    const other=q('liquid').value==='other',dry=q('liquid').value==='dry',vm=$h('vapor').value;
    $h('other-fields').hidden=!other;$h('volume-field').hidden=dry;q('volume').required=!dry;
    $h('z-fields').hidden=$h('model').value!=='custom';
    $h('bank-fields').hidden=vm!=='bank';$h('reference-fields').hidden=!['two','dh'].includes(vm);
    $h('second-point').hidden=vm!=='two';$h('dh-field').hidden=vm!=='dh';
    try{
      const conversion=n('conversion'),substrate=n('substrate');
      if(conversion<0||conversion>100||substrate<0)throw Error('Conversion : 0 à 100 %; quantité de réactif positive ou nulle.');
      const volume=dry?0:number(q('volume'))*(q('unit').value==='L'?1000:1);
      // Keep the previous physical state when rounding its display; a manual
      // pressure edit clears pressureExact and uses the newly entered value.
      const enteredPressure=n('pressure')*units[$h('unit').value];
      result=H.calculate({vessel:n('vessel'),volume,internals:n('internals'),cold:n('cold'),hot:n('hot'),
        liquid:q('liquid').value,gas:q('gas').value,direction:$h('direction').value,
        pressure:pressureExact??enteredPressure,basis:$h('basis').value,atmosphere:n('atmosphere')*1000,
        model:$h('model').value,zCold:$h('model').value==='custom'?n('zcold'):1,zHot:$h('model').value==='custom'?n('zhot'):1,
        expansion:other?n('expansion'):0,vaporAt:other?vaporFunction():undefined,consumed:substrate*n('stoich')*conversion/100});
      if(extra)result.warnings.unshift('EXTRAPOLATION hors du domaine publié : Clausius–Clapeyron à enthalpie constante; aucune incertitude validée.');
      if(other)result.warnings.push('Le corps pur choisi pour la vapeur ne représente pas les activités du mélange. Stabilité, décomposition et azéotropes non vérifiés.');
      const pu=$h('unit').value,bt=basisText(),r=result;
      const p=s=>fmt(displayPressure(totalDisplay(s)))+' '+pu+' '+bt;
      answer.textContent=$h('direction').value==='inverse'?'≈ '+p(r.cold)+' à froid pour ce scénario':'≈ '+p(r.hot)+' à '+fmt(r.hot.t)+' °C pour ce scénario';
      $h('alert').textContent=(extra?'EXTRAPOLATION hors plage. ':'')+'Estimation '+(r.model==='pr'?'Peng–Robinson du gaz pur':r.model==='custom'?'avec Z saisis':'gaz parfait, Z = 1')+'. '+(q('gas').value==='air'?'Air sec : mélange; humidité initiale non incluse. ':'')+(other?'Dilatation et vapeur du mélange à confirmer. ':'')+(Math.abs(r.peak.gauge/units.psi-1900)<.01?'La cible atteint 1 900 psi : aucune marge sur le plafond du profil. ':'')+(r.peak.gauge/units.psi>1900.01?'Dépassement du plafond du profil de 1 900 psi. ':'')+'Le calcul ne valide pas une consigne de charge réelle.';
      $h('defaults').textContent=fmt(n('vessel'))+' mL · '+fmt(n('cold'))+' → '+fmt(n('hot'))+' °C · réacteur isolé · '+H.gases[q('gas').value].name+' · '+(r.model==='pr'?'PR estimé':r.model==='custom'?'Z saisis':'Z = 1');
      $h('cards').replaceChildren();
      card('Pression maximale échantillonnée, sans réaction',p(r.peak)+' à '+fmt(r.peak.t)+' °C');
      card('Inventaire initial du gaz libre',fmt(r.initialMoles)+' mol'+(r.cold.grams===null?'':' · '+fmt(r.cold.grams)+' g'));
      card('Liquide à chaud / expansion nette',fmt(r.hot.occupied)+' mL · '+fmt(r.hot.expansion)+' %');
      card('Espace de tête à chaud',fmt(r.hot.head)+' mL · '+fmt(r.hot.headPercent)+' %');
      $h('reaction').hidden=r.options.consumed===0;
      $h('reaction').textContent=r.reaction?'Après conversion supposée à chaud : '+p(r.reaction)+' · '+fmt(r.reaction.n)+' mol libres restantes. Bilan : nfinal = ninitial − νgaz × nréactif × X.':'Inventaire du gaz libre insuffisant pour la consommation supposée; la pression après conversion n’est pas calculée.';
      $h('head').replaceChildren();$h('rows').replaceChildren();
      addCells($h('head'),['T (°C)','P totale ('+pu+' '+bt+')','P gaz ('+pu+' abs)','P vapeur ('+pu+' abs)','Liquide (mL)','Dilatation (%)','Tête (mL)','Tête (%)','Gaz libre (mol)','Z'],true);
      for(const s of r.rows)addCells($h('rows'),[fmt(s.t),fmt(displayPressure(totalDisplay(s))),fmt(displayPressure(s.gasPressure)),fmt(displayPressure(s.vapor)),fmt(s.occupied),fmt(s.expansion),fmt(s.head),fmt(s.headPercent),fmt(s.n),fmt(s.Z)]);
      $h('source').textContent=(other?[...sources].join(' · '):dry?'Sans liquide : aucune vapeur ajoutée.':'Eau : IAPWS SR1-86(1992), bilan de masse liquide + vapeur.')+(extra?' · EXTRAPOLÉ.':'')+' Les pressions partielles sont absolues; le total suit la base choisie.';
      $h('warnings').replaceChildren();for(const warning of r.warnings){const li=document.createElement('li');li.textContent=warning;$h('warnings').append(li);}
      $h('equation-rows').replaceChildren();
      equation('Température et unités','T/K = t/°C + 273,15; Pabs = Pmano + Patm',fmt(r.hot.t+273.15)+' K; Patm = '+fmt(r.options.atmosphere/1000)+' kPa abs');
      equation('Espace de tête','Vtête = Vréacteur − Vaccessoires − Vliquide',fmt(r.cold.head)+' → '+fmt(r.hot.head)+' mL');
      if(q('liquid').value==='water'){
        equation('Masse d’eau totale conservée','meau = ρl,f Vl,f + ρv,f Vtête,f',fmt(r.cold.waterMass*1000)+' g');
        equation('Liquide restant à chaque T','Vl(T) = [meau − ρv(T)(Vr − Vaccessoires)] / [ρl(T) − ρv(T)]',fmt(r.hot.occupied)+' mL à chaud');
        equation('Densités eau à chaud','ρl(T), ρv(T) : corrélations IAPWS de saturation',fmt(r.hot.density)+' / '+fmt(r.hot.vaporDensity)+' kg/m³');
      }else equation('Expansion du liquide','Vl(T) ≈ Vl,f [1 + (Fh − 1)(T − Tf)/(Th − Tf)]',fmt(r.hot.occupied)+' mL; hypothèse linéaire');
      equation('Pression totale','Ptot,abs ≈ Pgaz + Pvapeur; Ptot,mano = Ptot,abs − Patm',p(r.hot));
      equation('Inventaire gazeux','n = Pgaz Vtête / (ZRT), ou inversion PR',fmt(r.initialMoles)+' mol');
      equation('Modèle du gaz',r.model==='pr'?'Peng–Robinson du gaz pur (équation ci-dessous)':'Pgaz = nZRT / Vtête; '+(r.model==='custom'?'Z(T) interpolé entre les deux valeurs saisies':'Z = 1'), 'Z froid / chaud : '+fmt(r.cold.Z)+' / '+fmt(r.hot.Z));
      equation('Charge inverse','ninitial = minT ninverse(Plimite,abs − Pvapeur(T), Vtête(T), T); production finale déclarée incluse, consommation non créditée',fmt(displayPressure(totalDisplay(r.cold)))+' '+pu+' '+bt+' à froid');
      equation('Charge volumique D4-050','Vl,f,max = min(0,75 Vr − Vacc ; (0,9 Vr − Vacc)/Fmax); eau : F conservateur = ρl,f/ρl(T)',fmt(r.maxVolume)+' mL à froid');
      equation('Bilan chimique optionnel','Δngaz = νgaz nréactif X; nfinal = ninitial − Δngaz',fmt(r.options.consumed)+' mol consommées nettes (négatif si produites)');
      equation('Ce qui reste inconnu','nlibre = nchargé + najouté − nconsommé + nproduit − ndissous − névacué','Gaz dissous, débit et cinétique non calculés');
      $h('results').hidden=false;$h('slider').max=String(r.rows.length-1);$h('slider').value=String(r.rows.length-1);inspect();
    }catch(error){result=null;answer.textContent=error.message;$h('defaults').textContent='Corriger les données pour recalculer. Aucun résultat précédent n’est conservé.';}
  }
  let previousUnit='psi',previousBasis='gauge',previousVolumeUnit='mL';
  $h('unit').addEventListener('change',()=>{
    if($h('pressure').value.trim()){
      pressureExact=pressureExact??+$h('pressure').value*units[previousUnit];
      $h('pressure').value=String(Number((pressureExact/units[$h('unit').value]).toPrecision(4)));
    }
    for(const id of ['p1','p2'])if($h(id).value.trim())$h(id).value=String(+$h(id).value*units[previousUnit]/units[$h('unit').value]);
    previousUnit=$h('unit').value;calculate();
  });
  $h('basis').addEventListener('change',()=>{
    const atm=+$h('atmosphere').value*1000;
    if($h('pressure').value.trim()){
      pressureExact=(pressureExact??+$h('pressure').value*units[$h('unit').value])+(previousBasis==='gauge'?atm:-atm);
      $h('pressure').value=String(Number((pressureExact/units[$h('unit').value]).toPrecision(4)));
    }
    previousBasis=$h('basis').value;calculate();
  });
  q('unit').addEventListener('change',()=>{
    if(q('volume').value.trim())q('volume').value=String(+q('volume').value*(previousVolumeUnit==='L'?1000:1)/(q('unit').value==='L'?1000:1));
    previousVolumeUnit=q('unit').value;calculate();
  });
  $h('direction').addEventListener('change',()=>{
    // Preserve the last scenario when reversing the calculation direction.
    pressureOrigin='';
    if(result){
      const forward=$h('direction').value==='forward',s=forward?result.cold:result.peak;
      const limit=fmt(displayPressure(result.options.pressure+(result.options.basis==='gauge'?result.options.atmosphere:0)-($h('basis').value==='gauge'?result.options.atmosphere:0)));
      pressureOrigin=forward?'Pression initiale maximale estimée à froid pour respecter la cible de '+limit+' '+$h('unit').value+' '+basisText()+' pendant la chauffe jusqu’à '+fmt(result.hot.t)+' °C, dans le scénario précédent. Il s’agit de la pression totale après ajout du gaz, pas de la pression de vapeur du liquide. Tu peux la modifier.':'Limite reprise du pic estimé du calcul précédent. Tu peux la remplacer par ta propre limite.';
      pressureExact=totalDisplay(s);
      $h('pressure').value=String(Number(displayPressure(totalDisplay(s)).toPrecision(4)));
    }
    calculate();
  });
  $h('pressure').addEventListener('input',()=>{pressureOrigin='';pressureExact=null;});
  $h('example').onclick=()=>{
    pressureOrigin='';pressureExact=null;
    $h('unit').value='psi';previousUnit='psi';$h('basis').value='gauge';previousBasis='gauge';q('unit').value='mL';previousVolumeUnit='mL';
    for(const [id,value]of Object.entries({direction:'inverse',pressure:1900,hot:325,cold:25,vessel:2000,internals:0,atmosphere:101.325,model:'auto',substrate:0,conversion:100,stoich:1,p1:14.6959488,p2:2.8937353}))$h(id).value=String(value);
    q('gas').value='generic';q('liquid').value='water';q('volume').value='500';calculate();
  };
  $h('form').onsubmit=e=>{e.preventDefault();calculate();};
  const special=new Set(['heat-unit','heat-basis','heat-direction','quick-unit']);
  for(const input of $h('form').querySelectorAll('input,select'))if(!special.has(input.id)){
    input.addEventListener(input.tagName==='SELECT'||input.type==='checkbox'?'change':'input',calculate);
  }
  $h('slider').oninput=inspect;
  $h('csv').onclick=()=>{
    if(!result)return;
    const pu=$h('unit').value,bt=basisText(),r=result;
    const data=[['GasCalc','réacteur isolé; chauffe sans réaction'],['Gaz',H.gases[r.options.gas].name],['Modèle gaz',r.model],['Source liquide', $h('source').textContent],['Accessoires mL',r.options.internals],['Consommation finale supposée mol',r.options.consumed],['Pression après conversion '+pu+' '+bt,r.reaction?displayPressure(totalDisplay(r.reaction)):'non calculée'],
      ['T degC','Ptot '+pu+' '+bt,'Pgaz '+pu+' abs','Pvap '+pu+' abs','Liquide mL','Expansion %','Tete mL','Tete %','Gaz libre mol','Z'],
      ...r.rows.map(s=>[s.t,displayPressure(totalDisplay(s)),displayPressure(s.gasPressure),displayPressure(s.vapor),s.occupied,s.expansion,s.head,s.headPercent,s.n,s.Z]),
      ...r.warnings.map(w=>['Hypothèse / limite',w])];
    const text='\uFEFF'+data.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(';')).join('\r\n');
    const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');
    link.href=url;link.download='GasCalc-chauffe.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const download=new URL(window.location.href);download.hash='';download.search='';$h('download').href=download.href;
  if(window.location.protocol==='file:'){
    $h('download').parentElement.textContent='Tu utilises déjà le fichier autonome : transmets ce fichier HTML, ou le ZIP avec ses mentions de licence. Aucun téléchargement supplémentaire n’est nécessaire.';
  }
  // Standalone/static copies have no NOx home or personal-PDF backend.
  if(window.location.protocol==='file:'||!window.location.pathname.startsWith('/ui/')){
    for(const link of document.querySelectorAll('a[href="/ui/"]')){if(link.closest('header')){link.href='#parr';link.setAttribute('aria-label','Aller au calcul du réacteur');}else link.hidden=true;}
    document.getElementById('stull-page-link').addEventListener('click',event=>{
      if(new URL(event.currentTarget.href,window.location.href).pathname.includes('/references/')){
        event.preventDefault();document.getElementById('stull-raw').textContent+='\nLe PDF Stull personnel nécessite le serveur NOx configuré; il n’est pas inclus dans le fichier partagé.';
      }
    });
  }
  calculate();
})();
