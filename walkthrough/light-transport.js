'use strict';
// Switchable diffuse light transport for the empty shell.
function villaLightOccluded(a,b,walls){
  return villaLightRayOccluded(a.x,a.y,a.z,b.x,b.y,b.z,walls);
}
function villaLightRayOccluded(ax,ay,az,bx,by,bz,walls){
  for(const w of walls){
    const start=w.side?ax:az,end=w.side?bx:bz;
    if(w.line<=Math.min(start,end)||w.line>=Math.max(start,end))continue;
    const d=end-start;
    if(Math.abs(d)<1e-8)continue;
    const t=(w.line-start)/d;
    if(t<=.001||t>=.999)continue;
    const along=w.side?az+t*(bz-az):ax+t*(bx-ax);
    const y=ay+t*(by-ay);
    if(along>w.m&&along<w.n&&y>w.lo&&y<w.hi)return true;
  }
  return false;
}
// A ray of this length cannot reach panels outside this horizontal box.
function villaLightNearbyWalls(walls,x,z,r){
  return walls.filter(w=>Math.abs(w.line-(w.side?x:z))<r&&
    w.n>(w.side?z:x)-r&&w.m<(w.side?z:x)+r);
}
function villaLightPatch(lamp,walls,width,height,scale=4,roof=null){
  const patches=[],step=1.2,reach=lamp.r+3.5;
  walls=villaLightNearbyWalls(walls,lamp.x,lamp.z,reach);
  const directWalls=villaLightNearbyWalls(walls,lamp.x,lamp.z,lamp.r);
  function addPatch(x,y,z,nx,ny,nz,area,albedo=.58){
    const dx=lamp.x-x,dy=lamp.y-y,dz=lamp.z-z,d2=dx*dx+dy*dy+dz*dz;
    const facing=(dx*nx+dy*ny+dz*nz)/Math.sqrt(Math.max(d2,1e-6));
    if(facing<=0||d2>lamp.r*lamp.r||villaLightOccluded(lamp,{x,y,z},walls))return;
    const incoming=lamp.power*.8*Math.pow(1-d2/(lamp.r*lamp.r),2)/(1+.32*d2);
    patches.push({x,y,z,nx,ny,nz,energy:incoming*facing*area*albedo/Math.PI,
      walls:villaLightNearbyWalls(walls,x,z,4.5)});
  }
  for(let x=Math.floor((lamp.x-lamp.r)/step)*step;x<=lamp.x+lamp.r;x+=step)
    for(let z=Math.floor((lamp.z-lamp.r)/step)*step;z<=lamp.z+lamp.r;z+=step)
      if(!walls.some(w=>Math.abs((w.side?x:z)-w.line)<.06&&
        (w.side?z:x)>w.m&&(w.side?z:x)<w.n&&w.lo<.10&&w.hi>.10))
        addPatch(x,.10,z,0,1,0,step*step);
  if(roof)for(let x=Math.floor((lamp.x-lamp.r)/step)*step;x<=lamp.x+lamp.r;x+=step)
    for(let z=Math.floor((lamp.z-lamp.r)/step)*step;z<=lamp.z+lamp.r;z+=step){
      const y=roof(x,z);
      if(y!==null&&!walls.some(w=>Math.abs((w.side?x:z)-w.line)<.06&&
        (w.side?z:x)>w.m&&(w.side?z:x)<w.n&&w.lo<y-.06&&w.hi>y-.06))
        addPatch(x,y-.06,z,0,-1,0,step*step,.24);
    }
  for(const w of walls){
    const perpendicular=(w.side?lamp.x:lamp.z)-w.line;
    if(Math.abs(perpendicular)>lamp.r||Math.abs(perpendicular)<.02)continue;
    const lo=Math.max(w.m,(w.side?lamp.z:lamp.x)-lamp.r),hi=Math.min(w.n,(w.side?lamp.z:lamp.x)+lamp.r);
    const count=Math.ceil((hi-lo)/step);
    if(count<=0)continue;
    const length=(hi-lo)/count,sign=Math.sign(perpendicular);
    for(let i=0;i<count;i++)for(const y of [.75,1.85]){
      if(y<=w.lo||y>=w.hi)continue;
      const along=lo+(i+.5)*length;
      // Offset into the illuminated side to avoid self-intersection.
      addPatch(w.side?w.line+sign*.015:along,y,w.side?along:w.line+sign*.015,
        w.side?sign:0,0,w.side?0:sign,length*1.1);
    }
  }
  const result=[],radius=lamp.r+3.5;
  const imin=Math.max(0,Math.floor((lamp.x+10-radius)*scale)),imax=Math.min(width,Math.ceil((lamp.x+10+radius)*scale));
  const jmin=Math.max(0,Math.floor((lamp.z+11-radius)*scale)),jmax=Math.min(height,Math.ceil((lamp.z+11+radius)*scale));
  // Compute each direct sample once, then visit only the tight rectangle of
  // each reflector. Float64 preserves the original ordered per-patch sums.
  const columns=imax-imin,rows=jmax-jmin,levels=new Float64Array(columns*rows*4);
  const roofHeights=new Float64Array(columns*rows);
  for(let j=jmin;j<jmax;j++)for(let i=imin;i<imax;i++){
    const x=(i+.5)/scale-10,z=(j+.5)/scale-11,dx=x-lamp.x,dz=z-lamp.z,d=dx*dx+dz*dz;
    const cell=(j-jmin)*columns+i-imin,roofY=roof&&roof(x,z);
    const high=roofY===null||roofY===false?4.2:roofY||4.2;
    roofHeights[cell]=high;
    if(d>=lamp.r*lamp.r)continue;
    const fall=lamp.power*.8*Math.pow(1-d/(lamp.r*lamp.r),2);
    for(let layer=0;layer<4;layer++){
      const y=layer===0?.1:layer===1?1.25:layer===2?2.53:high;
      if(!villaLightRayOccluded(lamp.x,lamp.y,lamp.z,x,y,z,directWalls))
        levels[4*cell+layer]=fall/(1+.35*(y-lamp.y)**2+.32*d);
    }
  }
  for(const p of patches){
    const pi0=Math.max(imin,Math.floor((p.x+10-4.5)*scale)),pi1=Math.min(imax,Math.ceil((p.x+10+4.5)*scale));
    const pj0=Math.max(jmin,Math.floor((p.z+11-4.5)*scale)),pj1=Math.min(jmax,Math.ceil((p.z+11+4.5)*scale));
    for(let j=pj0;j<pj1;j++)for(let i=pi0;i<pi1;i++){
      const x=(i+.5)/scale-10,z=(j+.5)/scale-11,ax=x-p.x,az=z-p.z;
      if(ax*ax+az*az>20.25)continue;
      if(p.ny===0&&ax*p.nx+az*p.nz<=0)continue;
      const cell=(j-jmin)*columns+i-imin;
      for(let layer=0;layer<4;layer++){
        const y=layer===0?.1:layer===1?1.25:layer===2?2.53:roofHeights[cell],ay=y-p.y;
        if(p.ny!==0&&ay*p.ny<=0)continue;
        const d2=ax*ax+ay*ay+az*az;
        if(d2>20.25||d2<1e-8)continue;
        const cosine=(ax*p.nx+ay*p.ny+az*p.nz)/Math.sqrt(d2);
        if(cosine<=0||villaLightRayOccluded(p.x,p.y,p.z,x,y,z,p.walls))continue;
        levels[4*cell+layer]+=p.energy*cosine/(.45+d2)*Math.pow(1-d2/20.25,2);
      }
    }
  }
  for(let j=jmin;j<jmax;j++)for(let i=imin;i<imax;i++){
    const index=4*((j-jmin)*columns+i-imin);
    if(levels[index]>0||levels[index+1]>0||levels[index+2]>0||levels[index+3]>0)
      result.push(4*(j*width+i),levels[index],levels[index+1],levels[index+2],levels[index+3]);
  }
  return result;
}
function writeVillaLightField(source,target,toHalf){
  for(let i=0;i<source.length;i++){
    const v=Number.isFinite(source[i])?Math.max(0,Math.min(source[i],65504)):0;
    // The byte fallback is linear over [0,1]; it clips HDR only when half
    // floats are unavailable, without changing the shader interface.
    target[i]=toHalf?toHalf(v):Math.round(255*Math.min(1,v));
  }
}
