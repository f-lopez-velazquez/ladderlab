const {test}=require('node:test'),assert=require('node:assert/strict'),G=require('../public/ladder-geometry');
const node=(id,x,y)=>({id,x,y});
test('Ladder placement uses actual 100 × 72 geometry, including existing 110 px spacing',()=>{
 const a=node('a',80,40),b=node('b',190,40),coil=node('coil',350,40);
 assert.equal(G.overlaps(a,b),false);assert.equal(G.validMove([a,b,coil],[coil]),true);
 assert.equal(G.overlaps(a,node('edge',180,40)),false);assert.equal(G.overlaps(a,node('below',80,112)),false);
 for(const b of[node('b',179,40),node('b',80,111),node('b',50,10)])assert.equal(G.overlaps(a,b),true);
});
test('moving a coil is not blocked by unrelated preexisting overlaps',()=>{
 const nodes=[node('old-a',80,40),node('old-b',130,40),node('coil',350,210)];
 assert.equal(G.validMove(nodes,[nodes[2]]),true);
 nodes[2].y=40;nodes[2].x=220;assert.equal(G.validMove(nodes,[nodes[2]]),false);
});
test('group motion preserves its internal spacing but rejects collision with an external symbol',()=>{
 const nodes=[node('a',80,40),node('b',190,40),node('coil',450,40)];
 assert.equal(G.validMove(nodes,nodes.slice(0,2)),true);
 nodes[0].x+=180;nodes[1].x+=180;assert.equal(G.validMove(nodes,nodes.slice(0,2)),false);
 // Imported overlapping symbols can be moved together to repair an old layout.
 nodes[0].x=80;nodes[1].x=130;assert.equal(G.validMove(nodes,nodes.slice(0,2)),true);
});
