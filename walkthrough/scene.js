'use strict';
// Metres. The main sliders face +Z. The top of the finished deck is Y=0.
const T = THREE, V = (x,y,z)=>new T.Vector3(x,y,z), C = c=>new T.Color(c);
const {sin,cos,PI,pow,sqrt,abs,min,max,floor,hypot,exp} = Math, TAU=2*PI;
const clamp=(n,a=0,b=1)=>min(b,max(a,n)), mix=(a,b,t)=>a+(b-a)*t;
function smooth(a,b,n){ const t=clamp((n-a)/(b-a)); return t*t*(3-2*t) }
let seed = 104;
function rand(a=0,b=1){ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return mix(a,b,seed/4294967296) }
const noiseTable=Float32Array.from({length:65536},()=>rand());
function noise(x,z,period=256){
  let i=floor(x),j=floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j);
  let p=i&(period-1),q=(i+1)&(period-1),s=(j&(period-1))*256,t=((j+1)&(period-1))*256;
  return mix(mix(noiseTable[p+s],noiseTable[q+s],u),mix(noiseTable[p+t],noiseTable[q+t],u),v);
}
function fbm(x,z,n=5){
  let v=0,w=.5;
  for(let i=0;i<n;i++){v+=w*noise(x,z); x=x*2.07+11;z=z*2.07+31;w*=.51}
  return v;
}
const $=id=>document.getElementById(id);
const canvas=$('view'), scene=new T.Scene(), camera=new T.PerspectiveCamera(58,1,.035,1600);
let renderer;
try {renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})}
catch(error){$('loading').textContent='WebGL 2 is unavailable. Enable graphics acceleration in your browser and reopen this file.';throw error}
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.needsUpdate=true;
scene.fog = new T.FogExp2(0xa5cee1,.00172);
const sun=new T.DirectionalLight(0xffe1af,4.15);
sun.position.set(9,4.9,20);
sun.castShadow=true;
sun.shadow.mapSize.setScalar(2560);
Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:.5,far:60});
sun.shadow.normalBias=.022;
sun.shadow.bias=-.00018;
sun.shadow.radius=2.2;
scene.add(sun,new T.HemisphereLight(0xfff7f1,0xe5c798,1.3));

function texture(w,h,draw){
  const c=document.createElement('canvas'); c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
  return map;
}
// Tileable, multi-scale surface grain. All maps are made locally at startup.
function grain(ctx,w,h,strength,freq=4){
  const img=ctx.getImageData(0,0,w,h), p=img.data;
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
    let val=rand(-.45,.45);
    for(let f=freq;f<=128;f*=2)val+=noise(x*f/w,y*f/h,f)-.5;
    for(let j=i;j<i+3;j++) p[j]+=strength*val;
  }
  ctx.putImageData(img,0,0);
}
const surface=(color,strength)=>texture(512,512,(c,w,h)=>{
  c.fillStyle=color;c.fillRect(0,0,w,h);grain(c,w,h,strength);
});
const plasterMap=surface('#fff5e2',9);
const woodMap=texture(1024,256,(c,w,h)=>{
  c.fillStyle='#b77848';c.fillRect(0,0,w,h);
  for(let i=0;i<3800;i++){
    let x=rand(-300,w),y=rand(0,h);
    c.fillStyle=rand()<.55?'#421e0e27':'#fdddab22';
    c.fillRect(x,y,rand(10,440),rand(.15,2.2));
  }
  grain(c,w,h,12);
});
const shingleMap=texture(1024,1024,(c,w,h)=>{
  c.fillStyle='#301e1b';c.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=64){
    let start=rand(-80,0);
    for(let x=start;x<w;){
      let l=rand(47,94),t=rand(0,4),lum=rand(29,55);
      for(let xx of [x,x+w]){
        c.fillStyle='hsl('+rand(17,28)+' 29% '+lum+'%)';c.fillRect(xx,y,l-1,62-t);
        for(let k=0;k<36;k++){
          c.fillStyle=rand()<.53?'#ffeca324':'#27121729';
          c.fillRect(xx+rand(0,l-3),y+rand(0,22),rand(.4,2.8),rand(13,36));
        }
        let g=c.createLinearGradient(0,y,0,y+62-t);
        g.addColorStop(0,'#1f0a04bc');g.addColorStop(.2,'#210f050f');g.addColorStop(.94,'#ffebb60a');g.addColorStop(1,'#ffe8b591');
        c.fillStyle=g;c.fillRect(xx,y,l-1,62-t);
      }
      x+=l;
    }
  }
  grain(c,w,h,13);
});
const solid=(map,opts={})=>new T.MeshLambertMaterial({side:T.DoubleSide,map,vertexColors:true,...opts});
const plain=solid(null),wood=solid(woodMap),stucco=solid(plasterMap),shingles=solid(shingleMap);
const solids=[],moving=[];
function obstacle(x,z,w,d){solids.push([x-w/2,x+w/2,z-d/2,z+d/2])}
// Merge static primitives by material and spatial group, retaining real surface UVs.
class Batch {
  constructor(){this.pos=[];this.uv=[];this.col=[];this.idx=[]}
  vert(p,u,v,c){
    this.pos.push(p.x,p.y,p.z);this.uv.push(u,v);this.col.push(c.r,c.g,c.b);
  }
  quad(a,b,c,d,col,u=1,v=1,x=0,y=0,end=col){
    const i=this.pos.length/3;
    this.vert(a,x,y,col);this.vert(b,x+u,y,col);this.vert(c,x+u,y+v,end);this.vert(d,x,y+v,end);
    this.idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  mesh(mat,cast=true,receive=true,parent=scene){
    const g=new T.BufferGeometry();
    for(let [k,arr,n] of [['position',this.pos,3],['color',this.col,3],['uv',this.uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(arr,n));
    g.setIndex(this.idx);g.computeVertexNormals();
    const m=new T.Mesh(g,mat);m.castShadow=cast;m.receiveShadow=receive;parent.add(m);return m;
  }
}
const batches=new Map();
function batch(mat){
  if(!batches.has(mat))batches.set(mat,new Batch());
  return batches.get(mat);
}
function flush(parent=scene){
  for(let [mat,b] of batches)b.mesh(mat,!mat.transparent && mat.userData.cast!==false,mat.userData.receive!==false,parent);
  batches.clear();
}
function box(x,y,z,w,h,d,color,mat=plain,rotation=null,lining=null){
  const b=batch(mat), col=C(color),center=V(x,y,z);
  const X=V(w*.5,0,0),Y=V(0,h*.5,0),Z=V(0,0,d*.5);
  if(rotation)for(let v of [X,Y,Z])v.applyQuaternion(rotation);
  const corner=(p,q,r,s,t)=>p.clone().addScaledVector(q,s).addScaledVector(r,t);
  for(let [a,e,n,du,dv] of [[X,Y,Z,w,h],[Z,Y,X,d,h],[X,Z,Y,w,d]]){
    if(mat===wood && du<dv){[a,e]=[e,a];[du,dv]=[dv,du]}
    for(let side of [-1,1]){
      let p=center.clone().addScaledVector(n,side);
      const u=rand(),v=rand(),width=du/2.2,height=dv/(mat===wood?.55:2.2);
      const faceColor=mat===wood && n===Y && side<0?col.clone().multiplyScalar(.71):col;
      const quad=(bt,color,x0=-1,x1=1,y0=-1,y1=1)=>bt.quad(
        corner(p,a,e,x0,y0),corner(p,a,e,x1,y0),corner(p,a,e,x1,y1),corner(p,a,e,x0,y1),
        color,width*(x1-x0)/2,height*(y1-y0)/2,u,v);
      if(!lining){quad(b,faceColor);continue}
      // Divide reveals at the wall centre so plaster outside and paint
      // inside meet within the frame, without a stripe on either face.
      const {axis,sign,material}=lining;
      // The perpendicular wall already covers a joined end. Drawing the
      // half-painted cap here would put white paint on the same plane.
      if(n!==Y&&!n[axis]&&(side<0?lining.openStart:lining.openEnd))continue;
      const direction=n[axis]*side*sign;
      if(direction<0)quad(b,col);
      else if(direction>0)quad(batch(material),C(0xffffff));
      else {
        for(const half of [-1,1]){
          const lo=half<0?-1:0,hi=lo+1;
          const bt=half===sign?batch(material):b,color=half===sign?C(0xffffff):col;
          if(a[axis])quad(bt,color,lo,hi);
          else quad(bt,color,-1,1,lo,hi);
        }
      }
    }
  }
}
function beam(a,b,w,h,color,mat=wood){
  const mid=a.clone().lerp(b,.5),axis=b.clone().sub(a);
  const edge=V(0,1,0).cross(axis).normalize(),up=axis.clone().cross(edge).normalize();
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(axis.clone().normalize(),up,edge.negate()));
  box(mid.x,mid.y,mid.z,axis.length(),h,w,color,mat,q);
}
function rod(a,b,r1,r2,color,mat=plain,n=6,v=0,dv=1){
  const dir=b.clone().sub(a).normalize(),x=V(0,1,0);
  if(abs(dir.y)>.95)x.set(1,0,0);
  x.cross(dir).normalize();
  const y=dir.clone().cross(x),bt=batch(mat),col=C(color);
  const unit=i=>x.clone().multiplyScalar(cos(TAU*i/n)).addScaledVector(y,sin(TAU*i/n));
  for(let i=0;i<n;i++){
    const p=unit(i),q=unit(i+1);
    bt.quad(a.clone().addScaledVector(p,r1),a.clone().addScaledVector(q,r1),
      b.clone().addScaledVector(q,r2),b.clone().addScaledVector(p,r2),col,1/n,dv,i/n,v);
  }
}
