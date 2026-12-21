'use strict';
// Coconut palms. Each pinna folds away from the curved central rib.
seed=142;
const bark=solid(texture(256,512,(c,w,h)=>{
  c.fillStyle='#98806a';c.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=51){
    for(let [off,col] of [[0,'#442f22'],[4,'#68513b'],[9,'#c9ae83']]){
      c.fillStyle=col;
      for(let x=0;x<w;x++){
        // Keep the random stream unchanged so no plants move. Broad broken
        // scars and irregular offsets avoid perfectly continuous rings.
        const height=rand(2,8);
        const wave=sin(x*.049+y*.027)*3+sin(x*.113+y*.061)*2.1;
        const breaks=sin(x*.071+y*.14)+.6*sin(x*.177-y*.032);
        if(breaks>-.38)c.fillRect(x,y+off+wave,1,height*(.55+.35*(1+sin(x*.037+y*.11))));
      }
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
}),{alphaTest:.4});
distantLeaf.userData.cast=false;
// A soft, uneven dip in the distant canopy follows the deck sightline. It
// varies continuously across the slope and leaves taller trees on both sides.
function waterfrontCrownLimit(x,z){
  if(z<23||z>100)return Infinity;
  const depth=z-3.38,center=.19*depth+1.1*sin(z*.09),half=3.3+.07*depth;
  const weight=smooth(half+5,half-1,abs(x-center))*smooth(23,36,z)*smooth(100,89,z);
  if(weight<=0)return Infinity;
  const sight=1.59-18.1*depth/69.62;
  const irregular=.5*sin(x*.31+z*.17)+.35*sin(x*.13-z*.28);
  return mix(40,sight+.45+irregular,weight);
}
function palm(x,z,h,bendX,bendZ,far=false,skirt=false,scale=1,style=null){
  if(far){
    const limit=waterfrontCrownLimit(x+bendX,z+bendZ),available=limit-grade(x,z);
    if(available<3.5)return;
    scale=min(scale,max(.3,(available-2.4)/4));
    h=min(h,available-2.4*scale);
  }
  let y=grade(x,z)-.15;
  const base=V(x,y,z);
  const trunk=t=>base.clone().add(V(bendX*t*(1.55-.55*t),t*h,bendZ*t));
  const segments=far?4:10;
  for(let j=0;j<segments;j++){
    let r=t=>scale*(.137+.064*(1-t)+.12*exp(-18*t));
    rod(trunk(j/segments),trunk((j+1)/segments),r(j/segments),r((j+1)/segments),0xffffff,bark,far?5:11,j*h/segments,h/segments);
  }
  if(!far){
    const walking=trunk(1.5/h);
    if(style)obstacle((x+walking.x)/2,(z+walking.z)/2,.43+abs(walking.x-x),.43+abs(walking.z-z));
    else obstacle(walking.x,walking.z,.43,.43);
  }
  const crown=trunk(1),phase=rand(0,6);
  const count=far?11:style?.count||18;
  for(let i=0;i<count;i++){
    const a=phase+i*2.4,dir=V(cos(a),0,sin(a)),cross=V(-sin(a),0,cos(a));
    let f=i/count,span=rand(3.35,4.18)*(style?.spread||1)*(1-.51*f*f*f),lift=rand(.86,1.12)*(1.04+3.52*f);
    const lateral=rand(-.55,.55);
    const at=t=>{
      const p=crown.clone().addScaledVector(dir,span*t*scale).addScaledVector(cross,t*t*lateral*scale)
        .add(V(0,scale*(lift*t-(style?.droop||3.36)*t*t+1.25*f*f*t+.075*sin(t*6)),0));
      if(style&&p.y<crown.y-1)p.y=max(p.y,grade(p.x,p.z)+.12);
      return p;
    };
    const col=C(0x304f38).lerp(C(0x7b9660),f*.87).multiplyScalar(rand(.61,1.13)*(scale<1?1.32:1)*(style?.shade||1));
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
    for(let j=0;j<9;j++)rod(at(j/9),at((j+1)/9),(.056-j*.005)*(style?.ribScale||1),(.051-j*.005)*(style?.ribScale||1),style?.ribColor||0xbd9f4e,fronds,3);
    const n=36;
    for(let k=0;k<n;k++){
      const t=.11+.88*k/n,root=at(t),next=at(t+.9/n);
      for(let side of [-1,1]){
        const lng=scale*(.19+.7*pow(sin(PI*t),.71))*rand(.84,1.12);
        const tip=root.clone().addScaledVector(cross,side*lng*rand(.49,.75))
          .addScaledVector(dir,lng*rand(.22,.51)).add(V(0,-lng*(.75+.44*t)+rand(-.1,.1),0));
        if(style&&tip.y<crown.y-1)tip.y=max(tip.y,grade(tip.x,tip.z)+.12);
        const mid=root.clone().lerp(tip,.52).add(V(0,.19*lng,0));
        const w=next.clone().sub(root).multiplyScalar(.72);
        const light=col.clone().multiplyScalar(rand(.67,1.29));
        const bt=batch(fronds);
        bt.quad(root,next,mid.clone().add(w),mid,light,1,.52);
        bt.quad(mid,mid.clone().add(w),tip.clone().addScaledVector(w,.05),tip,light,1,.48,0,.52,light.clone().multiplyScalar(.77));
      }
    }
  }
  if(skirt){
    // Older leaves fold down close to the trunk below the live crown.
    const saved=seed;
    for(let i=0;i<(style?.skirt||9);i++){
      const a=phase+i*2.4+.72,dir=V(cos(a),0,sin(a)),cross=V(-sin(a),0,cos(a));
      const reach=rand(1.1,2.32)*(style?.spread||1),drop=rand(2.32,3.5)*(style?.skirtDrop||1);
      const at=t=>{
        const p=crown.clone().addScaledVector(dir,scale*reach*sin(t*1.67)).add(V(0,scale*(-drop*t*t-.15*t),0));
        if(style&&p.y<crown.y-1)p.y=max(p.y,grade(p.x,p.z)+.12);
        return p;
      };
      const c=C(0x405327).multiplyScalar(rand(.55,1.15));
      for(let j=0;j<30;j++){
        const t=j/30,p=at(t),q=at(t+.03);
        for(const side of [-1,1]){
          const tip=p.clone().addScaledVector(cross,side*.56*sin(PI*t)*rand(.72,1.1)).add(V(0,-rand(.41,.74),0));
          if(style&&tip.y<crown.y-1)tip.y=max(tip.y,grade(tip.x,tip.z)+.12);
          batch(fronds).quad(p,q,tip.clone().lerp(q,.05),tip,c);
        }
      }
    }
    seed=saved;
  }
  if(!far)for(let j=0;j<(style?.fruit||10);j++){
    const p=crown.clone().add(V(.25*sin(2.4*j),rand(-.43,.03),.25*cos(2.4*j)));
    rod(p.clone().add(V(0,-.15,0)),p,.065,style?.fruitRadius||.12,0xa38d35,plain,7);
    rod(p,p.clone().add(V(0,.17,0)),style?.fruitRadius||.12,.025,0xa28f42,plain,7);
  }
  // Cull high-detail palms individually, especially from inside the villa.
  if(!far)flush();
}
function plantingSpace(x,z,margin){
  // Keep trunks out of building footprints, drives and road corridors.
  const coastClear=!coastHomes.some(([u,v,w,d,a])=>{
    const dx=x-u,dz=z-v;
    return abs(cos(a)*dx-sin(a)*dz)<w/2+1+margin && abs(sin(a)*dx+cos(a)*dz)<d/2+1+margin;
  });
  return coastClear && coastDriveDistance(x,z)>1.2+margin && vergeDistance(x,z)>margin && !lots.some(([u,v,,w,angle,kind])=>{
    const dx=x-u,dz=z-v;
    return abs(cos(angle)*dx-sin(angle)*dz)<w/2+1+margin&&(kind==='villa' ? sin(angle)*dx+cos(angle)*dz>-6.3-margin && sin(angle)*dx+cos(angle)*dz<9.7+margin : abs(sin(angle)*dx+cos(angle)*dz)<6+margin);
  });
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
// A shorter crown stands just beyond the outer bedroom post.
for(let p of [[-9.72,6.75,5.03,-.50,.24,false,true,.69],[8.9,5,2.44,-.4,.1,false,false,.74],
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
      c.fillStyle='hsl('+rand(76,112)+' 33% '+clamp(29+(y-dy)*.38+rand(-11,15),12,65)+'%)';
      const l=rand(6,16),b=rand(3,7);
      c.save();c.translate(dx,dy);c.rotate(ang);
      c.beginPath();c.moveTo(-l,0);c.quadraticCurveTo(-.1*l,-b*1.55,l,0);
      c.quadraticCurveTo(.1*l,b*1.48,-l,0);c.fill();
      c.fillStyle='#12291c55';c.beginPath();c.moveTo(-l,0);
      c.quadraticCurveTo(.1*l,b*1.48,l,0);c.fill();
      c.strokeStyle='#d9ddad40';c.lineWidth=.7;c.beginPath();c.moveTo(-l,0);
      c.lineTo(.75*l,0);c.stroke();c.restore();
    }
  }
});
// The scene and planar targets are single-sampled: alpha-to-coverage would
// write fractional foliage alpha, contaminating the lagoon coverage mask.
// Opaque alpha-tested fragments write alpha 1; temporal AA softens cutouts.
const cutout=(map,threshold=.44)=>solid(map,{alphaTest:threshold});
const canopy=cutout(crownMap,.34);
function card(mat,x,y,z,width,height,angle,col,top=col,dx=0,dz=0){
  let u=cos(angle)*width*.5,v=sin(angle)*width*.5;
  if(mat===canopy){
    const reach=width*.5;
    // Test both edges of the full card, including its leaned top edge.
    // These clearances protect the asphalt, gates and drive surfaces.
    if(z+1.14*reach+abs(dz)+.14*abs(dx)>coastRoad(x)-4)for(let i=0;i<=8;i++)for(const t of [0,.5,1]){
      const q=i/4-1,px=x+q*u+t*dx,pz=z+q*v+t*dz;
      if(abs(pz-coastRoad(px))<3.4 || coastDriveDistance(px,pz)<1.25)return;
      for(const [, , gate] of coastPlots)
        if(hypot(px-gate,pz-coastRoad(gate)-4.15)<1.35)return;
    }
    height=min(height,waterfrontCrownLimit(x,z)-y);
    if(height<=0)return;
    if(hypot(x+11.1,z+16.9)<reach+2.65||hypot(x+10.85,z-15.9)<reach+1.2)return;
    if(!plantingSpace(x,z,z>coastRoad(x)+4?.15:reach*.85))return;
  }
  // Embed both ends of grass clumps on the bank, including steep verges.
  const left=mat===canopy?y:grade(x-u,z-v)-.045;
  const right=mat===canopy?y:grade(x+u,z+v)-.045;
  batch(mat).quad(V(x-u,left,z-v),V(x+u,right,z+v),V(x+u+dx,right+height,z+v+dz),V(x-u+dx,left+height,z-v+dz),col,1,1,0,0,top);
}
function thicket(x,z,h,r){
  h=min(h,waterfrontCrownLimit(x,z)-grade(x,z));
  if(h<=.4)return;
  if(!plantingSpace(x,z,r*.85)||hypot(x+10.85,z-15.9)<4.6||hypot(x+11.1,z+16.9)<4.2)return;
  const y=grade(x,z)-.24;
  if(h>r*.9)rod(V(x,y,z),V(x,y+h*.81,z),.21,.1,0x795738,bark,5);
  for(let i=0;i<12;i++){
    const a=rand(0,TAU),d=rand(0,r),cx=x+cos(a)*d,cz=z+sin(a)*d;
    const cy=y+h*(1-.36*d/r)-r*rand(.68,1.2);
    let col=C(0x77947b).lerp(C(0xaaa77a),noise(x*.22,z*.22)).multiplyScalar(rand(.57,1.18)),size=r*rand(1.05,1.96);
    for(let k=0;k<2;k++)card(canopy,cx,cy,cz,size,size,a+k*1.57,col.clone().multiplyScalar(.52),col.clone().multiplyScalar(1.24),rand(-.5,.5),rand(-.5,.5));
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
for(let i=0;i<40;i++)thicket(rand(-24,24),rand(20,37),rand(2.4,5.5),rand(1.9,3.7));
for(let i=0;i<44;i++)thicket(rand(-26,-16),rand(-23,14),rand(3.8,7.4),rand(2.1,4.2));
flush();
// Interlocking crown layers hide the trunks of distant groves. Use just
// three crossed sprays per clump beyond the detailed garden.
function grove(x,z,coastal=false){
  if(!plantingSpace(x,z,coastal?.25:1.9)||z>shoreline(x)-(coastal?1:6))return;
  const y=grade(x,z)-1;
  const height=rand(4,8.6)*(.72+.54*noise(.09*x,.08*z));
  let h=height*(coastal?.9:mix(1,.7,smooth(62,115,z))),r=coastal?rand(3,5.2):rand(5.4,10.2);
  const leaf=C(0x728f79).lerp(C(0xaaa47a),noise(.12*x,.19*z)).multiplyScalar(rand(.7,1.2));
  for(let k=0;k<3;k++){
    const a=k*2.1+rand(-.55,.55);
    card(canopy,x+1.5*cos(a),y,z+1.5*sin(a),r,h*rand(.91,1.36),a,
      leaf.clone().multiplyScalar(.42),leaf.clone().multiplyScalar(1.18),rand(-1,1),rand(-1,1));
  }
}
for(let i=0;i<300;i++)grove(rand(-113,113),rand(32,68));
// Layered coastal groves and palms soften the waterfront compounds.
for(let i=0;i<220;i++){
  const x=rand(-115,115),z=coastRoad(x)+rand(5,17);
  if(noise(x*.065,z*.11)>.48)grove(x,z,true);
}
// Deliberate groves in the wider plot gaps and on the lagoon-side edges.
// Their centers are outside roofs and paths; overlapping crowns shade the lots.
for(const x of [-68,-45,-42,-19,-16,9,11,36,39,43,62,65]){
  for(const offset of [8,18,20])grove(x,coastRoad(x)+offset,true);
  for(const offset of [8,19]){
    const z=coastRoad(x)+offset;
    if(plantingSpace(x,z,.35))palm(x,z,rand(6,9),rand(-.5,.5),rand(-.5,.5),true);
  }
}
// The red-roofed property is particularly heavily screened by vegetation.
for(const x of [44,47,57,60,63])for(const offset of [7,19,21])
  grove(x,coastRoad(x)+offset,true);
for(let i=0;i<95;i++){
  const x=rand(-36,38),z=rand(37,66);
  grove(x,z);
}
// Scattered uphill planting softens the banks around the nearby houses.
for(let i=0;i<170;i++)grove(rand(-105,-42),rand(-58,27));
for(let i=0;i<28;i++){
  const x=rand(-102,-43),z=rand(-52,25);
  if(plantingSpace(x,z,2.5))palm(x,z,rand(5,9),rand(-1,1),rand(-1,1),true);
}
flush();
for(let i=0;i<380;i++)grove(rand(-55,55),rand(-57,-21));
flush();
for(let i=0;i<200;i++)grove(rand()<.5?rand(-45,-18):rand(18,45),rand(-25,34));
flush();
for(let i=0;i<20;i++){
  const x=rand(-75,75),z=rand(38,68);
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
    let across=V(-sin(a),0,cos(a)),light=C(isFern?0xb4c89b:0x718c58).multiplyScalar(rand(.61,1.2));
    const center=t=>base.clone().add(V(extent*cos(a)*t,h*t*(1.85-1.32*t),extent*sin(a)*t));
    const edge=(t,s)=>center(t).addScaledVector(across,s*size*(isFern?.145:.16*sin(PI*t))).add(V(0,isFern?0:-.05*size*sin(PI*t),0));
    for(let k=0;k<4;k++){
      let t=k/4,u=(k+1)/4,lo=light.clone().multiplyScalar(.25+.83*t),hi=light.clone().multiplyScalar(.25+.83*u);
      if(isFern)batch(fern).quad(edge(t,-1),edge(t,1),edge(u,1),edge(u,-1),lo,1,.25,0,t,hi);
      else for(let s of [-1,1])batch(ti).quad(center(t),edge(t,s),edge(u,s),center(u),lo,1,.25,0,t,hi);
    }
  }
}
// Low hedge planting along plot frontages, interrupted at each gate.
{
  const saved=seed;
  for(const [cx,width,gate] of coastPlots)for(let x=cx-width/2+.5;x<cx+width/2;x+=1.15){
    if(abs(x-gate)<1.8)continue;
    const z=coastRoad(x)+5;
    plant(x,z,rand(.7,1.05),false);
  }
  seed=saved;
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
    let col=C(0xa9b58b).lerp(C(0xd7d2aa),patch).multiplyScalar(rand(.71,1.1));
    let mat=wild>.48&&rand()<.18?blooms:grass;
    // The near cut is mostly grasses and trailing vegetation, not flowers.
    if(z>-1&&z<6.5&&abs(x)<9.3)mat=grass;
    // Retain the random draws while opening the sheltered central dirt cut.
    const covered=z>.85&&z<3.85&&x> -3.3&&x<2.8;
    for(let k=0;k<2;k++){
      const width=min(clearance*1.8,rand(.48,.92));
      if(!covered||noise(x*1.7,z*1.9)>.68)card(mat,x,y,z,width,h,a+k*1.57,col.clone().multiplyScalar(.32),col);
    }
    if(wild>.52&&rand()<.052&&(z>2.25||abs(x)>9)&&clearance>.6)
      plant(x,z,min(clearance,rand(.43,1.17)*wild),rand()<.74);
  }
  flush();
}

// An uncharted, locally seeded layer on the uphill side of the rear walk.
// Crossed leafy sprays follow the existing grade; their full footprints stay
// clear of the path and house. The separate batch leaves every atlas index and
// the random stream used by the rest of the scene unchanged.
{
  const saved=seed;seed=8372;
  const leafMap=texture(256,256,(c,w,h)=>{
    for(let i=0;i<160;i++){
      const x=rand(12,244),y=rand(26,247),a=rand(-PI,PI);
      const length=rand(7,17),width=rand(3,7);
      c.save();c.translate(x,y);c.rotate(a);
      c.fillStyle='hsl('+rand(78,111)+' '+rand(38,57)+'% '+rand(24,48)+'%)';
      c.beginPath();c.moveTo(-length,0);c.quadraticCurveTo(0,-width*1.5,length,0);
      c.quadraticCurveTo(0,width*1.5,-length,0);c.fill();c.restore();
    }
    for(let i=0;i<4;i++){
      const x=rand(20,236),y=rand(36,210);
      c.fillStyle='#d2a91b';
      for(let k=0;k<5;k++){
        const a=k*TAU/5;c.beginPath();c.ellipse(x+3*cos(a),y+3*sin(a),3,1.8,a,0,TAU);c.fill();
      }
      c.fillStyle='#a66d12';c.beginPath();c.arc(x,y,1.8,0,TAU);c.fill();
    }
  });
  const leaf=cutout(leafMap,.3);leaf.userData.cast=false;leaf.userData.rearPlant=true;
  const foliage=new Batch();
  for(let i=0;i<900;i++){
    const x=rand(-9.1,9.1),z=rand(-19.5,-13.4);
    const patch=fbm(x*.43,z*.51);
    if(rand()>.68+.3*patch)continue;
    const width=rand(.48,.93),height=rand(.22,.48)*(0.8+.5*patch),angle=rand(0,TAU);
    // The two crossed cards fit within this radius, including on bends in the walk.
    const radius=width*.5+.12;
    let clear=true;
    for(const [dx,dz] of [[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius]]){
      const px=x+dx,pz=z+dz;
      if(pz> -12.8||walkDistance(px,pz)<1.08||vergeDistance(px,pz)<.22||!plantingSpace(px,pz,.1)){clear=false;break}
    }
    if(!clear)continue;
    const col=C(0x79935a).lerp(C(0xa0a96b),patch*.52).multiplyScalar(rand(.68,1.02));
    for(let k=0;k<2;k++){
      const a=angle+k*PI/2,u=cos(a)*width*.5,v=sin(a)*width*.5;
      const left=grade(x-u,z-v)-.035,right=grade(x+u,z+v)-.035;
      foliage.quad(V(x-u,left,z-v),V(x+u,right,z+v),V(x+u,right+height,z+v),V(x-u,left+height,z-v),
        col.clone().multiplyScalar(.72),1,1,0,0,col);
    }
  }
  const root=new T.Group();root.name='Rear bank · leafy groundcover';scene.add(root);
  foliage.mesh(leaf,false,true,root);
  seed=saved;
}

// Thin leaves transmit light when viewed from the shaded side.
for(const mat of [fronds,canopy,distantLeaf]){
  const palm=mat===fronds;
  mat.customProgramCacheKey=()=>palm?'coconut':'crown';
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 leafUV; varying vec3 leafPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n leafUV=uv;leafPoint=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader='varying vec2 leafUV; varying vec3 leafPoint;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 dir=normalize(leafPoint-cameraPosition);
      float through=pow(max(dot(dir,normalize(vec3(.45,.245,1.))),0.),4.);
      float indoors=1.-smoothstep(-1.,.2,cameraPosition.z);
      vec3 upNormal=inverseTransformDirection(normal,viewMatrix);
      float tilt=.5+.5*upNormal.y;
      outgoingLight=outgoingLight*vec3(.96,1.,.96)+diffuseColor.rgb*vec3(.72,.83,.49)*
        (.065+.21*through)*(.7+.35*tilt);
      ${palm?`
      float rib=1.-smoothstep(.01,.09,abs(leafUV.x-.5));
      outgoingLight*=.80+.26*leafUV.x+.26*rib+.12*leafUV.y;
      `:''}
      outgoingLight=1.-exp(-outgoingLight*(1.15+.45*indoors));
      float air=smoothstep(45.,260.,distance(leafPoint,cameraPosition))*.14;
      outgoingLight=mix(outgoingLight,vec3(.60,.68,.65),air);
      #include <opaque_fragment>`);
  };
}

// Sun-edge garden: separate uncharted batches and random stream keep the
// existing palms, atlas mesh order and subsequent scene generation intact.
// The covered cut remains bare; the low mounds start outside its front edge.
{
  const saved=seed;seed=310317;
  const vineMap=texture(256,256,(c,w,h)=>{
    for(let i=0;i<350;i++){
      const angle=rand(0,TAU),radius=sqrt(rand()),x=128+cos(angle)*radius*116,y=134+sin(angle)*radius*110,a=rand(0,TAU),l=rand(5,13),b=rand(3,7);
      c.save();c.translate(x,y);c.rotate(a);
      c.fillStyle='hsl('+rand(78,115)+' '+rand(25,45)+'% '+rand(55,78)+'%)';
      c.beginPath();c.moveTo(-l,0);c.quadraticCurveTo(0,-b*1.6,l,0);
      c.quadraticCurveTo(0,b*1.6,-l,0);c.fill();c.restore();
    }
  });
  const lobedMap=texture(128,128,(c)=>{
    c.fillStyle='#a9c095';c.beginPath();c.moveTo(64,119);
    c.quadraticCurveTo(52,99,29,98);c.quadraticCurveTo(14,96,24,85);
    c.quadraticCurveTo(33,76,23,68);c.quadraticCurveTo(9,54,29,55);
    c.quadraticCurveTo(45,58,42,44);c.quadraticCurveTo(39,24,52,35);
    c.quadraticCurveTo(63,46,68,27);c.quadraticCurveTo(77,8,81,30);
    c.quadraticCurveTo(81,48,96,44);c.quadraticCurveTo(116,39,103,57);
    c.quadraticCurveTo(96,67,111,73);c.quadraticCurveTo(123,82,105,86);
    c.quadraticCurveTo(80,88,76,106);c.closePath();c.fill();
    c.save();c.clip();
    for(let i=0;i<36;i++){
      c.fillStyle=i%2?'#e4edcf18':'#537a5220';c.beginPath();
      c.ellipse(rand(20,108),rand(27,106),rand(4,15),rand(2,7),rand(-1,1),0,TAU);c.fill();
    }
    c.restore();
    c.strokeStyle='#d0dfbf';c.lineWidth=.7;c.beginPath();c.moveTo(64,119);c.lineTo(72,35);
    c.moveTo(68,85);c.lineTo(36,65);c.moveTo(69,76);c.lineTo(96,54);c.moveTo(67,96);c.lineTo(39,88);c.stroke();
  });
  const needleMap=texture(256,256,(c)=>{
    for(let i=0;i<65;i++){
      const x=rand(38,218),y=rand(35,215),r=rand(8,25);
      c.fillStyle='hsla('+rand(85,130)+' 18% '+rand(48,68)+'% / .4)';
      c.beginPath();c.ellipse(x,y,r,r*rand(.38,.75),rand(-1,1),0,TAU);c.fill();
    }
    for(let i=0;i<420;i++){
      const x=rand(22,234),y=rand(20,238),length=rand(12,37);
      c.strokeStyle='hsla('+rand(85,130)+' '+rand(10,25)+'% '+rand(55,76)+'% / .8)';c.lineWidth=rand(.7,1.5);
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+rand(-12,12),y+length*.45,x+rand(-18,18),y+length);c.stroke();
    }
  });
  const vine=cutout(vineMap,.3),lobed=cutout(lobedMap,.35),stem=solid(null);
  const needle=cutout(needleMap,.24);
  const low=new Batch(),leaves=new Batch(),stems=new Batch(),needles=new Batch(),shrubs=new Batch();
  const root=new T.Group();root.name='Garden · sun-edge vegetation';scene.add(root);
  // Small overlapping cards have grade-following bases, so even on the slope
  // they emerge from the soil rather than forming a suspended green wall.
  for(let i=0;i<1250;i++){
    const x=rand(-12,12),z=rand(3.3,18),patch=fbm(x*.38,z*.43);
    if(z<5.3&&abs(x)<6.2)continue;
    if(rand()>.48+.47*patch)continue;
    const width=rand(.42,.9),height=rand(.18,.48)*(0.8+patch*.5),a=rand(0,TAU),radius=width*.5;
    if(vergeDistance(x,z)<radius+.36)continue;
    let clear=true;
    for(const [dx,dz] of [[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius]]){
      const px=x+dx,pz=z+dz;
      if((pz<5.3&&abs(px)<6.2)||vergeDistance(px,pz)<.3||!plantingSpace(px,pz,.12)||hypot(px+10.85,pz-15.9)<1.5){clear=false;break}
    }
    if(!clear)continue;
    const col=C(0xc5d6ad).lerp(C(0xe0e7c2),patch*.45).multiplyScalar(rand(.85,1.05));
    for(let k=0;k<2;k++){
      const angle=a+k*PI/2,u=cos(angle)*radius,v=sin(angle)*radius;
      const left=grade(x-u,z-v)-.035,right=grade(x+u,z+v)-.035;
      low.quad(V(x-u,left,z-v),V(x+u,right,z+v),V(x+u,right+height,z+v),V(x-u,left+height,z-v),col.clone().multiplyScalar(.67),1,1,0,0,col);
    }
  }
  // Irregular clumps hug the cut edge. Density fades under cover, and
  // growth stays low near the central terrace while rising at the sides.
  for(const [cx,cz,rx,rz] of [[-3.65,1.95,.65,.42],[-5.2,2.25,1.05,.65],[-6.8,3.4,1.5,1.1],[-8,4.6,1.3,1.05],[3.5,1.95,.55,.4],[4.45,2.35,.8,.55],[6.2,3.45,1.3,1.1],[7.5,4.7,1.2,.9]]){
    for(let i=0;i<100;i++){
      const angle=rand(0,TAU),r=sqrt(rand()),x=cx+cos(angle)*r*rx,z=cz+sin(angle)*r*rz;
      const width=rand(.23,.56),radius=width*.5,height=rand(.1,.32)*(1+.55*(1-r));
      if(z<1.48||vergeDistance(x,z)<radius+.3||!plantingSpace(x,z,radius+.1))continue;
      if([[-8.24,.84],[-4.65,.84],[4.16,.84],[8.24,.84],[-3.06,1.34],[2.56,1.34]].some(([px,pz])=>hypot(x-px,z-pz)<radius+.32))continue;
      const col=C(0xc0d3a5).lerp(C(0xe0e7c1),rand(0,.45)).multiplyScalar(rand(.82,1.05));
      for(let k=0;k<2;k++){
        const a=angle+k*PI/2,u=cos(a)*radius,v=sin(a)*radius;
        const l=grade(x-u,z-v)-.035,rr=grade(x+u,z+v)-.035;
        low.quad(V(x-u,l,z-v),V(x+u,rr,z+v),V(x+u,rr+height,z+v),V(x-u,l+height,z-v),col.clone().multiplyScalar(.65),1,1,0,0,col);
      }
    }
  }
  // Broken clusters on the downhill edge veil water from below; their tops
  // stay well below the deck and leave gaps rather than forming a hedge.
  for(const [cx,cz] of [[-2.8,9],[-.1,10.5],[3.4,9.4],[5.8,10.8],[8.3,8.5]]){
    for(let j=0;j<7;j++){
      const x=cx+rand(-.9,.9),z=cz+rand(-.65,.65),w=rand(.8,1.5),h=rand(.8,1.5),a=rand(0,TAU);
      if(vergeDistance(x,z)<w*.5+.4||!plantingSpace(x,z,w*.5))continue;
      const y=grade(x,z)-.06,col=C(0xb1c89a).multiplyScalar(rand(.8,1.08));
      for(let k=0;k<2;k++){
        const ang=a+k*PI/2,u=cos(ang)*w*.5,v=sin(ang)*w*.5;
        const l=grade(x-u,z-v)-.04,r=grade(x+u,z+v)-.04;
        shrubs.quad(V(x-u,l,z-v),V(x+u,r,z+v),V(x+u,r+h,z+v),V(x-u,l+h,z-v),col.clone().multiplyScalar(.8),1,1,0,0,col);
      }
    }
  }
  // A five-sided tapered stem stays visible from every camera direction.
  function twig(a,b,r0,r1,color,bt=stems){
    const axis=b.clone().sub(a).normalize(),ref=abs(axis.y)<.9?V(0,1,0):V(1,0,0);
    const u=ref.clone().cross(axis).normalize(),v=axis.clone().cross(u).normalize();
    for(let k=0;k<5;k++){
      const t=k*TAU/5,s=(k+1)*TAU/5;
      const offset=(p,r,ang)=>p.clone().addScaledVector(u,r*cos(ang)).addScaledVector(v,r*sin(ang));
      bt.quad(offset(a,r0,t),offset(a,r0,s),offset(b,r1,s),offset(b,r1,t),color);
    }
  }
  // Small runners sit just outside the front and outboard pier faces. Their
  // leaves stay in those face planes, clear of the concrete and the cut.
  {
    const runnerSeed=seed;seed=121179;
    const start=stems.pos.length/3;
    for(const [x,side] of [[-3.06,-1],[2.56,1]])for(let face=0;face<2;face++)for(let n=0;n<2;n++){
      // Rock reaches the outboard face of the right-hand pier; use its
      // exposed front face only, and leave that contact with the cut bare.
      if(side>0&&face===1)continue;
      const z=1.34,offset=.171,baseY=grade(x+side*.18,z+offset)-.01;
      const height=rand(.18,.52),shift=rand(-.055,.055),color=C(0x71875b).multiplyScalar(rand(.82,1.03));
      const point=t=>face===0?V(x+side*(.075+shift*t),baseY+height*t,z+offset):V(x+side*offset,baseY+height*t,z+.025+shift*t);
      for(let j=0;j<5;j++)twig(point(j/5),point((j+1)/5),.0045*(1-j*.14),.0035*(1-j*.14),color);
      for(let j=1;j<7;j++){
        const t=j/7,p=point(t),s=j%2?1:-1,size=rand(.018,.035)*(1-.45*t);
        const tangent=face===0?V(s,0,0):V(0,0,s);
        const tip=p.clone().addScaledVector(tangent,size*2).add(V(0,size*.4,0));
        const mid=p.clone().lerp(tip,.58),up=V(0,size*.55,0),leaf=C(0x87a26d).multiplyScalar(rand(.8,1.05));
        stems.quad(p,mid.clone().add(up),tip,mid.clone().sub(up),leaf);
      }
    }
    root.userData.pierRunnerRange=[start,stems.pos.length/3];seed=runnerSeed;
  }
  // Thin-stemmed lobed saplings mark the transition, kept below the deck
  // sightline and away from the undercroft, paths and existing landmarks.
  for(const [x,z,h] of [[-4.85,2.5,1.35],[3.35,1.84,1.3],[-7.7,6.1,1.7],[6.7,7.2,1.45],[-8.2,11.2,1.8],[7.4,12.1,1.55],[-4.8,14.5,1.35]]){
    if(vergeDistance(x,z)<1||!plantingSpace(x,z,.8))continue;
    const y=grade(x,z)-.04,lean=rand(-.18,.18),base=V(x,y,z),top=V(x+lean,y+h,z);
    const sc=C(0x82905c);twig(base,top,.027,.012,sc);
    for(let j=0;j<9;j++){
      const a=j*2.4+rand(-.25,.25),t=.3+.075*j,reach=rand(.18,.38),size=rand(.19,.31);
      const p=base.clone().lerp(top,t).add(V(cos(a)*reach,rand(-.08,.09),sin(a)*reach));
      const side=V(-sin(a)*size,0,cos(a)*size),up=V(cos(a)*size*rand(.25,.85),size*rand(.25,.48),sin(a)*size*rand(.25,.85));
      const col=C(0xd2e1bd).multiplyScalar(rand(.84,1.06));
      leaves.quad(p.clone().sub(side).sub(up),p.clone().add(side).sub(up),p.clone().add(side).add(up),p.clone().sub(side).add(up),col);
      const branch=base.clone().lerp(top,t),leafBase=p.clone().sub(up);
      twig(branch,leafBase,.012,.006,sc);
    }
  }
  // Airy grey-green crowns sit behind the coconut layer, with gaps between
  // sprays. Their bases are outside roads and have walking collision boxes.
  for(const [x,z,h] of [[11.5,18,11.3],[13.8,21,15.35],[15.5,24,12.2]]){
    if(!plantingSpace(x,z,2.2)||vergeDistance(x,z)<2.2)continue;
    const y=grade(x,z)-.12,top=V(x+.45,y+h,z+.2),base=V(x,y,z),col=C(0x788777);
    twig(base,top,.15,.045,col);obstacle(x,z,.5,.5);
    for(let j=0;j<26;j++){
      const a=rand(0,TAU),sample=rand(.46,.96),t=j===25?.97:.55+(sample-.46)*.82;
      // Broaden the middle of the crown without stretching its leaf cards;
      // the final overlapping tuft covers the tapered upper twig.
      const spread=j===25?.18:2.35*sin(PI*clamp((t-.35)/.75));
      const p=base.clone().lerp(top,t).add(V(rand(-1,1)*spread,rand(-.3,.3),rand(-1,1)*spread));
      const branch=base.clone().lerp(top,max(.2,t-.12));twig(branch,p,.045,.012,col);
      const w=rand(1.5,3),hh=rand(1.4,2.8),u=cos(a)*w/2,v=sin(a)*w/2;
      const leaf=col.clone().multiplyScalar(rand(.8,1.2)*2.1);leaf.b*=1.07;
      needles.quad(V(p.x-u,p.y-hh/2,p.z-v),V(p.x+u,p.y-hh/2,p.z+v),V(p.x+u,p.y+hh/2,p.z+v),V(p.x-u,p.y+hh/2,p.z-v),leaf);
    }
  }
  for(const mat of [vine,lobed,stem,needle]){mat.userData.cast=false;mat.userData.rearPlant=true;}
  low.mesh(vine,false,true,root);leaves.mesh(lobed,false,true,root);stems.mesh(stem,false,true,root);needles.mesh(needle,false,true,root);shrubs.mesh(vine,false,true,root);
  // Low downhill crowns veil the water from the under-deck viewpoint while
  // keeping their trunks and skirts below the elevated garden camera.
  for(const spec of [[-2.75,12.35,4.6,.62,.44,false,true,.86,{count:27,spread:1.05,droop:4.3,shade:.7,skirt:17,skirtDrop:1.2,fruit:16,fruitRadius:.16,ribScale:.55,ribColor:0x6f8050}],[7.65,13.4,5.56,-.48,.32,false,true,.8,{count:22,spread:1,droop:3.65,shade:.78,skirt:12,fruit:13,fruitRadius:.15,ribScale:.58,ribColor:0x718455}]]){
    const [x,z]=spec;
    if(!plantingSpace(x,z,1.4)||vergeDistance(x,z)<1.4)continue;
    const start=scene.children.length;
    palm(...spec);
    for(const mesh of scene.children.slice(start)){mesh.userData.gardenPalm=x;root.add(mesh);}
  }
  // Irregular, small-leaf sprays rise above the low mats in staggered arcs.
  // Their uneven tops veil the low viewpoint but remain below deck eye level.
  {
    const thicketSeed=seed;seed=179632;
    const sprays=new Batch(),branches=new Batch();
    for(const [cx,cz,top] of [[-.5,8.7,-.48],[1,9.7,-.18],[2.4,8.35,-.58],[3.7,9.5,-.12],[5.2,8.8,-.38],[6.4,10,-.55]]){
      if(vergeDistance(cx,cz)<1.15||!plantingSpace(cx,cz,.9))continue;
      const base=V(cx,grade(cx,cz)-.04,cz),height=top-base.y;
      if(height<.9)continue;
      twig(base,base.clone().add(V(0,height*.7,0)),.033,.012,C(0x829268),branches);
      for(let j=0;j<18;j++){
        const a=rand(0,TAU),radius=rand(.1,1),x=cx+cos(a)*radius,z=cz+sin(a)*radius*.7;
        if(vergeDistance(x,z)<.55||!plantingSpace(x,z,.2))continue;
        const w=rand(.48,.95),h=rand(.48,.9),peak=top-rand(0,.6)-.18*radius;
        const y=max(grade(x,z)+.14,peak-h),center=V(x,y+h*.4,z),branch=base.clone().lerp(V(cx,top,cz),rand(.3,.65));
        twig(branch,center,.018,.006,C(0x829268),branches);
        const col=C(0xc1d5a9).multiplyScalar(rand(.78,1.03));
        for(let k=0;k<2;k++){
          const angle=a+k*PI/2,u=cos(angle)*w*.5,v=sin(angle)*w*.5;
          sprays.quad(V(x-u,y,z-v),V(x+u,y,z+v),V(x+u,y+h,z+v),V(x-u,y+h,z-v),col.clone().multiplyScalar(.79),1,1,0,0,col);
        }
        if(j%3===0){
          const lowerY=max(grade(x,z)+.12,y-rand(.25,.55)),w2=w*rand(.55,.9),h2=rand(.38,.68),u=cos(a)*w2*.5,v=sin(a)*w2*.5;
          const shade=C(0x93ad80).multiplyScalar(rand(.76,.98));
          sprays.quad(V(x-u,lowerY,z-v),V(x+u,lowerY,z+v),V(x+u,lowerY+h2,z+v),V(x-u,lowerY+h2,z-v),shade.clone().multiplyScalar(.8),1,1,0,0,shade);
        }
      }
    }
    const sprayMesh=sprays.mesh(vine,false,true,root);sprayMesh.name='Garden · layered thickets';
    branches.mesh(stem,false,true,root);seed=thicketSeed;
  }
  seed=saved;
}
