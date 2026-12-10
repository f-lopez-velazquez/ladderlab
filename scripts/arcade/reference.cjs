// Build/test only. Never shipped to the browser or student projects.
const A=require('../../public/arcade-model');
const G=require('../../public/ladder-geometry');
const {reference:course}=require('./legacy/reference-practice.cjs');
const addr=n=>`%M${Math.floor(n/8)}.${n%8}`;
const and=(...xs)=>xs.reduce((a,b)=>a.flatMap(t=>b.map(u=>[...t,...u])),[[]]);
const lit=a=>[[a]],or=(...xs)=>xs.flat();
function reference(kind){
  if(kind==='reflex')return course(11);
  if(kind==='simon')return course(12);
  if(kind==='horses')return JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname,'../../private/carrera-cuatro-caballos.ladder')));
  const p=A.make(kind);let seq=0;
  const rule=(terms,out,type='bobina',extra={})=>{
    const r={id:`demo-r${seq++}`,elementos:[],ramaParalela:[],connections:[]};
    const q={id:r.id+'q',tipo:type,direccion:out,presetMs:1000,presetCount:12,resetAddress:'',x:1000,y:0,...extra};
    if(!terms.length)terms=[['%M15.7']];
    terms.forEach((term,j)=>{let prev='L';term.forEach((a,i)=>{const e={id:r.id+'b'+j+'n'+i,tipo:a[0]==='!'?'contacto_nc':'contacto_no',direccion:a.replace(/^!/,''),x:80+i*100,y:j*85};r.elementos.push(e);r.connections.push({from:prev,to:e.id});prev=e.id;});r.connections.push({from:prev,to:q.id});});
    r.elementos.push(q);r.connections.push({from:q.id,to:'R'});p.rungs.push(r);
  };
  const coil=(out,...terms)=>rule(terms,out);
  const timer=(out,terms,ms,tof=false)=>rule(terms,out,tof?'temporizador_tof':'temporizador_ton',{presetMs:ms});
  const by=label=>{const o=p.plant.find(o=>o.label===label);if(!o)throw Error('Missing '+label);return o;};
  const reset=by('Reiniciar').address,start=by('Iniciar').address,run=addr(0);
  const pads=p.plant.filter(o=>['game_pad','game_cell'].includes(o.type)&&!['Iniciar','Reiniciar'].includes(o.label));
  const edge=i=>addr(100+i),prev=i=>addr(112+i);
  pads.forEach((o,i)=>coil(edge(i),[o.address,'!'+prev(i)]));
  coil(run,[start,'!'+reset],[run,'!'+reset]);
  const multiple=[];pads.forEach((o,i)=>pads.slice(i+1).forEach(b=>multiple.push([o.address,b.address])));rule(multiple,addr(99));
  if(kind==='race'){
    const tracks=p.plant.filter(o=>o.type==='game_track'),win=i=>addr(1+i);
    tracks.forEach((o,i)=>coil(win(i),[run,o.highAddress,'!'+win(1-i)],[run,win(i)]));
    tracks.forEach((o,i)=>{coil(o.address,[run,pads[i].address,'!'+win(0),'!'+win(1)]);coil(o.reverseAddress,[reset]);coil(pads[i].lightAddress,[o.address]);});
    coil(by('Bandera de llegada').address,[win(0)],[win(1)]);
  }
  if(kind==='gato'){
    const turn=addr(1),accepted=addr(2),done=addr(3),take=i=>addr(24+i),victory=by('Victoria').address;
    pads.forEach((o,i)=>coil(take(i),[run,edge(i),'!'+o.xAddress,'!'+o.oAddress,'!'+done,'!'+addr(99)]));
    pads.forEach((o,i)=>{
      coil(o.xAddress,[run,o.xAddress],[run,take(i),'!'+turn]);
      coil(o.oAddress,[run,o.oAddress],[run,take(i),turn]);
    });
    const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    rule(lines.flatMap(line=>['xAddress','oAddress'].map(k=>line.map(i=>pads[i][k]))),victory);
    pads.forEach((o,i)=>coil(addr(48+i),[o.xAddress],[o.oAddress]));
    rule(or(lit(victory),[pads.map((o,i)=>addr(48+i))]),done);
    rule(pads.map((o,i)=>[take(i)]),accepted);
    coil(turn,[run,turn,'!'+accepted],[run,'!'+turn,accepted]);
    coil(by('Turno X').address,[run,'!'+turn,'!'+done]);coil(by('Turno O').address,[run,turn,'!'+done]);
  }
  if(kind==='targets'){
    const hit=i=>addr(16+i),error=by('Tiempo agotado').address,success=by('Acierto').address;
    pads.forEach((o,i)=>timer(`T1.${i}`,lit(run),(i+1)*2000));
    pads.forEach((o,i)=>coil(o.lightAddress,[run,...(i?[`T1.${i-1}`]:[]),`!T1.${i}`,'!'+error,'!'+success]));
    pads.forEach((o,i)=>coil(hit(i),[run,o.lightAddress,edge(i),'!'+addr(99)],[run,hit(i)]));
    rule(or([[run,error]],...pads.map((o,i)=>[[run,`T1.${i}`,'!'+hit(i)]])),error);
    coil(success,[run,...pads.map((o,i)=>hit(i))]);
  }
  if(kind==='memory'){
    const selected=i=>addr(16+i),matched=i=>addr(24+i),two=addr(1),pair=addr(2),pairs=[[0,5],[1,3],[2,4]];
    const twos=[];pads.forEach((o,i)=>pads.slice(i+1).forEach((b,k)=>twos.push([selected(i),selected(i+1+k)])));rule(twos,two);
    timer('T1.0',lit(two),1200);
    pads.forEach((o,i)=>coil(selected(i),[run,selected(i),'!T1.0'],[run,edge(i),'!'+two,'!'+matched(i),'!T1.0','!'+addr(99)]));
    rule(pairs.map(([a,b])=>[selected(a),selected(b)]),pair);
    pairs.forEach(([a,b])=>{for(const i of [a,b])coil(matched(i),[run,matched(i)],[run,selected(a),selected(b)]);});
    pads.forEach((o,i)=>coil(o.lightAddress,[selected(i)],[matched(i)]));
    coil(by('Pareja correcta').address,[run,pair]);coil(by('Intenta de nuevo').address,[run,two,'!'+pair]);
  }
  function machine(count,transitions){
    const state=i=>addr(16+i),next=i=>addr(40+i),exit=i=>addr(64+i);
    for(let i=0;i<count;i++)rule(transitions.filter(t=>t.from===i).flatMap(t=>t.terms),exit(i));
    for(let i=0;i<count;i++)rule(and(lit('!'+reset),or([[state(i),'!'+exit(i)]],...transitions.filter(t=>t.to===i).map(t=>t.terms))),next(i));
    for(let i=0;i<count;i++)coil(state(i),[next(i)]);
    return state;
  }
  if(kind==='vault'){
    const state=i=>addr(16+i),tr=[{to:0,terms:[[start,...Array.from({length:5},(_,i)=>'!'+state(i))]]}];
    timer('T1.0',lit(state(4)),1000);
    for(let i=0;i<4;i++){
      tr.push({from:i,to:i+1,terms:[[state(i),edge(i),'!'+addr(99)]]});
      tr.push({from:i,terms:and(lit(state(i)),or(lit(addr(99)),...pads.map((o,j)=>j!==i?lit(edge(j)):[])))});
    }
    tr.push({from:4,terms:[[state(4),'T1.0']]});machine(5,tr);
    timer('T1.1',lit(state(4)),4000,true);coil(by('Abrir cámara').address,['T1.1','!'+reset]);
    for(let i=0;i<4;i++)rule([i+1,i+2,i+3,i+4].filter(j=>j<=4).map(j=>[state(j)]),by(`Paso ${i+1}`).address);
    pads.forEach(o=>coil(o.lightAddress,[o.address]));
  }
  if(kind==='reactor'){
    const state=i=>addr(16+i),tr=[{to:0,terms:[[start,...Array.from({length:7},(_,i)=>'!'+state(i))]]}];
    for(let i=0;i<4;i++){
      timer(`T1.${i}`,lit(state(i)),2000);
      tr.push({from:i,to:i+1,terms:[[state(i),edge(i),'!'+addr(99),`!T1.${i}`]]});
      tr.push({from:i,to:6,terms:and(lit(state(i)),or(lit(`T1.${i}`),lit(addr(99)),...pads.map((o,j)=>j!==i?lit(edge(j)):[])))});
    }
    coil(addr(90),[start],[reset]);
    rule([[state(4),edge(0),'!'+addr(99)]],'C0','contador_ctu',{presetCount:12,resetAddress:addr(90)});
    tr.push({from:4,to:5,terms:[[state(4),'C0']]});
    tr.push({from:4,to:6,terms:and(lit(state(4)),or(lit(addr(99)),...pads.slice(1).map((o,j)=>lit(edge(j+1)))))});
    machine(7,tr);
    pads.forEach((o,i)=>rule(or(lit(state(i)),i===0?lit(state(4)):[]),o.lightAddress));
    coil(by('FRENESÍ').address,[state(4)]);coil(by('REACTOR ESTABLE').address,[state(5)]);coil(by('PULSO INCORRECTO').address,[state(6)]);
  }
  pads.forEach((o,i)=>coil(prev(i),[o.address]));
  p.rungs=[G.continuous(p.rungs)];
  return p;
}
module.exports={reference};
