// Run the actual geometry constructors offline. Canvas drawing is irrelevant to a diffuse bake.
const fs=require('node:fs'), vm=require('node:vm');
const ctx=new Proxy({createImageData:()=>({data:{set(){}}}),getImageData:()=>({data:[]})},{
  get:(t,k)=>t[k]||(()=>ctx)
});
const env=vm.createContext({AbortController,console,document:{getElementById(){},addEventListener(){},createElement:()=>({getContext:()=>ctx})}});
env.window=env;
function run(s){try{return vm.runInContext(s,env)}catch(e){console.error(e.message,e.stack.split("\n").slice(-10));process.exit(1)}}
function load(name){run(fs.readFileSync('walkthrough/'+name+'.js','utf8'))}
load('vendor/three.min');
run('THREE={...THREE,WebGLRenderer:class {shadowMap={}}}');
load('scene');
// Record the exterior side of each box face. The original batches are double sided.
run(`
Batch.recordSide=(n,side)=>n.clone().multiplyScalar(side).normalize();
const faces=new WeakMap(), oldMesh=Batch.prototype.mesh, oldQuad=Batch.prototype.quad;
Batch.prototype.mesh=function(...args){
  const m=oldMesh.apply(this,args);
  faces.set(m,this.charts||[]);
  return m;
};
Batch.prototype.quad=function(...args){
  (this.charts??=[]).push([this.pos.length/3,args[10]]);
  oldQuad.apply(this,args);
};`);
for(const name of ['villa'])load(name);
load('surfaces');
const {triangles,charts,bindings}=run(fs.readFileSync('bake/layout.js','utf8'));
const write=(name,values)=>fs.writeFileSync('tests/local/'+name+'.bin',Buffer.from(new Float32Array(values).buffer));
write('triangles',triangles);
write('charts',charts);
fs.writeFileSync('tests/local/layout.json',JSON.stringify(bindings));
