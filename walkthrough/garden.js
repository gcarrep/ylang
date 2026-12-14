'use strict';
// Coconut palms. Each pinna folds away from the curved central rib.
seed=142;
const bark=solid(texture(256,512,(c,w,h)=>{
  c.fillStyle='#98806a';c.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=51){
    for(let [off,col] of [[0,'#442f22'],[4,'#68513b'],[9,'#c9ae83']]){
      c.fillStyle=col;
      for(let x=0;x<w;x++)c.fillRect(x,y+off+sin(x*.049)*3,1,rand(2,8));
    }
  }
  grain(c,w,h,24);
}));
const fronds=solid(null,{emissive:0x111604});
// A serrated edge and fine splits keep the simplified fronds legible.
const distantLeaf=solid(texture(128,256,(c,w,h)=>{
  c.fillStyle='#fff';c.fillRect(0,0,15,h);
  for(let i=-5;i<40;i++){
    const y=i*7;
    c.beginPath();c.moveTo(0,y);c.lineTo(w-12+10*sin(i*13),y+24);
    c.lineTo(w-18,y+27);c.lineTo(0,y+8);c.fill();
  }
}),{alphaTest:.4,alphaToCoverage:true});
distantLeaf.userData.cast=false;
function palm(x,z,h,bendX,bendZ,far=false,skirt=false,scale=1){
  let y=grade(x,z)-.15;
  const base=V(x,y,z);
  const trunk=t=>base.clone().add(V(bendX*t*(1.55-.55*t),t*h,bendZ*t));
  const segments=far?4:10;
  for(let j=0;j<segments;j++){
    let r=t=>scale*(.137+.064*(1-t)+.12*exp(-18*t));
    rod(trunk(j/segments),trunk((j+1)/segments),r(j/segments),r((j+1)/segments),0xffffff,bark,far?5:11,j*h/segments,h/segments);
  }
  if(!far)obstacle(trunk(1.5/h).x,trunk(1.5/h).z,.43,.43);
  const crown=trunk(1),phase=rand(0,6);
  const count=far?11:18;
  for(let i=0;i<count;i++){
    const a=phase+i*2.4,dir=V(cos(a),0,sin(a)),cross=V(-sin(a),0,cos(a));
    let f=i/count,span=rand(3.35,4.18)*(1-.51*f*f*f),lift=rand(.86,1.12)*(1.04+3.52*f);
    const lateral=rand(-.55,.55);
    const at=t=>crown.clone().addScaledVector(dir,span*t*scale).addScaledVector(cross,t*t*lateral*scale)
      .add(V(0,scale*(lift*t-3.36*t*t+1.25*f*f*t+.075*sin(t*6)),0));
    const col=C(0x214827).lerp(C(0x99b348),f*.87).multiplyScalar(rand(.61,1.13)*(scale<1?1.32:1));
    if(far){
      // Folded strips replace individual leaflets on distant palms.
      const bt=batch(distantLeaf);
      const edge=(t,side)=>at(t).addScaledVector(cross,side*.55*sin(PI*t))
        .add(V(0,-.46*sin(PI*t),0));
      for(let j=0;j<6;j++)for(let side of [-1,1]){
        let t=j/6,u=(j+1)/6;
        bt.quad(at(t),edge(t,side),edge(u,side),at(u),col,1,1/6,0,t,col.clone().multiplyScalar(.75));
      }
      continue;
    }
    for(let j=0;j<9;j++)rod(at(j/9),at((j+1)/9),.056-j*.005,.051-j*.005,0xbd9f4e,fronds,3);
    const n=36;
    for(let k=0;k<n;k++){
      const t=.11+.88*k/n,root=at(t),next=at(t+.9/n);
      for(let side of [-1,1]){
        const lng=scale*(.19+.7*pow(sin(PI*t),.71))*rand(.84,1.12);
        const tip=root.clone().addScaledVector(cross,side*lng*rand(.49,.75))
          .addScaledVector(dir,lng*rand(.22,.51)).add(V(0,-lng*(.75+.44*t)+rand(-.1,.1),0));
        const mid=root.clone().lerp(tip,.52).add(V(0,.19*lng,0));
        const w=next.clone().sub(root).multiplyScalar(.72);
        const light=col.clone().multiplyScalar(rand(.67,1.29));
        const bt=batch(fronds);
        bt.quad(root,next,mid.clone().add(w),mid,light);
        bt.quad(mid,mid.clone().add(w),tip.clone().addScaledVector(w,.05),tip,light,1,1,0,0,light.clone().multiplyScalar(.63));
      }
    }
  }
  if(skirt){
    // Older leaves fold down close to the trunk below the live crown.
    const saved=seed;
    for(let i=0;i<9;i++){
      const a=phase+i*2.4+.72,dir=V(cos(a),0,sin(a)),cross=V(-sin(a),0,cos(a));
      const reach=rand(1.1,2.32),drop=rand(2.32,3.5);
      const at=t=>crown.clone().addScaledVector(dir,scale*reach*sin(t*1.67)).add(V(0,scale*(-drop*t*t-.15*t),0));
      const c=C(0x405327).multiplyScalar(rand(.55,1.15));
      for(let j=0;j<30;j++){
        const t=j/30,p=at(t),q=at(t+.03);
        for(const side of [-1,1]){
          const tip=p.clone().addScaledVector(cross,side*.56*sin(PI*t)*rand(.72,1.1)).add(V(0,-rand(.41,.74),0));
          batch(fronds).quad(p,q,tip.clone().lerp(q,.05),tip,c);
        }
      }
    }
    seed=saved;
  }
  if(!far)for(let j=0;j<10;j++){
    const p=crown.clone().add(V(.25*sin(2.4*j),rand(-.43,.03),.25*cos(2.4*j)));
    rod(p.clone().add(V(0,-.15,0)),p,.065,.12,0xa38d35,plain,7);
    rod(p,p.clone().add(V(0,.17,0)),.12,.025,0xa28f42,plain,7);
  }
}
function plantingSpace(x,z,margin){
  return vergeDistance(x,z)>margin && !lots.some(([u,v,,w])=>
    abs(x-u)<w/2+1+margin&&abs(z-v)<5+margin);
}
// A pair on the uphill side of the road, about 6 m beyond the two deck edges.
const deckPalms=[[-6.9,6.95,5.95,.43,.32,false,true,.85],[-2.45,9.85,8.75,.86,.56]];
{
  const saved=seed;
  for(const palmSpec of deckPalms)palm(...palmSpec);
  seed=saved;
}
// Looking along the back wall from the entry corner, one crown rises
// above the bank and a second sits lower by the far end of the house.
const rearPalms=[[1.35,-15.7,4.95,.5,.32,false,true],[7.85,-12.86,5.54,-.65,.12,false,true]];
// Slightly staggered pairs leave a view channel out across the lagoon.
// October 0:45: shorter crown just beyond the outer Chambre 1 post.
for(let p of [[-9.72,6.75,5.03,-.50,.24,false,true,.69],[10.3,2.7,7.5,-.9,.9],
  [12.8,-6,10,-1.6,-.8],[10.7,10.9,8,1.3,1],[14.8,16,9,-.3,-1],
  [-12.4,-11.7,8.6,-1,.5],...rearPalms,
  [-6.8,21,10,1.9,1],[-9.6,20.2,9.2,-1.2,.7],
  [17.8,22.9,9,.8,1.4]]){
  if(plantingSpace(p[0],p[1],.75))palm(...p);
}
flush();
for(let i=0;i<80;i++){
  const a=rand(0,TAU),x=sin(a)*rand(18,46),z=cos(a)*rand(19,53);
  if((z>10&&abs(x)<14)||!plantingSpace(x,z,1.7))continue;
  palm(x,z,rand(5,11),rand(-2,2),rand(-1,1),true);
}
flush();

// Layered leaf clusters with individually drawn, sun-tipped leaves.
const crownMap=texture(512,512,(c,w,h)=>{
  for(let j=0;j<46;j++){
    const a=rand(0,TAU),r=rand(0,177),x=256+cos(a)*r,y=255+sin(a)*r;
    for(let k=0;k<84;k++){
      let ang=rand(0,TAU),len=rand(0,58),dx=x+cos(ang)*len,dy=y+sin(ang)*len;
      c.fillStyle='hsl('+rand(66,108)+' 49% '+clamp(25+(y-dy)*.53+rand(-13,19),8,74)+'%)';
      c.beginPath();c.ellipse(dx,dy,rand(6,16),rand(3,7),ang,0,TAU);c.fill();
    }
  }
});
const cutout=(map,threshold=.44)=>solid(map,{alphaTest:threshold,alphaToCoverage:true});
const canopy=cutout(crownMap,.34);
function card(mat,x,y,z,width,height,angle,col,top=col,dx=0,dz=0){
  let u=cos(angle)*width*.5,v=sin(angle)*width*.5;
  if(mat===canopy){
    const reach=width*.5;
    if(hypot(x+11.1,z+16.9)<reach+2.65||hypot(x+10.85,z-15.9)<reach+1.2)return;
    if(z<32&&vergeDistance(x,z)<reach*.85)return;
  }
  // Embed both ends of grass clumps on the bank, including steep verges.
  const left=mat===canopy?y:grade(x-u,z-v)-.045;
  const right=mat===canopy?y:grade(x+u,z+v)-.045;
  batch(mat).quad(V(x-u,left,z-v),V(x+u,right,z+v),V(x+u+dx,right+height,z+v+dz),V(x-u+dx,left+height,z-v+dz),col,1,1,0,0,top);
}
function thicket(x,z,h,r){
  if(!plantingSpace(x,z,r*.85)||hypot(x+10.85,z-15.9)<4.6||hypot(x+11.1,z+16.9)<4.2)return;
  const y=grade(x,z)-.24;
  if(h>r*.9)rod(V(x,y,z),V(x,y+h*.81,z),.21,.1,0x795738,bark,5);
  for(let i=0;i<12;i++){
    const a=rand(0,TAU),d=rand(0,r),cx=x+cos(a)*d,cz=z+sin(a)*d;
    const cy=y+h*(1-.36*d/r)-r*rand(.68,1.2);
    let col=C(0x91bc92).lerp(C(0xd9c074),noise(x*.22,z*.22)).multiplyScalar(rand(.57,1.18)),size=r*rand(1.05,1.96);
    for(let k=0;k<2;k++)card(canopy,cx,cy,cz,size,size,a+k*1.57,col.clone().multiplyScalar(.36),col.clone().multiplyScalar(1.65),rand(-.5,.5),rand(-.5,.5));
  }
}
// Place taller trees along banks and lot edges. Keep the rear approach open.
for(let i=0;i<176;i++){
  const a=rand(0,TAU),x=sin(a)*rand(17,38),z=cos(a)*rand(19,38);
  if(z>8&&abs(x)<14)continue;
  thicket(x,z,rand(4,9),rand(2,4.6));
}
for(let side of [-1,1])for(let i=0;i<32;i++){
  const x=side*rand(11.8,17.4),z=rand(-16,18);
  if(side<0&&z<6&&z> -11)continue;
  thicket(x,z,rand(1.6,4.4),rand(1.3,2.4));
}
for(let i=0;i<68;i++)thicket(rand(-24,24),rand(20,37),rand(2.4,5.5),rand(1.9,3.7));
for(let i=0;i<44;i++)thicket(rand(-26,-16),rand(-23,14),rand(3.8,7.4),rand(2.1,4.2));
flush();
// Interlocking crown layers hide the trunks of distant groves. Use just
// three crossed sprays per clump beyond the detailed garden.
function grove(x,z){
  if(!plantingSpace(x,z,1.9)||z>shoreline(x)-6)return;
  const y=grade(x,z)-1;
  const height=rand(4,8.6)*(.72+.54*noise(.09*x,.08*z));
  const h=height*mix(1,.46,smooth(62,115,z)),r=rand(5.4,10.2);
  const leaf=C(0x72a986).lerp(C(0xffd862),noise(.12*x,.19*z)).multiplyScalar(rand(.7,1.2));
  for(let k=0;k<3;k++){
    const a=k*2.1+rand(-.55,.55);
    card(canopy,x+1.5*cos(a),y,z+1.5*sin(a),r,h*rand(.91,1.36),a,
      leaf.clone().multiplyScalar(.21),leaf.clone().multiplyScalar(1.46),rand(-1,1),rand(-1,1));
  }
}
for(let i=0;i<1520;i++)grove(rand(-113,113),rand(32,130));
flush();
for(let i=0;i<380;i++)grove(rand(-55,55),rand(-57,-21));
flush();
for(let i=0;i<200;i++)grove(rand()<.5?rand(-45,-18):rand(18,45),rand(-25,34));
flush();
for(let i=0;i<40;i++){
  const x=rand(-75,75),z=rand(38,91);
  const h=rand(7,11.5),dx=rand(-2,2),dz=rand(-2,2);
  if(plantingSpace(x,z,1.7))palm(x,z,h,dx,dz,true);
}
flush();

const stone=solid(surface('#b6aa8e',31));
function rock(x,y,z,r){
  let geo=new T.DodecahedronGeometry(1,1),p=geo.attributes.position,bt=batch(stone);
  let scale=V(r*rand(.9,1.32),r*rand(.66,1.09),r),base=V(x,y,z),shade=rand(.46,1.02);
  for(let i=0;i<p.count;i++){
    let v=V().fromBufferAttribute(p,i);
    v.multiplyScalar(.8+.34*noise(x+v.x*3,v.z*3+v.y));
    let col=C(0xf3e1bc).lerp(C(0x88984d),smooth(.4,.9,v.y)*.68).multiplyScalar(shade*(.67+v.y*.32));
    bt.idx.push(bt.pos.length/3);
    bt.vert(v.multiply(scale).add(base),v.x+v.y*.3,v.z+v.y,col);
  }
  geo.dispose();
}
for(let j=0;j<3;j++)for(let x=-4.15;x<4.1;x+=rand(.31,.59))
  rock(x,-.66-j*.58+rand(-.11,.12),.66+j*.17+rand(-.24,.14),rand(.24,.51));
for(let i=0;i<94;i++){
  const x=rand(-14,14),z=rand(2.2,17),r=rand(.13,.63);
  if(abs(x)<4||hypot(x+7,z-14)<2||!plantingSpace(x,z,r*1.4))continue;
  if(abs(abs(x)-9.55)<1.08||hypot(x+10.85,z-15.9)<1.35)continue;
  rock(x,grade(x,z),z,r);
  if(r>.37)obstacle(x,z,r*1.5,r*1.5);
}
flush();
function turfMap(flowers){
  return texture(256,192,(c,w,h)=>{
    for(let i=0;i<220;i++){
      const x=rand(20,236),y=h-rand(40,183)*(.5+.5*sin(PI*x/w)),bend=rand(-53,53);
      c.fillStyle='hsl('+rand(61,100)+' '+rand(39,67)+'% '+rand(22,64)+'%)';
      c.beginPath();c.moveTo(x-3,h);c.quadraticCurveTo(x+2,y,x+bend,y+15);
      c.quadraticCurveTo(x+6,y+5,x+4,h);c.fill();
    }
    if(flowers)for(let i=0;i<13;i++){
      let x=rand(14,242),y=rand(18,105);
      c.strokeStyle='#889c2a';c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x+rand(-20,20),h);c.stroke();
      for(let k=0;k<6;k++){
        c.fillStyle='#ffda18';let a=k*PI/3;
        c.beginPath();c.ellipse(x+5*cos(a),y+4*sin(a),5,2.7,a,0,TAU);c.fill();
      }
      c.fillStyle='#ec8f00';c.beginPath();c.arc(x,y,3,0,TAU);c.fill();
    }
  });
}
const grass=cutout(turfMap(false),.28),blooms=cutout(turfMap(true),.32);
for(let mat of [grass,blooms,canopy]){
  mat.userData.cast=mat!==canopy;
  // Thin vegetation transmits light to its shaded face.
  mat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal=normalize(mat3(viewMatrix)*vec3(0.,1.,0.)+normal*.33);');
  };
}
const fern=cutout(texture(128,512,(c,w,h)=>{
  c.strokeStyle='#b2c954';c.lineWidth=4;c.beginPath();c.moveTo(64,512);c.lineTo(64,8);c.stroke();
  for(let y=32;y<446;y+=14)for(let s of [-1,1]){
    let width=s*rand(48,64)*pow(sin(PI*y/480),.56);
    c.fillStyle='hsl('+rand(72,101)+' 61% '+rand(36,63)+'%)';
    c.beginPath();c.moveTo(64,y);c.quadraticCurveTo(64+width*.45,y-20,64+width,y-25);
    c.quadraticCurveTo(64+width*.42,y+6,64,y+5);c.fill();
  }
}),.31);
const ti=solid(null);
function plant(x,z,size,isFern){
  const base=V(x,grade(x,z)-.04,z);
  for(let i=0;i<(isFern?10:8);i++){
    let a=i*2.4+rand(0,.45),extent=rand(.41,.94)*size,h=rand(.64,1.12)*size;
    let across=V(-sin(a),0,cos(a)),light=C(isFern?0xf3ffbf:0x699534).multiplyScalar(rand(.61,1.2));
    const center=t=>base.clone().add(V(extent*cos(a)*t,h*t*(1.85-1.32*t),extent*sin(a)*t));
    const edge=(t,s)=>center(t).addScaledVector(across,s*size*(isFern?.145:.16*sin(PI*t))).add(V(0,isFern?0:-.05*size*sin(PI*t),0));
    for(let k=0;k<4;k++){
      let t=k/4,u=(k+1)/4,lo=light.clone().multiplyScalar(.25+.83*t),hi=light.clone().multiplyScalar(.25+.83*u);
      if(isFern)batch(fern).quad(edge(t,-1),edge(t,1),edge(u,1),edge(u,-1),lo,1,.25,0,t,hi);
      else for(let s of [-1,1])batch(ti).quad(center(t),edge(t,s),edge(u,s),center(u),lo,1,.25,0,t,hi);
    }
  }
}
// Drifts of ferns and broad leaves running along the natural cut.
{
  const saved=seed;
  for(const [x,z] of rearPalms)for(let i=0;i<16;i++){
    plant(x+rand(-1.75,1.75),z+rand(-.72,.92),rand(1.15,2.12),i%3===0);
  }
  seed=saved;
}
for(const [u,v] of [[-7,-13.7],[1.7,-13.3],[7,-12.5],[-13.9,-9],[-6.4,4.2],[5.1,6.8],[10.8,6.4]]){
  for(let i=0;i<14;i++){
    const x=u+rand(-1.7,1.7),z=v+rand(-.92,.92),size=rand(.53,1.27);
    if(plantingSpace(x,z,size))plant(x,z,size,i%3!==1);
  }
}
flush();
for(let tileX=-2;tileX<2;tileX++)for(let tileZ=-2;tileZ<3;tileZ++){
  for(let i=0;i<970;i++){
    let x=(tileX+rand())*8,z=(tileZ+rand())*8;
    if(z<.85&&abs(x)<8.55&&z>-10.4)continue;
    const clearance=vergeDistance(x,z);
    if(clearance<.14)continue;
    let patch=fbm(x*.57,z*.57);
    let verge=max(smooth(3,6,abs(x+.25)),smooth(4,8,z),smooth(10.6,13,-z));
    let wild=verge*(.11+1.61*patch)*(z<-1?.58:1);
    wild*=mix(.3,1,smooth(.14,.76,clearance));
    if(abs(abs(x)-9.55)<.65&&z<6)wild*=.45;
    if(z<-8&&abs(x)<9)wild*=mix(.34,1.45,smooth(10.6,13,-z));
    let h=(.13+wild*.39)*rand(.52,1.47),a=rand(0,TAU),y=grade(x,z)-.045;
    let col=C(0xd2dd90).lerp(C(0xfffbd2),patch).multiplyScalar(rand(.71,1.1));
    let mat=wild>.48&&rand()<.18?blooms:grass;
    for(let k=0;k<2;k++)card(mat,x,y,z,min(clearance*1.8,rand(.48,.92)),h,a+k*1.57,col.clone().multiplyScalar(.32),col);
    if(wild>.52&&rand()<.052&&(z>2.25||abs(x)>9)&&clearance>.6)
      plant(x,z,min(clearance,rand(.43,1.17)*wild),rand()<.74);
  }
  flush();
}
