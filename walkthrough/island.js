'use strict';
// Terrain and roads are procedural approximations around the house.
const seaLevel=-18.5;
const coastRoad=x=>75-.14*x;
const shoreline=x=>coastRoad(x)+23.5+1.1*sin(.05*x)+.4*sin(.11*x);
const alongRoad=(x,z)=>.768*(x+16)+.64*(z+2);
const acrossRoad=(x,z)=>.64*(x+16)-.768*(z+2);
const siteRoads=[
  [[23,coastRoad(23),-16.5],[18,48,-14.7],[10,34,-12.4],
   [-22,5,-.6],[-54,-22,5.3],
   [-56,-37,8.0],[-52,-47,10],[-43,-52,11.3],[-20,-50,13.6],
   [-7,-56,15],[0,-70,17],[-4,-90,20],[-10,-110,23]],
  [[-54,-22,5.3],[-63,-17,5.5],[-70,-10,5.65],[-80,5,5.65]],
  [[-19.3,7.45,-1.6],[-16,-2,-.9]],
  [[-27,-50,12.9],[-27,-47.8,12.66]],
  [[-68,-8,5.6],[-65,-5,5.66]],
  [[-80,5,5.65],[-79,10,5.66]]
];
function roadSample(x,z){
  // The road footprint is the union of the segment corridors. Blend grades
  // and widths within the terrain influence zone so junctions remain smooth.
  let edge=Infinity,nearest=Infinity,nearestHeight=0,nearestWidth=2.14;
  let weight=0,heightSum=0,widthSum=0;
  for(const [lineIndex,line] of siteRoads.entries())for(let i=1;i<line.length;i++){
    const [ax,az,ay]=line[i-1],[bx,bz,by]=line[i];
    const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz));
    const ex=x-ax-t*dx,ez=z-az-t*dz,d2=ex*ex+ez*ez;
    const width=lineIndex<2?2.14:1.35;
    // Distant candidates cannot change the union edge or influence grading.
    if(d2<144||d2<nearest||(edge+width>0&&d2<(edge+width)**2)){
      const d=sqrt(d2),h=mix(ay,by,t);
      edge=min(edge,d-width);
      if(d2<nearest){nearest=d2;nearestHeight=h;nearestWidth=width;}
      if(d2<144){
        const w=(1-d2/144)**2;
        weight+=w;heightSum+=w*h;widthSum+=w*width;
      }
    }
  }
  const width=weight?widthSum/weight:nearestWidth;
  return {distance:edge+width,height:weight?heightSum/weight:nearestHeight,width};
}
function roadOffset(x,z){const r=roadSample(x,z);return r.distance-r.width+2.14;}
function parkingEdge(x,z){
  return max(abs(alongRoad(x,z))-2.88,abs(acrossRoad(x,z)+.56)-3.36);
}
// A worn path curves round the back corner and meets the entry step.
const walkLine=[[-14.6,-4],[-12.1,-7.3],[-10.6,-9.6],[-8.8,-10.95],[-6.5,-11.13],[-4.6,-11],[-3.92,-10.51]];
function walkDistance(x,z){
  if(z>2||z< -17||x>2||x< -21)return Infinity;
  let best=Infinity;
  for(let i=1;i<walkLine.length;i++){
    const [u,v]=walkLine[i-1],dx=walkLine[i][0]-u,dz=walkLine[i][1]-v;
    const t=clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz));
    best=min(best,(x-u-t*dx)**2+(z-v-t*dz)**2);
  }
  return sqrt(best);
}
function vergeDistance(x,z){
  return min(max(abs(roadOffset(x,z))-2.18,z-coastRoad(x)),parkingEdge(x,z),
    walkDistance(x,z)-.62,abs(z-coastRoad(x))-3.3);
}
function grade(x,z,roadInfo=null){
  // Keep the cut behind the inboard piers and the level bench under the deck.
  const r=abs(x+.25),bank=smooth(3,6.9,r),side=smooth(8.35,12,r);
  let y=-.14+smooth(-6.5,.8,z)*mix(-.45,-.15,bank);
  y=mix(y,mix(-2.31,-.53,bank),smooth(-.4,1.52,z));
  y=mix(y,-2.49,smooth(3.85,8.8,z));
  const rough=max(side,smooth(4.2,9,z),smooth(11,15,-z));
  y+=rough*(1.35*(fbm(x*.14,z*.15)-.5)+.055*sin(x*3)*cos(z*3.4));
  y+=side*(.25+.6*noise(2+x*.24,z*.2))*smooth(-9,-2,z);
  // An irregular uphill bank, a steep planted slope, then the coastal shelf.
  const rise=max(0,-z-11.3+1.3*sin(x*.38));
  y+=min(rise,32+.14*rise)*(.49+.085*noise(x*.1,z*.1))*smooth(0,3,rise);
  y+=smooth(11,33,r)*(1.4+2.7*noise(x*.055,z*.086));
  y-=max(0,z-8.8)*.435;
  y=mix(y,-14.5-.046*(z-40)+.9*(noise(x*.13,z*.13)-.5),smooth(27,49,z));
  // Cut level benches into the banks for the neighbouring houses.
  for(const [cx,cz,floorY,w,angle,kind] of lots){
    const dx=x-cx,dz=z-cz,u=cos(angle)*dx-sin(angle)*dz,v=sin(angle)*dx+cos(angle)*dz;
    const edge=max(abs(u)-w/2-.35,kind==='villa'?max(-v-5.4,v-9.05):abs(v)-5.2);
    if(edge<6)y=mix(y,floorY-.24-.085*max(0,v),smooth(6,0,edge));
  }
  const a=alongRoad(x,z),roadSampleAt=roadInfo||roadSample(x,z),d=roadSampleAt.distance-roadSampleAt.width+2.14,pad=parkingEdge(x,z);
  const roadY=roadSampleAt.height;
  y=mix(y,roadY-.035*d,smooth(8.4,2.36,d));
  // Shallow parking apron and a gentle rise to the rear landing.
  const padY=-.84+.038*acrossRoad(x,z)-.03*a;
  y=mix(y,padY,smooth(2.4,0,pad)*smooth(2.13,4.72,d));
  y=mix(y,-.14-.62*smooth(-10,-15,x),smooth(1.65,.66,walkDistance(x,z)));
  const road=coastRoad(x),beach=shoreline(x);
  y=mix(y,-16.52-.01*abs(z-road),smooth(10,3.5,abs(z-road)));
  y=mix(y,seaLevel+1.15+.44*noise(x*.15,z*.19),smooth(road+3,road+18,z));
  return mix(y,seaLevel+(beach-z)*.19,smooth(beach-10,beach-4,z));
}
// Other building pads use the same terrain function as the vegetation.
const lots=[[-30,-38,13,16,-.1,'villa'],[-66,0,6,11,.7,'cottage'],[-82,18,6,11,.4,'cottage']];
// Generic waterfront buildings, varied in size and roof shape.
const coastHomes=[
  // Along the road: stepped white, brown L, cream hall, silver hips, red roofs.
  [-58,13,12,7,.1,0xe8e9e1,'silver'],
  [-32,14,11,7,.1,0x66544d,'white'],
  [-5,14,14,7,.1,0xd4cdb5,'brown'],
  [21,13,14,7,.1,0xb9c0be,'red'],
  [50,15,11,7,.1,0x884c42,'cream'],
  [-80,12.4,5.8,4.5,-.08,0xc6b6a6,'simple'],
  [44,-8.3,5.2,4.2,.04,0xdce4dc,'simple'],
  [45,-14.6,7,4.8,-.1,0xb5c9c5,'simple'],
  [41,-23.7,6,4.6,.08,0xe7e6d9,'simple'],
  [73,-18.7,5.8,4.2,.04,0xe0e2da,'simple']
].map(([x,offset,w,d,a,c,kind])=>[x,coastRoad(x)+offset,w,d,a,c,kind]);
// Each plot has an opening onto the paved road and a short inland-to-house drive.
const coastPlots=[[-58,19,-56],[-32,19,-29],[-5,21,0],[21,20,26],[50,20,54]];
function coastDriveDistance(x,z){
  let distance=Infinity;
  for(const [cx,width,gate] of coastPlots){
    const t=clamp((z-coastRoad(gate)-4.1)/5.8);
    const u=mix(gate,cx,t),v=coastRoad(u)+4.1+5.8*t;
    distance=min(distance,hypot(x-u,z-v));
  }
  return distance;
}

function grid(nx,nz,point,material,cast,receive){
  let bt=new Batch();
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const [p,u,v,col]=point(i/nx,j/nz);
    const k=bt.pos.length/3;
    bt.vert(p,u,v,col);
    if(i&&j)bt.idx.push(k-nx-2,k-1,k,k-nx-2,k,k-nx-1);
  }
  return bt.mesh(material,cast,receive);
}
const earthMap=texture(512,512,(c,w,h)=>{
  c.fillStyle='#bcb7aa';c.fillRect(0,0,w,h);
  for(let i=0;i<78000;i++){
    c.fillStyle=rand()>.5?'#3226057a':'#fff0ca80';
    let x=rand(0,w),y=rand(0,h);
    c.fillRect(x,y,rand(.7,2.2),rand(.5,6));
  }
  grain(c,w,h,33);
});
// Concentrate samples around the walkable site. The same continuous surface
// carries gravel, worn tracks and vegetation, even across changes in slope.
function terrainAxis(start,lo,hi,end){
  const axis=[];
  for(let i=start;i<end;){
    axis.push(i);
    i+=i>=lo&&i<hi ? (i>=-21&&i<21 ? 1/3 : 1) : min(6,1+floor(max(lo-i,i-hi)/16));
  }
  return axis.concat(end);
}
const widths=terrainAxis(-230,-105,105,230),depths=terrainAxis(-110,-100,110,171);
grid(widths.length-1,depths.length-1,(s,t)=>{
  const x=widths[Math.round(s*(widths.length-1))],z=depths[Math.round(t*(depths.length-1))];
  const roadInfo=roadSample(x,z),mottling=fbm(x*.49,z*.49),road=roadInfo.distance-roadInfo.width+2.14,coastal=abs(z-coastRoad(x));
  let col=C(0x637b4a).lerp(C(0xb0aa71),clamp(1.45*mottling-.30));
  const forest=max(smooth(20,42,z),smooth(16,39,-z),smooth(15,38,abs(x)));
  col.lerp(C(0x435e48).lerp(C(0x899474),fbm(.09*x,.09*z)),forest);
  const track=smooth(.98,.39,walkDistance(x,z)+.45*(mottling-.5));
  const gravel=smooth(.32,-.05,min(road-2.14,parkingEdge(x,z))+.54*(mottling-.5));
  const worn=smooth(.66,.17,abs(road-.94));
  col.lerp(C(0xffcd94),track);
  col.lerp(C(0xc9af94).lerp(C(0xffdfb4),.23+.38*worn+.25*mottling),gravel);
  col.lerp(C(0x777773),smooth(4.2,3.1,coastal));
  col.lerp(C(0xffe0b4),smooth(-6,-2,z-shoreline(x)));
  col.multiplyScalar(.45+.55*max(smooth(2,5,z),smooth(7,9,abs(x)),smooth(8.5,10,-z)));
  return [V(x,grade(x,z,roadInfo),z),x/2.4,z/2.4,col];
},solid(earthMap),false,true);

const asphalt=solid(null),roadPaint=solid(null),shoulder=solid(null);
function coastStrip(offsetA,offsetB,mat,color,lift){
  const bt=batch(mat);
  for(let x=-150;x<150;x+=1){
    const p=(u,v)=>V(u,grade(u,coastRoad(u)+v)+lift,coastRoad(u)+v);
    bt.quad(p(x,offsetA),p(x+1,offsetA),p(x+1,offsetB),p(x,offsetB),C(color),1,1);
  }
}
coastStrip(-3.65,3.65,shoulder,0xaaa79b,.13);
coastStrip(-3.05,3.05,asphalt,0x666b6b,.18);
for(let x=-148;x<148;x+=8){
  const p=(u,v)=>V(u,grade(u,coastRoad(u)+v )+.2,coastRoad(u)+v);
  batch(roadPaint).quad(p(x,-.045),p(x+3,-.045),p(x+3,.045),p(x,.045),C(0xc1c1b4));
}
flush();

// Broken basalt escarpments. Vary ridgeline, local relief and vegetation with aspect.
const rockMap=surface('#cbcebf',46);
const peaks=solid(rockMap);
// Apparent elevation across the bay, in degrees left of the deck axis.
// Compress the distant relief while preserving its angular profile.
const skyline=[[-24,-2],[-15,1],[-5,4],[5,6],[15,8],[25,11],[30,15.6],
  [35,19],[38,18.4],[42,18.7],[45,18],[49,13.5],[54,8],[57,9],[60,5],[67,7],[76,0]];
function ridgeAngle(bearing){
  const i=skyline.findIndex(([a])=>a>=bearing);
  if(i<=0)return 0;
  const [a,h]=skyline[i-1],[b,k]=skyline[i];
  return mix(h,k,(bearing-a)/(b-a));
}
function mountains(center,range,dist,high,width,bay=false){
  grid(bay?224:104,bay?54:27,(s,t)=>{
    const u=(s-.5)*2,ang=center+u*range;
    const r=dist+width*t+fbm(u*8,1)*35;
    let crest=pow(max(0,1-u*u),1.05)*(.79+.13*fbm(5*u,20)+.05*sin(6*u)+.021*sin(21*u));
    crest*=smooth(1,.72,abs(u));
    let ribs=abs(noise(u*16+t*.7,t*2)-.5)*.19+abs(fbm(u*26,t*5)-.46)*.21;
    let shelf=.09*smooth(.28,.34,t)+.12*smooth(.55,.62,t);
    let ridges=(ribs+.055*fbm(u*67,t*28)-.09)*smooth(0,.38,t)*smooth(1.06,.69,t);
    let h=seaLevel-1+high*crest*(.81*t+shelf+.09*sin(t*PI)+ridges);
    if(bay){
      const angle=ridgeAngle(ang*180/PI);
      const summit=1.59+r*Math.tan(angle*PI/180);
      const crags=(fbm(u*82,t*9)-.5)*.076
        +.095*sin(12*u+3*t)*sin(t*PI);
      h=mix(seaLevel-1,summit,t*.79+shelf+ridges+crags);
      h-=22*smooth(1,.93,s)+22*smooth(.06,0,s);
    }
    let c=C(0x143d37).lerp(C(0x889f37),fbm(u*95,t*29));
    c.lerp(C(0x605248),max(smooth(.275,.32,t)*smooth(.35,.33,t),smooth(.54,.6,t)*smooth(.63,.6,t))*.86);
    if(bay){
      const face=fbm(u*22,t*4)+.22*sin(u*17+4*t);
      c.lerp(C(0x172c39),smooth(.51,.84,face)*.8);
      c.lerp(C(0x143a41),.32*smooth(.2,.85,t));
    }
    c.multiplyScalar(.59+.78*noise(s*180,t*65));
    // Keep the sampled profile intact and rotate only the bay peak from 35° to 20° left of the deck axis.
    const worldAng=bay?ang-15*PI/180:ang;
    return [V(sin(worldAng)*r,h,cos(worldAng)*r),s*78,t*19,c];
  },peaks,false,false);
}
mountains(26*PI/180,50*PI/180,287,0,156,true);
mountains(1.94,.68,225,116,138);
mountains(2.98,1.37,130,106,110);
mountains(4.53,.57,221,67,132);
const weather=texture(512,512,(c,w,h)=>{
  const im=c.createImageData(w,h);
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
    let n=0;
    for(let f=8;f<=256;f*=2)n+=noise(x*f/w,y*f/h,f)*pow(8/f,.72);
    im.data[k]=n*119;im.data[k+3]=255;
  } c.putImageData(im,0,0);
});
weather.colorSpace=T.NoColorSpace;
const sky=new T.Mesh(new T.SphereGeometry(1150,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{weather:{value:weather}},
  vertexShader:`varying vec3 ray;void main(){ray=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
    varying vec3 ray; uniform sampler2D weather;
    float clouds(vec2 p){return .8*texture2D(weather,p).r+.2*texture2D(weather,p*3.8).r;}
    void main(){
      vec3 d=normalize(ray); float y=max(0.,d.y);
      float sun=max(0.,dot(d,normalize(vec3(.45,.245,1.))));
      vec3 col=mix(vec3(.75,.82,.84),vec3(.13,.34,.57),pow(smoothstep(0.,.78,y),.62));
      vec2 p=d.xz/(y+.045)*.084+vec2(.24,.03);
      float n=clouds(p);
      float shade=clamp(.48+(n-clouds(p+.009))*2.6,0.,1.);
      vec3 cloud=mix(vec3(.60,.67,.70),vec3(.96,.95,.91),shade);
      col=mix(col,cloud,smoothstep(.482,.62,n)*smoothstep(.01,.18,y));
      col+=vec3(1.,.84,.68)*(.12*pow(sun,6.)+.5*pow(sun,140.)+1.2*pow(sun,2400.));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
}));
scene.add(sky);
const lagoon=new T.Mesh(new T.PlaneGeometry(1800,1800),new T.ShaderMaterial({
  uniforms:{weather:{value:weather},waterMask:{value:0}},
  vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`
    varying vec3 p;uniform sampler2D weather;uniform float waterMask;
    void main(){
      vec2 uv=p.xz;
      float r=length(uv);
      float reef=texture2D(weather,uv*.0029).r;
      float crest=texture2D(weather,uv*vec2(.045,.21)+reef*.55).r;
      float ripple=texture2D(weather,uv*vec2(.012,.053)).r;
      // A blue shallow shelf darkens into deeper blue-green water. The
      // broken reflection is evaluated in place, without an extra render pass.
      float shelf=smoothstep(120.,300.,r+reef*34.);
      vec3 col=mix(vec3(.049,.218,.35),vec3(.033,.132,.275),shelf);
      float seabed=(reef-.5)*(1.-shelf)*.10;
      col+=vec3(.55,.72,.59)*seabed;
      vec3 eye=normalize(cameraPosition-p);
      float fresnel=.035+.25*pow(1.-max(eye.y,0.),5.);
      float cloud=texture2D(weather,uv*vec2(.0035,.005)+ripple*.02).r;
      vec3 reflectedSky=mix(vec3(.40,.55,.64),vec3(.64,.71,.73),cloud);
      col=mix(col,reflectedSky,fresnel);
      float track=pow(max(dot(normalize(-eye.xz),normalize(vec2(.45,1.))),0.),24.);
      float chop=texture2D(weather,uv*vec2(.061,.64)+ripple*.052).r;
      // Two differently scaled wind fields break up the surface without a
      // reflection pass or a time-dependent, flickering screen pattern.
      float wind=texture2D(weather,uv*vec2(.022,.095)+vec2(.19,.33)).r;
      float bands=sin(uv.x*.13+uv.y*.075+wind*4.0)*.5+.5;
      float glints=smoothstep(.48,.68,chop*.50+crest*.30+wind*.20);
      col+=vec3(1.,.91,.76)*track*glints*.25;
      col+=vec3(.20,.34,.40)*((crest-.5)*.17+(ripple-.5)*.10+(wind-.5)*.12);
      col+=vec3(.015,.031,.038)*(bands-.5)*(0.4+wind);
      float haze=smoothstep(250.,900.,r)*.30;
      col=mix(col,vec3(.63,.72,.74),haze);
      gl_FragColor=vec4(col,1.);
      gl_FragColor.a=1.-waterMask;
      #include <colorspace_fragment>
    }`
}));
window.WalkthroughLagoon=lagoon;
lagoon.rotation.x=-PI/2;lagoon.position.y=seaLevel;scene.add(lagoon);

// Two low wheel stops follow the camber of the gravel pad.
for(const centre of [-1.43,1.43]){
  const stop=a=>{
    const x=-16+.768*a+.64*1.9,z=-2+.64*a-.768*1.9;
    return V(x,grade(x,z)+.055,z);
  };
  beam(stop(centre-.79),stop(centre+.79),.2,.15,0xb2a58c,stucco);
}

// Finish all world-space geometry before creating rotated local villa groups.
flush();

function neighbour(x,z,y,w,angle,kind){
  const group=new T.Group();
  const localShift=kind==='villa'?4.7:0;
  function wallFace(a,b,line,holes,side=false){
    let cuts=[a,b];
    for(const [c,width] of holes)cuts.push(c-width/2,c+width/2);
    cuts.sort((m,n)=>m-n);
    const panel=(l,r,lo,hi)=>{
      if(r-l<.001||hi-lo<.001)return;
      if(side)box(line,y+(lo+hi)/2,(l+r)/2,.16,hi-lo,r-l,0xdcd3bd,stucco);
      else box((l+r)/2,y+(lo+hi)/2,line,r-l,hi-lo,.16,0xdcd3bd,stucco);
    };
    for(let i=1;i<cuts.length;i++){
      const l=cuts[i-1],r=cuts[i],h=holes.find(([c,width])=>(l+r)/2>c-width/2&&(l+r)/2<c+width/2);
      if(h){
        const [,width,lo,hi]=h;panel(l,r,0,lo);panel(l,r,hi,2.94);
        if(side)box(line,y+(lo+hi)/2,(l+r)/2,.035,hi-lo,r-l,0x394b49);
        else box((l+r)/2,y+(lo+hi)/2,line,r-l,hi-lo,.035,0x394b49);
        // Fine frames and centre mullions keep the larger glazed openings legible.
        if(width>1.3){
          const frame=(u,horiz)=>{
            if(side)box(line,y+(lo+hi)/2,u,.065,hi-lo,.045,0x514d43);
            else box(u,y+(lo+hi)/2,line,.045,hi-lo,.065,0x514d43);
          };
          frame(l);frame((l+r)/2);frame(r);
          for(const level of [lo,hi]){
            if(side)box(line,y+level,(l+r)/2,.065,.045,r-l,0x514d43);
            else box((l+r)/2,y+level,line,r-l,.045,.065,0x514d43);
          }
        }
      }else panel(l,r,0,2.94);
    }
  }
  if(kind==='villa'){
    wallFace(-4.63,4.13,0,[[-2.24,2.21,1.12,2.22],[1.35,3,.1,2.5]]);
    wallFace(-8.38,-4.55,-1,[[-7.32,1.76,.1,2.5]]);
    wallFace(4.05,8.38,-1,[[6.62,1.94,.1,2.5]]);
    for(const u of [-4.55,4.05])wallFace(-1,0,u,[],true);
    wallFace(-9.73,-1,-8.3,[[-8.36,.8,1.56,2.3],[-7.31,.8,1.56,2.3],[-4.42,.8,1.1,2.3]],true);
    wallFace(-8.23,-1,8.3,[[-6.98,.8,1.56,2.3],[-4.46,.8,1.1,2.3]],true);
    wallFace(-8.38,4.13,-9.65,[[-6.36,.8,1.56,2.3],[-3.91,.99,.1,2.18],[-1.69,.8,1.56,2.3],[.3,.8,1.56,2.3],[2.56,1.8,1.1,2.3]]);
    wallFace(-9.73,-8.15,4.05,[[-9.03,.6,1.1,2.3]],true);
    wallFace(4.05,8.38,-8.15,[[4.57,.6,1.56,2.3],[5.59,.89,.1,2.18]]);
    for(const [l,r,b,f] of [[-8.38,4.05,-9.73,-1],[4.05,8.38,-8.23,-1],[-4.63,4.13,-1,0]]){
      let base=y-.37;
      for(const u of [l,r])for(const v of [b,f]){
        const wx=x+cos(angle)*u+sin(angle)*(v+localShift),wz=z-sin(angle)*u+cos(angle)*(v+localShift);
        base=min(base,grade(wx,wz)-.05);
      }
      box((l+r)/2,(y+.1+base)/2,(b+f)/2,r-l,y+.1-base,f-b,0xb7a994,stucco);
    }
    for(const [l,r,b,f] of [[-8.38,-4.55,-1,1],[4.05,8.38,-1,1],[-4.55,4.05,0,1],[-3.3,2.8,1,4]])
      box((l+r)/2,y-.12,(b+f)/2,r-l,.24,f-b,0xa9825b,wood);
    const posts=[[-8.24,.86],[-3.17,.86],[2.67,.86],[8.24,.86],[-3.17,3.87],[2.67,3.87]];
    for(const [u,v] of posts){
      box(u,y+1.2,v,.26,2.4,.26,0xe2d5bf,stucco);
      const wx=x+cos(angle)*u+sin(angle)*(v+localShift),wz=z-sin(angle)*u+cos(angle)*(v+localShift);
      const base=min(y-.2,grade(wx,wz));
      if(y-.16>base)box(u,(y-.16+base)/2,v,.25,y-.16-base,.25,0x9c8e7b,stucco);
    }
    function rail(a,b,c,d){
      const n=Math.ceil(hypot(c-a,d-b)/1.65);
      for(let i=0;i<=n;i++)box(mix(a,c,i/n),y+.51,mix(b,d,i/n),.04,1.02,.04,0x454b48);
      for(let i=1;i<=7;i++)beam(V(a,y+i*.145,b),V(c,y+i*.145,d),.025,.025,0x454b48,plain);
    }
    rail(-8.24,.9,-3.17,.9);rail(2.67,.9,8.24,.9);rail(-3.17,3.87,2.67,3.87);
    rail(-3.17,.9,-3.17,3.87);rail(2.67,.9,2.67,3.87);
    // Concrete headers tie every veranda post into the roof structure.
    for(const [a,b,c,d] of [[-8.24,.86,-3.17,.86],[2.67,.86,8.24,.86],[-3.17,.86,-3.17,3.87],[2.67,.86,2.67,3.87],[-3.17,3.87,2.67,3.87]])
      beam(V(a,y+2.59,b),V(c,y+2.59,d),.26,.38,0xe2d5bf,stucco);
    // Timber packers rise from the headers to the underside of each pitch.
    for(const [u,v] of posts){
      const main=4.72-max(abs(v+4.355)*1.78/6.215,max(0,abs(u)-5.72)*1.78/3.64);
      const crossSide=4.12-abs(u+.25)*1.18/3.79;
      const crossFront=4.12-max(0,v-1.22)*1.18/3.56;
      const cross=min(crossSide,crossFront);
      const underside=(abs(u)<3.4?max(main,cross):main)-.08;
      if(underside>2.78)box(u,y+(2.78+underside)/2,v,.15,underside-2.78,.15,0x896748,wood);
    }
    const e=y+2.94,r=y+4.72;
    const p=(u,v,h)=>V(u,y+h,v);
    for(const side of [-1,1]){
      batch(shingles).quad(p(-9.36,side>0?1.86:-10.57,2.94),p(9.36,side>0?1.86:-10.57,2.94),p(5.72,-4.355,4.72),p(-5.72,-4.355,4.72),C(0xffe6bf),4,2);
      batch(shingles).quad(p(side*9.36,-10.57,2.94),p(side*9.36,1.86,2.94),p(side*5.72,-4.355,4.72),p(side*5.72,-4.355,4.72),C(0xffe6bf),2,2);
      const edge=side>0?3.54:-4.04;
      batch(shingles).quad(p(edge,4.78,2.94),p(edge,0,2.94),p(-.25,-2.35,4.12),p(-.25,1.22,4.12),C(0xffe6bf),2,2);
    }
    batch(shingles).quad(p(-4.04,4.78,2.94),p(3.54,4.78,2.94),p(-.25,1.22,4.12),p(-.25,1.22,4.12),C(0xffe6bf),2,2);
    // Raised louvred main-ridge vent with its own shallow hipped cap.
    box(0,y+4.725,-4.355,11.53,.28,1.27,0x40332b);
    for(const side of [-1,1]){
      for(let i=0;i<5;i++)box(0,y+4.57+i*.068,-4.355+side*.66,11.64,.035,.09,0xcaa77d,wood);
      batch(shingles).quad(p(-5.83,-4.355+side*.89,4.92),p(5.83,-4.355+side*.89,4.92),p(5.83,-4.355,5.36),p(-5.83,-4.355,5.36),C(0xffe6bf),4,1);
    }
  }else{
    const depth=6.2,half=w/2+.75,e=y+2.8;
    // Continuous slab and foundation reach below the lowest perimeter grade.
    let foundationBase=y-.35;
    for(let u=-w/2;u<=w/2+.01;u+=.5)for(const v of [-depth/2,depth/2])
      foundationBase=min(foundationBase,grade(x+cos(angle)*u+sin(angle)*v,z-sin(angle)*u+cos(angle)*v)-.08);
    for(let v=-depth/2;v<=depth/2+.01;v+=.5)for(const u of [-w/2,w/2])
      foundationBase=min(foundationBase,grade(x+cos(angle)*u+sin(angle)*v,z-sin(angle)*u+cos(angle)*v)-.08);
    box(0,(y+.05+foundationBase)/2,0,w,y+.05-foundationBase,depth,0xb7aa98,stucco);
    wallFace(-w/2,w/2,depth/2,[[-w*.23,w*.27,.75,2.25],[w*.23,w*.3,.1,2.35]]);
    wallFace(-w/2,w/2,-depth/2,[[-w*.25,1,.9,2.2],[w*.25,1,.9,2.2]]);
    for(const side of [-1,1])wallFace(-depth/2,depth/2,side*w/2,[[0,1.3,1,2.25]],true);
    box(0,y-.12,depth/2+1,w*.72,.24,2,0xa9825b,wood);
    for(const u of [-w*.34,w*.34]){
      box(u,y+1.3,depth/2+1.85,.15,2.6,.15,0xe3d5be,stucco);
      box(u,y-.65,depth/2+1.85,.2,1.1,.2,0x948672,stucco);
    }
    box(0,y+2.7,depth/2+1.85,w*.72,.2,.18,0xe3d5be,stucco);
    for(const side of [-1,1]){
      batch(shingles).quad(V(-half,e,(side>0?depth/2+2.35:-depth/2-.7)),V(half,e,(side>0?depth/2+2.35:-depth/2-.7)),V(half-3.2,y+4.25,0),V(-half+3.2,y+4.25,0),C(0xffe6bf),3,2);
      batch(shingles).quad(V(side*half,e,-depth/2-.7),V(side*half,e,depth/2+2.35),V(side*(half-3.2),y+4.25,0),V(side*(half-3.2),y+4.25,0),C(0xffe6bf),2,2);
    }
  }
  flush(group);group.rotation.y=angle;group.position.set(x+sin(angle)*localShift,0,z+cos(angle)*localShift);scene.add(group);
}
for(const lot of lots)neighbour(...lot);

// Simple silhouettes provide depth along the shore.
function coastalHome(x,z,w,d,angle,roofColor,kind){
  const g=new T.Group(),y=grade(x,z)+.12;
  const parts={
    white:[[-1,0,6.3,4.7,0,0],[1.8,-1.6,3.1,2.5,.12,0],[-2.9,2,2.3,2.5,-.12,0]],
    brown:[[-1,0,4.5,6.2,0,0],[1.6,1.35,4.1,3.1,-.1,0]],
    cream:[[-.8,0,7.8,6.1,0,0],[4.2,-1.2,2.3,3.4,-.28,0],[4.1,1.9,2.5,2.2,-.35,0]],
    silver:[[-2,0,4.5,6,0,0],[1.8,1,4.1,4.1,-.1,0],[2.7,-2,2.7,2.2,-.18,0]],
    red:[[-2,.5,4.2,4.3,0,0],[2,-1,3.8,4,-.2,0],[1,2,2.2,2,-.3,0]],
    simple:[[0,0,w,d,0,0]]
  }[kind];
  const alongScale=kind==='simple'?1:w/({white:9.2,brown:9,cream:11,silver:10,red:9}[kind]);
  for(const [rawU,v,rawW,pd,lower] of parts){
    const u=rawU*alongScale,pw=rawW*alongScale;
    const h=2.35+lower,over=.3,top=y+h,peak=top+(kind==='cream'?.68:1.05);
    const wx=x+cos(angle)*u+sin(angle)*v,wz=z-sin(angle)*u+cos(angle)*v;
    let base=y;
    for(const du of [-pw/2,pw/2])for(const dv of [-pd/2,pd/2])
      base=min(base,grade(wx+cos(angle)*du+sin(angle)*dv,wz-sin(angle)*du+cos(angle)*dv));
    if(y>base)box(u,(y+base)/2,v,pw,y-base+.08,pd,0xa59d8e,stucco);
    box(u,y+h/2,v,pw,h,pd,kind==='brown'?0xb9aa98:0xd1c7b3,stucco);
    const ridgeX=max(0,(pw-pd)*.5),ridgeZ=max(0,(pd-pw)*.5),p=(a,b,t)=>V(u+a,t,v+b);
    // Long roofs have their ridge along the long axis, including narrow sheds.
    for(const side of [-1,1]){
      batch(plain).quad(p(-pw/2-over,side*(pd/2+over),top),p(pw/2+over,side*(pd/2+over),top),p(ridgeX,side*ridgeZ,peak),p(-ridgeX,side*ridgeZ,peak),C(roofColor).multiplyScalar(side<0?.82:1.08));
      batch(plain).quad(p(side*(pw/2+over),-pd/2-over,top),p(side*(pw/2+over),pd/2+over,top),p(side*ridgeX,ridgeZ,peak),p(side*ridgeX,-ridgeZ,peak),C(roofColor).multiplyScalar(side<0?.91:.72));
    }
    // Small dark glazing and a sheltered opening face the island road.
    for(const side of [-1,1])for(const q of [-.24,.24])
      box(u+q*pw,y+1.25,v+side*(pd/2+.025),min(1.15,pw*.2),.92,.05,0x53605b);
    if(pw>4){
      box(u,y+1.05,v-pd/2-.04,.85,2.1,.06,0x75695b);
      box(u,y+2.33,v-pd/2-.48,min(2.6,pw*.7),.12,.95,roofColor);
      for(const side of [-1,1])box(u+side*min(1.18,pw*.31),y+1.14,v-pd/2-.85,.08,2.28,.08,0xc1b8a4);
    }
  }
  flush(g);g.rotation.y=angle;g.position.set(x,0,z);scene.add(g);
}
for(const home of coastHomes)coastalHome(...home);

// Roadside fences, gate openings and cross-plot boundaries follow the grade.
// The drive surfaces stop before the house and remain inside the coastal shelf.
for(const [cx,width,gate] of coastPlots){
  const roadZ=u=>coastRoad(u)+4.15;
  function fence(x1,z1,x2,z2,color=0x777b6e){
    const length=hypot(x2-x1,z2-z1),n=Math.ceil(length/2.4);
    for(let i=0;i<=n;i++){
      const t=i/n,x=mix(x1,x2,t),z=mix(z1,z2,t),y=grade(x,z);
      box(x,y+.58,z,.09,1.16,.09,color);
    }
    for(const h of [.3,.9])beam(V(x1,grade(x1,z1)+h,z1),V(x2,grade(x2,z2)+h,z2),.045,.045,color,plain);
  }
  const left=cx-width/2,right=cx+width/2;
  fence(left,roadZ(left),gate-1.25,roadZ(gate-1.25));
  fence(gate+1.25,roadZ(gate+1.25),right,roadZ(right));
  fence(left,roadZ(left),left,coastRoad(left)+21.2,0x717c65);
  // Two narrow gate leaves leave a legible break in the hedge and fence.
  for(const side of [-1,1]){
    const gx=gate+side*.66,gz=roadZ(gx),gy=grade(gx,gz);
    box(gx,gy+.54,gz,1.1,.07,.07,0x898d80);
    box(gx,gy+.14,gz,1.1,.07,.07,0x898d80);
    for(let k=-2;k<=2;k++)box(gx+k*.2,gy+.34,gz,.035,.42,.035,0x898d80);
  }
  const steps=8;
  for(let i=0;i<steps;i++){
    const t=i/steps,t2=(i+1)/steps;
    const point=(q,side)=>{const u=mix(gate,cx,q)+side*1.05,v=coastRoad(u)+4.2+5.7*q;return V(u,grade(u,v)+.055,v);};
    batch(plain).quad(point(t,-1),point(t,1),point(t2,1),point(t2,-1),C(0xb7b3a4));
  }
}
flush();
