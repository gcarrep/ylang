'use strict';
// Heights relative to the finished deck. Distances along and across the road
// start at the parking turnout. Positive crossfall coordinates face the house.
const seaLevel=-18.5;
const coastRoad=x=>75+3.1*sin(.033*x)-.052*x;
const shoreline=x=>138+4*sin(.05*x)+2.3*sin(.11*x)-.08*x;
const alongRoad=(x,z)=>.768*(x+16)+.64*(z+2);
const acrossRoad=(x,z)=>.64*(x+16)-.768*(z+2);
function roadOffset(x,z){
  // Round the lower bend before joining the coast road.
  const a=alongRoad(x,z);
  const d=acrossRoad(x,z)+6.15;
  return mix(d,x-20.7-1.2*sin(.12*z),smooth(41,61,a)*smooth(26,43,z));
}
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
function grade(x,z){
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
  for(const [cx,cz,floorY,w] of lots){
    const edge=max(abs(x-cx)-w/2-.35,abs(z-cz)-4.35);
    if(edge<6)y=mix(y,floorY-.24-.085*(z-cz),smooth(6,0,edge));
  }
  const a=alongRoad(x,z),d=abs(roadOffset(x,z)),pad=parkingEdge(x,z);
  const roadY=mix(-1.08-.255*a,-14.1-.06*(z-36),smooth(43,58,a));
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
const lots=[[-7.6,34,-14.6,10.6],[-28,-35,12.8,16.5],
  [-34,52,-14.2,12],[8,58,-15,11],[42,48,-14.5,13],[-49,92,-16.5,13],
  [32,102,-16.6,10],[65,86,-16.4,13]];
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
    i+=i>=lo&&i<hi ? 1/3 : min(6,1+floor(max(lo-i,i-hi)/16));
  }
  return axis.concat(end);
}
const widths=terrainAxis(-230,-21,17,230),depths=terrainAxis(-88,-19,21,171);
grid(widths.length-1,depths.length-1,(s,t)=>{
  const x=widths[Math.round(s*(widths.length-1))],z=depths[Math.round(t*(depths.length-1))];
  const mottling=fbm(x*.49,z*.49),road=abs(roadOffset(x,z)),coastal=abs(z-coastRoad(x));
  let col=C(0x688d33).lerp(C(0xe2db5c),clamp(1.8*mottling-.42));
  const forest=max(smooth(20,42,z),smooth(16,39,-z),smooth(15,38,abs(x)));
  col.lerp(C(0x396133).lerp(C(0x94a14b),fbm(.09*x,.09*z)),forest);
  const track=smooth(.98,.39,walkDistance(x,z)+.45*(mottling-.5));
  const gravel=smooth(.32,-.05,min(max(road-2.14,z-coastRoad(x)),parkingEdge(x,z))+.54*(mottling-.5));
  const worn=smooth(.66,.17,abs(road-.94));
  col.lerp(C(0xffcd94),track);
  col.lerp(C(0xc9af94).lerp(C(0xffdfb4),.23+.38*worn+.25*mottling),gravel);
  col.lerp(C(0x827d78),smooth(4,2.9,coastal));
  col.lerp(C(0xffe0b4),smooth(-6,-2,z-shoreline(x)));
  col.multiplyScalar(.45+.55*max(smooth(2,5,z),smooth(7,9,abs(x)),smooth(8.5,10,-z)));
  return [V(x,grade(x,z),z),x/2.4,z/2.4,col];
},solid(earthMap),false,true);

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
      float sun=max(0.,dot(d,normalize(vec3(-17.,18.,14.))));
      vec3 col=mix(vec3(.82,.91,.98),vec3(.034,.265,.69),pow(smoothstep(0.,.74,y),.52));
      vec2 p=d.xz/(y+.045)*.084+vec2(.24,.03);
      float n=clouds(p);
      float shade=clamp(.48+(n-clouds(p+.009))*2.6,0.,1.);
      vec3 cloud=mix(vec3(.5,.61,.78),vec3(1.,.996,.97),shade);
      col=mix(col,cloud,smoothstep(.482,.62,n)*smoothstep(.01,.18,y));
      col+=vec3(1.,.79,.53)*(.25*pow(sun,6.)+pow(sun,140.)+2.*pow(sun,2400.));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
}));
scene.add(sky);
const lagoon=new T.Mesh(new T.PlaneGeometry(1800,1800),new T.ShaderMaterial({
  uniforms:{weather:{value:weather}},
  vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`
    varying vec3 p;uniform sampler2D weather;
    void main(){
      vec2 uv=p.xz;
      float r=length(uv);
      float reef=texture2D(weather,uv*.0029).r;
      float crest=texture2D(weather,uv*vec2(.045,.21)+reef*.55).r;
      float ripple=texture2D(weather,uv*vec2(.012,.053)).r;
      vec3 col=mix(vec3(.012,.48,.56),vec3(.007,.135,.37),smoothstep(144.,274.,r+reef*42.));
      col=mix(col,vec3(.46,.7,.87),smoothstep(270.,890.,r));
      col+=vec3(.87,.89,1.)*((crest-.5)*.095+(ripple-.5)*.046)+smoothstep(.77,.92,crest)*.34;
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
}));
lagoon.rotation.x=-PI/2;lagoon.position.y=seaLevel;scene.add(lagoon);

// Two low wheel stops follow the camber of the gravel pad.
for(const centre of [-1.43,1.43]){
  const stop=a=>{
    const x=-16+.768*a+.64*1.9,z=-2+.64*a-.768*1.9;
    return V(x,grade(x,z)+.055,z);
  };
  beam(stop(centre-.79),stop(centre+.79),.2,.15,0xb2a58c,stucco);
}

// Hip roofs with deep eaves, shaded openings and foundations embedded in the slope.
function neighbour(x,z,y,w){
  const eave=y+2.81;
  const half=w/2+.9;
  box(x,y+1.35,z,w,2.7,6.8,0xd1c4a6,stucco);
  box(x,y-.76,z,w,1.52,7.7,0x827968);
  box(x,y-.13,z,w+.25,.26,8.7,0xd6c7ab);
  box(x,eave-.14,z,half*2,.26,10,0x674834);
  const ridge=i=>V(x+i*(half-4.1),y+4.65,z);
  const corner=(i,j)=>V(x+i*half,eave,z+j*5);
  for(let i of [-1,1]){
    batch(shingles).quad(corner(-1,i),corner(1,i),ridge(1),ridge(-1),C(0xffe6bf),4,2);
    batch(shingles).quad(corner(i,1),corner(i,-1),ridge(i),ridge(i),C(0xffe6bf),3,2);
    for(let j of [-1,1]){
      box(x+j*w*.46,y+1.35,z+i*4.17,.18,2.7,.18,0xe0ccae);
      box(x+j*w*.25,y+1.1,z+3.41*i,w*.27,2,.035,0x303838);
      box(x+i*w*.5,y+1.44,z+j*1.7,.04,1.04,1.45,0x434843);
    }
  }
}
for(const lot of lots)neighbour(...lot);
flush();
