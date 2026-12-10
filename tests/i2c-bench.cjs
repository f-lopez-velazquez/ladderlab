/* Electrical/serial bench for tests only; implements the documented wire format
   independently from the application router. Can also be loaded in a browser. */
(function(root){
 const crc=b=>{let c=0;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c&128)?(c<<1)^7:c<<1;c&=255;}return c;};
 class I2CBench {
  constructor(){this.nodes={};this.local={modes:{},inputs:{},outputs:{}};this.writes=[];this.opened=0;this.delay=0;this.answer=true;this.hubName='CodeGOHub-5.7.0';this.ondata=()=>{};}
  add(address=17,code=1){return this.nodes[address]={code,address,modes:{},activeLow:{},levels:Array(9).fill(0),edges:Array(9).fill(0),outputs:Array(9).fill(0),analog:{},query:127,session:0,seq:0,fault:0};}
  raw(address,pin,high,latch=true){
   if(!address){const p=pin>>3,bit=1<<(pin&7);this.local.inputs[p]=high?(this.local.inputs[p]||0)|bit:(this.local.inputs[p]||0)&~bit;this.reply([0x90|p,this.local.inputs[p]&127,(this.local.inputs[p]||0)>>7]);return;}
   const n=this.nodes[address],port=pin>>3,mask=1<<(pin&7),old=!!(n.levels[port]&mask);n.levels[port]=high?n.levels[port]|mask:n.levels[port]&~mask;
   if(latch&&old!==high&&high!==!!n.activeLow[pin])n.edges[port]|=mask;
  }
  reply(b){if(this.answer)setTimeout(()=>this.ondata(Uint8Array.from(b)),this.delay);}
  write(raw){const b=[...raw];this.writes.push(b);
   if(b[0]===0xf9)this.reply([249,2,5]);
   if(b[0]===240&&b[1]===121)this.reply([240,121,5,7,...[...this.hubName].flatMap(c=>[c.charCodeAt(0),0]),247]);
   if(b[0]===240&&b[1]===107)this.reply([240,108,...Array.from({length:20},(_,p)=>p>=2&&p<18?[0,1,1,1,11,1,127]:[127]).flat(),247]);
   if(b[0]===244){this.local.modes[b[1]]=b[2];if(b[2]===11)this.raw(0,b[1],true);}
   if((b[0]&240)===144)this.local.outputs[b[0]&15]=b[1]|b[2]<<7;
   if(b[0]===240&&b[1]===109){const p=b[2],m=this.local.modes[p]||0;this.reply([240,110,p,m,((m===1?this.local.outputs:this.local.inputs)[p>>3]||0)>>(p&7)&1,0,247]);}
   if((b[0]&240)===208&&b[1]===1){const p=b[0]&15;this.reply([144|p,(this.local.inputs[p]||0)&127,(this.local.inputs[p]||0)>>7]);}
   if(b[0]!==240||b[1]!==13)return;
   const a=b.slice(1,-1);if(crc(a.slice(0,-2))!==(a.at(-2)|a.at(-1)<<7))throw Error('Host CRC invalid');
   const address=a[4],seq=a[5],op=a[6],session=a[7],data=Array.from({length:a[9]},(_,i)=>a[10+2*i]|a[11+2*i]<<7),n=this.nodes[address];
   let status=n?.fault||(!n?1:0),snapshot=[];
   if(n&&!status){
    if(op===1){n.session=session;n.modes={};n.edges.fill(0);n.outputs.fill(0);n.query=127;}
    if(op===2){n.modes[data[0]]=data[1];n.activeLow[data[0]]=!!data[2];if(data[1]===11)this.raw(address,data[0],true,false);}
    if(op===3)n.outputs=data.slice();if(op===4)n.query=data[0];if(op===5)n.outputs.fill(0);n.seq=seq;
    const p=n.query,m=n.modes[p]||0,v=m===2?n.analog[p]||0:((m===1?n.outputs:n.levels)[p>>3]||0)>>(p&7)&1;
    snapshot=[199,16|n.code,address,seq,n.session,0,p,m,v&255,v>>8,...n.levels,...n.edges,0,0];snapshot.push(crc(snapshot));n.edges.fill(0);
   }
   const r=[13,67,71,1,address,seq,op|64,session,status,snapshot.length,...snapshot.flatMap(v=>[v&127,v>>7])],c=crc(r);this.reply([240,...r,c&127,c>>7,247]);
  }
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={I2CBench};else root.I2CBench=I2CBench;
})(globalThis);
