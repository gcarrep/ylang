'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const transport=vm.runInNewContext(fs.readFileSync('walkthrough/light-transport.js','utf8')+'\n({villaLightRayOccluded,villaLightPatch})');
// Two panels surround a window between 1 and 2 metres high.
const wall=[{side:true,line:0,m:-2,n:2,lo:0,hi:1},{side:true,line:0,m:-2,n:2,lo:2,hi:3}];
const ray=(a,b,y)=>transport.villaLightRayOccluded(a,y,0,b,y,0,wall);
for(const [a,b] of [[-1,1],[1,-1]]){
  assert.equal(ray(a,b,.5),true);assert.equal(ray(a,b,1.5),false);assert.equal(ray(a,b,2.5),true);
}
const full=[{side:true,line:0,m:-4,n:4,lo:0,hi:5}];
assert.equal(transport.villaLightRayOccluded(-1,1,0,1,1,0,full),true);
const patch=transport.villaLightPatch({x:-1,y:2,z:0,r:3,power:1},full,80,64,4,()=>4);
let near=0,far=0,roof=0;
for(let i=0;i<patch.length;i+=5){
  const x=(patch[i]/4%80+.5)/4-10;
  const z=(Math.floor(patch[i]/4/80)+.5)/4-11;
  if(x<-.25)near+=patch[i+1]+patch[i+2]+patch[i+3];
  if(x>.25&&Math.abs(z)<2)far+=patch[i+1]+patch[i+2]+patch[i+3];
  if(x<-.25)roof+=patch[i+4];
}
assert.ok(near>0&&roof>0,'lamp should light its side and roof');
assert.equal(far,0,'opaque wall should isolate the other side');
const opposite=transport.villaLightPatch({x:1,y:2,z:0,r:3,power:1},full,80,64,4,()=>4);
let right=0,left=0;
for(let i=0;i<opposite.length;i+=5){
  const x=(opposite[i]/4%80+.5)/4-10,z=(Math.floor(opposite[i]/4/80)+.5)/4-11;
  if(x>.25)right+=opposite[i+1]+opposite[i+2]+opposite[i+3];
  if(x<-.25&&Math.abs(z)<2)left+=opposite[i+1]+opposite[i+2]+opposite[i+3];
}
assert.ok(right>0);assert.equal(left,0,'opposite lamp should remain isolated');
console.log('Height-aware lighting and roof bounce passed');
