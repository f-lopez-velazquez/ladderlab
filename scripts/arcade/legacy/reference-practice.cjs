/* PRIVATE verification fixtures. This directory is never published or included in student downloads. */
const {make}=require('./starters-practice.cjs');
const G=require('../../../public/ladder-geometry');
const addr=(byte,n)=>`%M${byte+Math.floor(n/8)}.${n%8}`;
const lit=a=>[[a]], or=(...xs)=>xs.flat(), and=(...xs)=>xs.reduce((a,b)=>a.flatMap(t=>b.map(u=>[...t,...u])),[[]]);
function reference(n){
 const p=make(n);let seq=0;
 const rule=(terms,out,type='bobina',ms=0)=>{const r={id:`r${seq++}`,elementos:[],ramaParalela:[],connections:[]};const q={id:r.id+'q',tipo:type,direccion:out,presetMs:ms,tag:out,x:900,y:0};terms.forEach((term,j)=>{let prev='L';term.forEach((a,i)=>{const e={id:r.id+'b'+j+'n'+i,tipo:a.startsWith('!')?'contacto_nc':'contacto_no',direccion:a.replace(/^!/,''),tag:a,x:80+i*120,y:j*85};r.elementos.push(e);r.connections.push({from:prev,to:e.id});prev=e.id;});r.connections.push({from:prev,to:q.id});});r.elementos.push(q);r.connections.push({from:q.id,to:'R'});p.rungs.push(r);};
 const coil=(out,...terms)=>rule(terms,out);
 const timer=(out,condition,ms,tof=false)=>rule(condition,out,tof?'temporizador_tof':'temporizador_ton',ms);
 if(n===1){coil('%Q0.0',['%I0.1','%I0.0'],['%I0.1','%Q0.0']);coil('%Q0.1',['%Q0.0']);}
 if(n===2){coil('%Q0.0',['%I0.0','!%I0.1']);coil('%Q0.1',['%I0.1','!%I0.0']);coil('%Q0.2',['%I0.0','%I0.1']);}
 if(n===3){coil('%Q0.0',['%I0.0','!%I0.1']);coil('%Q0.1',['%Q0.0']);}
 if(n===4){timer('T1.0',lit('%I0.0'),3000);coil('%Q0.0',['T1.0']);coil('%Q0.1',['%I0.0','!T1.0']);}
 if(n===5){timer('T1.0',lit('%I0.0'),4000,true);coil('%Q0.0',['T1.0']);coil('%Q0.1',['%I0.0']);}
 if(n===6){coil('%Q0.0',['%I0.0','!%I0.1','!%I0.3','!%I0.2'],['%I0.0','!%I0.1','!%I0.3','%Q0.0']);coil('%Q0.1',['%I0.1']);}
 if(n===7){
  coil('%M0.0',['%I0.0','!%M0.1']);coil('%M0.1',['%I0.0']);
  coil('%M0.2',['%M0.0','%I0.2','%I0.1'],['%M0.2','!%I0.3','%I0.1']);
  coil('%M0.3',['%I0.3','%I0.1'],['%M0.3','!%I0.2','%I0.1']);
  coil('%Q0.0',['%M0.2','!%M0.3','%I0.1']);coil('%Q0.1',['%M0.3','!%M0.2','%I0.1']);
 }
 if(n===8){
  coil('%M0.0',['%I0.0','!%M0.1']);coil('%M0.1',['%I0.0']);
  coil('%M0.2',['%M0.0','%I0.2','%I0.1'],['%M0.2','!%M0.3','%I0.1']);
  timer('T1.0',and(lit('%M0.2'),lit('%I0.3')),2000);
  coil('%M0.3',['T1.0','%I0.1'],['%M0.3','!%I0.2','%I0.1']);
  coil('%Q0.0',['%M0.2','!%I0.3','!%M0.3','%I0.1']);
  coil('%Q0.1',['%M0.3','%I0.1']);
  coil('%Q0.2',['%M0.2','%I0.3','!%M0.3','%I0.1']);
 }
 if(n===9){coil('%Q0.0',['%I0.0']);timer('T1.0',lit('%I0.1'),1500,true);coil('%Q0.1',['%I0.0','T1.0']);coil('%Q0.2',['%I0.0','T1.0']);}
 if(n===10){timer('T1.0',lit('%M0.0'),2000);coil('%M0.1',['T1.0','%I0.0'],['%M0.1','%I0.1','%I0.0']);coil('%M0.0',['%I0.0','%I0.1','!%M0.1']);coil('%Q0.0',['%I0.0','!%M0.0']);coil('%Q0.1',['%M0.0']);}
 if(n===11){
  coil('%M2.2',['%I0.0','!%M2.0']);coil('%M2.3',['%I0.1','!%M2.1']);
  coil('%M0.0',['%I0.2','!%I0.3'],['%M0.0','!%I0.3']);
  timer('T1.0',lit('%M0.0'),1500);timer('T1.1',lit('T1.0'),1500);
  coil('%Q0.5',['%M0.0','T1.1','%M2.2','!%Q0.6'],['%Q0.5','%M0.0']);
  coil('%Q0.6',['%M0.0','T1.1','%M2.3','!%Q0.5'],['%Q0.6','%M0.0']);
  coil('%Q0.2',['%M0.0','!T1.0']);coil('%Q0.3',['T1.0','!T1.1']);coil('%Q0.4',['T1.1','!%Q0.5','!%Q0.6']);
  coil('%Q0.0',['%Q0.5']);coil('%Q0.1',['%Q0.6']);coil('%M2.0',['%I0.0']);coil('%M2.1',['%I0.1']);
 }
 if(n===12){
  const state=i=>addr(0,i),next=i=>addr(4,i),exit=i=>addr(6,i),edge=i=>addr(2,4+i),prev=i=>addr(2,i);
  for(let i=0;i<4;i++)coil(edge(i),[`%I0.${i}`,`!${prev(i)}`]);
  const multiple=[];for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)multiple.push([`%I0.${i}`,`%I0.${j}`]);rule(multiple,'%M3.0');
  for(let i=0;i<4;i++)timer('T'+i,lit(state(i)),800);
  timer('T1.4',or(...[4,5,6,7].map(i=>lit(state(i)))),8000);
  const transitions=[];
  transitions.push({to:0,c:[['%I0.4',...Array.from({length:10},(_,i)=>'!'+state(i))]]});
  for(let i=0;i<4;i++)transitions.push({from:i,to:i+1,c:[[state(i),'T'+i]]});
  for(let i=0;i<4;i++){
   transitions.push({from:4+i,to:i===3?8:5+i,c:[[state(4+i),edge(i),'!%M3.0','!T1.4']]});
   transitions.push({from:4+i,to:9,c:and(lit(state(4+i)),or(lit('%M3.0'),lit('T1.4'),...[0,1,2,3].filter(j=>j!==i).map(j=>lit(edge(j)))))});
  }
  for(let i=0;i<10;i++)rule(or(...transitions.filter(t=>t.from===i).map(t=>t.c)),exit(i));
  for(let i=0;i<10;i++)rule(and(lit('!%I0.5'),or([[state(i),'!'+exit(i)]],...transitions.filter(t=>t.to===i).map(t=>t.c))),next(i));
  for(let i=0;i<10;i++)coil(state(i),[next(i)]);
  for(let i=0;i<4;i++)coil(`%Q0.${i}`,[state(i)]);
  rule(or(...[0,1,2,3].map(i=>lit(state(i)))),'%Q0.4');rule(or(...[4,5,6,7].map(i=>lit(state(i)))),'%Q0.5');coil('%Q0.6',[state(8)]);coil('%Q1.1',[state(9)]);
  for(let i=0;i<4;i++)coil(prev(i),[`%I0.${i}`]);
 }
 for(const r of p.rungs)if(!r.connections.some(e=>e.to===r.elementos.at(-1).id)){
  const e={id:r.id+'never',tipo:'contacto_no',direccion:'%M7.7',tag:'Reservada',x:80,y:0};r.elementos.unshift(e);r.connections.push({from:'L',to:e.id},{from:e.id,to:r.elementos.at(-1).id});
 }
 p.rungs=[G.continuous(p.rungs)];
 p.workspace.ladderWidth=Math.max(p.workspace.ladderWidth||1400,2400);
 p.workspace.ladderHeight=Math.max(p.workspace.ladderHeight||1200,n===12?3600:1600);
 return p;
}
module.exports={reference};
