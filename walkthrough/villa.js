'use strict';
const sand=0xffe4c0,metal=0x302e29,frame=0x272621,teak=0xf6d5a4;
const refTarget=new T.WebGLRenderTarget(1152,768,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
// The deck capture only represents the exterior of the bay-facing facade.
const clearGlass=new T.MeshBasicMaterial({
  color:0xbed0cb,transparent:true,opacity:.045,depthWrite:false,side:T.DoubleSide
});
// Light passes through the blades between dark rails.
const louvreGlass=new T.MeshBasicMaterial({
  color:0x71847e,transparent:true,opacity:.27,depthWrite:false,side:T.DoubleSide
});
for(const glass of [clearGlass,louvreGlass])glass.onBeforeCompile=shader=>{
  shader.uniforms.glassDay=daylightExposure;
  shader.fragmentShader='uniform float glassDay;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    diffuseColor.rgb*=mix(vec3(.05,.07,.11),vec3(1.),glassDay);`);
};
const bayGlass=new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,depthWrite:false,
  uniforms:{bay:{value:refTarget.texture}},
  vertexShader:`
    varying vec3 world;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
    }`,
  fragmentShader:`
    varying vec3 world;
    uniform sampler2D bay;
    void main(){
      vec3 eye=normalize(cameraPosition-world);
      vec2 uv=.5+vec2(eye.x,-eye.y+.015)/max(.43,abs(eye.z))*vec2(.25,.365);
      float outside=smoothstep(0.,.42,eye.z);
      vec3 tint=vec3(.51,.63,.60);
      if(outside>0.){
        vec3 c=texture2D(bay,clamp(uv,.002,.998)).rgb;
        tint=mix(tint,c*vec3(.36,.49,.35)+vec3(.006,.013,.009),outside);
      }
      gl_FragColor=vec4(tint,.045+outside*.425);
      #include <colorspace_fragment>
    }`
});
// Add soft contact shading at slab edges, under the eaves and at wall junctions.
stucco.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 wallPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n wallPos=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader='varying vec3 wallPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float y=wallPos.y;
    float ao=1.-.42*exp(-abs(y-.1)*7.)-.52*smoothstep(1.95,3.12,y);
    float inner=(1.-smoothstep(-.18,.01,wallPos.z))*(1.-smoothstep(8.2,8.38,abs(wallPos.x)))*smoothstep(-9.7,-9.4,wallPos.z);
    outgoingLight*=ao*(1.-.21*inner);
    #include <opaque_fragment>`);
};
// Bake soft corner shading from the partition footprints. Two channels let
// a vertical wall receive occlusion from adjoining walls but not from itself.
function roomShadows(walls){
  const scale=36,w=18*scale,h=11*scale;
  const data=new Uint8Array(w*h*4).fill(255);
  for(const [l,r,b,f] of walls){
    const channel=r-l>f-b?1:0;
    for(let j=max(0,floor((b+9.7)*scale));j<min(h,(f+10.7)*scale);j++){
      for(let i=max(0,floor((l+8.5)*scale));i<min(w,(r+9.5)*scale);i++){
        const x=(i+.5)/scale-9,z=(j+.5)/scale-10.2;
        const d=hypot(x-clamp(x,l,r),z-clamp(z,b,f));
        const k=4*(j*w+i)+channel;
        data[k]=min(data[k],255-112*exp(-8*d));
      }
    }
  }
  const map=new T.DataTexture(data,w,h);
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
let roomMap;
// White paint receives cool indirect daylight indoors. Keep this local to the
// lining so neither the sand plaster outside nor the sunlight has to change.
const paint=solid(null,{emissive:0xa2abb4});
paint.onBeforeCompile=shader=>{
  shader.uniforms.roomMap={value:roomMap};
  shader.vertexShader='varying vec3 roomPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n roomPos=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader='uniform sampler2D roomMap; varying vec3 roomPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float y=roomPos.y;
    float contact=1.-.37*exp(-max(0.,y-.1)*8.);
    float bounce=.83+.13*exp(-abs(roomPos.z)*.65)+.06*exp(-abs(roomPos.z+9.5));
    float height=1.-.29*smoothstep(2.25,4.5,y);
    vec3 n=inverseTransformDirection(normal,viewMatrix);
    vec2 corner=texture2D(roomMap,(roomPos.xz+vec2(9.,10.2))/vec2(18.,11.)).rg;
    float ao=mix(corner.r,corner.g,abs(n.x));
    if(abs(n.y)>.5)ao=min(corner.r,corner.g);
    float light=.90-.13*n.x-.035*n.z;
    outgoingLight*=contact*bounce*height*light*ao;
    #include <opaque_fragment>`);
};
// Pale honed stone. Layer periodic clouding and fine mineral grain without
// consuming any of the random draws used by the deck, sky or planting.
const limestone=solid(null,{emissive:0x93979c});
limestone.onBeforeCompile=shader=>{
  shader.uniforms.roomMap={value:roomMap};
  window.Radiance.bindPlanar(shader,'floor');
  shader.vertexShader='varying vec3 tilePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n tilePos=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader=window.Radiance.planarGLSL+'uniform sampler2D roomMap; varying vec3 tilePos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float front=tilePos.z+step(4.30,abs(tilePos.x));
    float daylight=exp(-abs(front)*.68);
    vec2 corner=texture2D(roomMap,(tilePos.xz+vec2(9.,10.2))/vec2(18.,11.)).rg;
    outgoingLight*=(.70+.25*daylight)*min(corner.r,corner.g);
    outgoingLight+=vec3(.06,.08,.11)*daylight*pow(1.-abs(normal.z),2.);
    #include <opaque_fragment>`);
};
const roofCenter=-4.355,roofPitch=1.86/6.215;
const ridgeSlot={runs:[[-4.45,-2.60],[3.15,4.75]],depth:.22};
let roofBackingMaterial;
function roofLevel(x,z){
  return 4.72-max(abs(z-roofCenter)*roofPitch,(abs(x)-5.72)*1.86/3.64);
}
// Indirect light falls off behind the wall plates. Keep the visible
// truss faces lit and fade the roof timbers deeper in the attic.
wood.onBeforeCompile=shader=>{
  shader.uniforms.ventTimberDay=daylightExposure;
  shader.vertexShader='varying vec3 timberPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n timberPos=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader='varying vec3 timberPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 pLoft=timberPos;
    float rearLimit=pLoft.x<.79?-6.24:(pLoft.x<2.975?-5.0:-5.48);
    float depthLoft=max(max(-4.55-pLoft.x,pLoft.x-4.05),rearLimit-pLoft.z);
    float shadowLoft=smoothstep(.12,1.65,depthLoft)*smoothstep(2.85,3.14,pLoft.y);
    shadowLoft*=smoothstep(-9.75,-9.55,pLoft.z)*(1.-smoothstep(-1.12,-.96,pLoft.z));
    float timberHeight=smoothstep(2.58,2.78,pLoft.y);
    float luminanceRoof=dot(outgoingLight,vec3(.2126,.7152,.0722));
    outgoingLight=mix(outgoingLight,vec3(luminanceRoof)*vec3(1.04,1.09,.97),.56*timberHeight);
    // Warm reflected light on the exposed framing, fading into the loft.
    // Limit the tint to the interior so exterior trim keeps its own finish.
    float roomRoof=smoothstep(2.52,2.66,pLoft.y)*smoothstep(-.18,.18,-pLoft.z)
                  *(1.-smoothstep(4.43,5.55,abs(pLoft.x+.25)));
    vec3 honey=vec3(1.12,1.03,.91)*luminanceRoof;
    outgoingLight=mix(outgoingLight,honey,.25*roomRoof);
    outgoingLight*=1.-.95*shadowLoft;
    // Daylight reflected by the terrace onto the underside of the eaves.
    // The time-of-day shader attenuates this along with the sun.
    float eaveWash=smoothstep(-.62,.18,pLoft.z)*(1.-smoothstep(.42,1.45,pLoft.z));
    eaveWash*=smoothstep(3.03,3.21,pLoft.y)*(1.-smoothstep(3.42,3.62,pLoft.y));
    eaveWash*=1.-smoothstep(4.05,4.54,abs(pLoft.x+.25));
    vec3 roofN=inverseTransformDirection(normal,viewMatrix);
    outgoingLight+=vec3(.47,.48,.42)*eaveWash*(.18+.48*abs(roofN.y))*smoothstep(.02,.19,diffuseColor.r);
    #include <opaque_fragment>`);
  shader.fragmentShader='uniform float ventTimberDay;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',`
    float ventRange=max(smoothstep(-4.47,-4.43,timberPos.x)*(1.-smoothstep(-2.62,-2.58,timberPos.x)),
      smoothstep(3.13,3.17,timberPos.x)*(1.-smoothstep(4.73,4.77,timberPos.x)));
    float ventOffset=abs(timberPos.z+4.355);
    float ventY=4.72-ventOffset*(1.86/6.215)-.09;
    float ventGlow=ventRange*smoothstep(.84,.90,ventOffset)*(1.-smoothstep(1.04,1.10,ventOffset))
      *(1.-smoothstep(.020,.035,abs(timberPos.y-ventY)));
    gl_FragColor.rgb+=vec3(.55,.40,.21)*ventGlow*ventTimberDay;
    #include <tonemapping_fragment>`);
};
// Cross-gable axis and intersection with the main pitch.
const gableX=-.25,gableY=4.12,gablePitch=(gableY-2.94)/3.79;
const valleyZ=(roofLevel(0,0)-gableY)/roofPitch;
const halfGable=z=>max(0,(gableY-roofLevel(0,z))/gablePitch);
const gableAt=x=>gableY-abs(x-gableX)*gablePitch;
// The continuous floor surface is 100 mm above deck datum.
const livingWallHeight=2.50,partitionTop=.10+livingWallHeight;
const ceilingFace=2.5375;
// Only the exterior shell follows the hip. Interior partitions stop at
// 2.50 m above the floor, leaving a continuous open loft above the flat ceilings.
function wallHead(a,b,line,side,thick,lining){
  // The level top of the terrace wall leaves a daylight slot under
  // the common rafters. The centre still follows the cross-gable.
  const front=!side&&line===0;
  if(front){
    const sill=roofLevel(0,0)-.34;
    const xs=[a,gableX-halfGable(0),gableX,gableX+halfGable(0),b];
    const point=(x,z)=>V(x,max(sill,gableAt(x)-.34),z);
    const base=(x,z)=>V(x,2.94,z);
    const f=thick/2;
    for(let i=1;i<xs.length;i++){
      const l=xs[i-1],r=xs[i];
      batch(paint).quad(base(l,-f),base(r,-f),point(r,-f),point(l,-f),C(0xffffff));
      batch(stucco).quad(base(l,f),base(r,f),point(r,f),point(l,f),C(sand));
      batch(paint).quad(point(l,-f),point(r,-f),point(r,f),point(l,f),C(0xffffff));
    }
    return;
  }
  for(const sign of [-1,1]){
    const fixed=line+sign*thick/2;
    const hipRun=max(0,abs(fixed)-5.72)*6.215/3.64;
    const hipX=5.72+abs(fixed-roofCenter)*3.64/6.215;
    const cuts=side?[roofCenter-hipRun,roofCenter+hipRun]:[-hipX,hipX];
    const inside=lining.sign===sign;
    const loft=inside&&(!side?line!==0:abs(line)>4.6||a< -8);
    const bt=batch(loft?plain:inside?paint:stucco),col=C(loft?0x2b201b:inside?0xffffff:sand);
    const base=u=>side?V(fixed,2.94,u):V(u,2.94,fixed);
    const top=p=>V(p.x,max(2.94,roofLevel(p.x,p.z)-.045),p.z);
    let start=a;
    for(const end of [...cuts,b]){
      if(end<=start||end>b)continue;
      const p=base(start),q=base(end);
      bt.quad(p,q,top(q),top(p),col,(end-start)/2.2,.55);
      start=end;
    }
  }
}
// Keep the solid parts of each wall for finishes that must follow the openings.
const wallPanels=[];
function wall(a,b,line,holes=[],side=false,inside=false){
  const continuesFacade=side&&(line===-4.55||line===4.05);
  const deckReturn=continuesFacade&&!inside&&a===-1;
  const wallTop=inside||deckReturn?partitionTop:2.94;
  const thick=inside&&!continuesFacade ? .105 : .16;
  const lining=inside?null:{material:paint,axis:side?'x':'z',sign:side?(line<0?1:-1):(line< -4?1:-1)};
  if(deckReturn){
    // Keep a low exterior weather face on the short return.
    const x=line+Math.sign(line)*thick/2;
    const front=-.08;
    const base=(u,z)=>V(u,wallTop,z);
    // The low sheetrock wedge sits between the paired ties, with its
    // sloping top rising 30 cm from the window wall to the attic edge.
    const tieTop=partitionTop+.192;
    const head=(u,z)=>V(u,tieTop-.005+.30*clamp((front-z)/(front-a),0,1),z);
    const weather=batch(wood),finish=C(0x795b43);
    const split=(front-a)/(b-a);
    weather.quad(base(x,a),base(x,front),head(x,front),head(x,a),finish,.62*split,.27);
    weather.quad(base(x,front),base(x,b),head(x,b),head(x,front),finish,.62*(1-split),.27,.62*split);
    weather.quad(head(line,a),head(line,front),head(x,front),head(x,a),finish);
    weather.quad(head(line,front),head(line,b),head(x,b),head(x,front),finish);
    weather.quad(base(line,a),base(x,a),head(x,a),head(line,a),finish);
    batch(paint).quad(base(line,a),base(line,front),head(line,front),head(line,a),C(0xffffff));
  }else if(!inside)wallHead(a,b,line,side,thick,lining);
  function block(m,n,lo,hi,depth=thick,color=inside?0xfff7e6:sand,mat=stucco,offset=0,collide=false,rot=null){
    if(n-m<.001||hi-lo<.001)return;
    let x=(m+n)*.5,z=line+offset,w=n-m,d=depth;
    if(side){[x,z]=[z,x];[w,d]=[d,w]}
    const plaster=mat===stucco&&(color===sand||color===0xfff7e6);
    if(plaster)wallPanels.push({side,line,thick,m,n,lo,hi});
    if(inside&&plaster){color=0xffffff;mat=paint}
    // Omit end faces at exterior joins, but keep the painted window reveals.
    const finish=plaster&&lining?{...lining,openStart:m===a,openEnd:n===b}:null;
    box(x,(lo+hi)/2,z,w,hi-lo,d,color,mat,rot,finish);
    if(collide)obstacle(x,z,w,d);
  }
  let edge=a;
  for(const [x,w,type,lo=.1,hi=2.22] of [...holes,[b,0]]){
    const l=x-w/2,r=x+w/2;
    block(edge,l,.095,wallTop,thick,undefined,stucco,0,true);
    edge=r;
    if(!w)continue;
    block(l,r,hi,wallTop);
    block(l,r,.095,lo,thick,undefined,stucco,0,lo>.1);
    if(type==='pass'){
      for(const u of [l,r-.03])block(u,u+.03,lo,hi,.126,0xa57854,plain,0,true);
      block(l+.03,r-.03,hi-.04,hi,.126,0xa57854,plain);
      continue;
    }
    if(type==='entry'){
      // Both entrances have a single tall inset and wood jambs. Hinge
      // on the left as viewed from the hall, opening inward.
      const jamb=.04,finish=0xf6dfcc;
      for(const u of [l,r-jamb])block(u,u+jamb,lo,hi,thick+.012,0xd9c1aa,wood);
      block(l+jamb,r-jamb,hi-jamb,hi,thick+.012,0xd9c1aa,wood);
      block(l+jamb,r-jamb,lo,lo+.005,thick+.01,0xb4aa98,plain);
      flush();
      const door=new T.Group();
      const width=w-2*jamb-.008,base=lo+.017,top=hi-jamb-.004;
      const mid=width/2,cy=(base+top)/2,stile=.18*width,panel=width-2*stile;
      const rail=.24,height=top-base-2*rail;
      for(const u of [stile/2,width-stile/2])
        box(u,cy,0,stile,top-base,.048,finish,wood);
      for(const y of [base+rail/2,top-rail/2])
        box(mid,y,0,panel,rail,.048,finish,wood);
      box(mid,cy,0,panel,height,.024,0xcda996,wood);
      for(const y of [base+.19,cy,top-.19])
        rod(V(-.003,y-.046,.024),V(-.003,y+.046,.024),.008,.008,0x98704a,plain,10);
      // Keep the downstream procedural textures stable as hardware changes.
      const latch=width-.075,level=lo+1.02;
      const brass=0xe1bd85;
      for(const side of [-1,1])box(latch,level-.042,side*.027,.042,.146,.007,brass);
      box(latch,level-.083,0,.006,.015,.064,0x594234);
      const beforeHardware=seed;
      for(const side of [-1,1]){
        const z=side*.016;
        for(const u of [stile+.005,width-stile-.005])
          box(u,cy,z,.01,height,.008,0xc19b83,wood);
        for(const y of [cy-height/2+.005,cy+height/2-.005])
          box(mid,y,z,panel-.02,.01,.008,0xc19b83,wood);
        rod(V(latch,level,side*.03),V(latch,level,side*.081),.014,.011,brass,plain,12);
        box(latch-.052,level,side*.081,.126,.018,.022,brass);
      }
      seed=beforeHardware;
      flush(door);door.position.set(l+jamb+.004,0,line);scene.add(door);
      moving.push({door,x,z:line,open:0,hinge:true});continue;
    }
    const trim=frame;
    for(const k of [l,r-.05])block(k,k+.05,lo,hi,thick+.02,trim);
    block(l,r,hi-.055,hi,thick+.02,trim);
    block(l,r,lo,lo+.04,thick+.035,trim);
    let start=l+.05,end=r-.05;
    const slat=type==='slat',kitchen=type==='kitchen',living=type==='living';
    if(slat||kitchen||living){
      const p=living?end-.94:start,q=slat?end:kitchen?p+.72:end;
      const count=Math.round((hi-lo-.09)/.111),step=(hi-lo-.09)/count;
      const tilt=new T.Quaternion().setFromAxisAngle(side?V(0,0,1):V(1,0,0),.78);
      for(let i=0;i<count;i++){
        let y=lo+.04+step*(i+.5);
        block(p,q,y-.004,y+.004,step*1.32,0xffffff,slat?louvreGlass:clearGlass,0,false,tilt);
        block(p,q,lo+.033+i*step,lo+.05+i*step,.025,frame,plain,side&&line>0?-.066:.066);
      }
      if(slat)continue;
      block(living?p-.05:q,living?p:q+.05,lo,hi,.12,frame,plain,0,living);
      if(kitchen)start=q+.05;else end=p-.05;
    }
    const mid=(start+end)*.5;
    const glass=!side&&!inside&&(line===0||line===-1)?bayGlass:clearGlass;
    function pane(left,right,depth,stop){
      block(left,right,lo+.04,hi-.05,.008,0xffffff,glass,depth,stop);
      for(let u of [left,right-.032])block(u,u+.032,lo+.035,hi-.045,.045,metal,plain,depth);
      for(let y of [lo+.04,hi-.093])block(left,right,y,y+.04,.045,metal,plain,depth);
    }
    const slides=living||type==='bed';
    pane(mid,end,-.027,slides);
    if(slides)flush();
    pane(start,mid,.027,false);
    if(slides){
      block(start+.055,start+.08,.97,1.2,.125,0x786951,plain,.027);
      const door=new T.Group();flush(door);scene.add(door);
      moving.push({door,x:(start+mid)/2,z:line,open:0,travel:mid-start});
    }
  }
}
// One unbroken neutral surface over each adjoining part of the slab.
function floorSurface(left,right,back,front){
  batch(limestone).quad(V(left,.1,back),V(right,.1,back),V(right,.1,front),V(left,.1,front),C(0xe4e1da),right-left,front-back,left,back);
}
// Both entry passages have plasterboard ceilings. The central living area stays open.
function interior(){
  const originalSeed=seed;
  const flatRooms=[
    [-8.30,-4.55,-9.65,-1], // primary suite, dressing and bath
    [-4.55,-1.18,-9.65,-6.24], // main entry, WC and laundry
    [-1.18,.79,-9.65,-6.24], // shower room
    [.79,2.975,-9.65,-5.00],[2.975,4.05,-9.65,-5.48], // third bedroom
    [4.05,6.13,-8.15,-4.43],[6.13,8.30,-8.15,-5.02], // WC, private hall and bath
    [4.05,6.13,-4.43,-1],[6.13,8.30,-5.02,-1] // second bedroom
  ];
  // Keep the slab underside fixed and the upper face just below the wall caps.
  const slabDepth=partitionTop-ceilingFace-.002;
  for(const [l,r,b,f] of flatRooms)
    box((l+r)/2,ceilingFace+slabDepth/2,(b+f)/2,r-l,slabDepth,f-b,0xffffff,paint);
  // Laundry at 0:18–0:24. Show the access hatch closed in the finished ceiling.
  const hatchSeed=seed;
  box(-1.93,2.534,-6.96,.64,.009,.64,0x797671,plain);
  box(-1.93,2.53,-6.96,.628,.009,.628,0xffffff,paint);
  seed=hatchSeed;
  // Low boxing spans about two fifths of the east wall from the WC corner.
  box(-1.4125,.223,-7.8475,.36,.246,.78,0xf3f1eb,paint);
  box(-1.4125,.356,-7.8475,.36,.02,.78,0xffffff,paint);
  obstacle(-1.4125,-7.8475,.36,.78);
  // Close the main hall above the opening, flush with the laundry wall.
  box(-3.95,(partitionTop+ceilingFace)/2,-6.24,1.20,partitionTop-ceilingFace,.105,0xffffff,paint);
  // Soffit above the unframed passage to bedroom 2.
  box(5.55,(partitionTop+ceilingFace)/2,-4.43,1.16,partitionTop-ceilingFace,.105,0xffffff,paint);

  // Staggered shakes run downhill across narrow horizontal battens.
  // Four courses share one repeating map, keeping the joints off the mesh.
  const shakes=texture(1536,384,(ctx,w,h)=>{
    ctx.fillStyle='#302821';ctx.fillRect(0,0,w,h);
    const tones=['#998671','#ab987b','#948c78','#a19a83','#87725d','#9b856d','#a49f8c','#887f6c'];
    for(let row=0;row<4;row++){
      const y=row*96;
      for(let x=0;x<w;){
        let width=Math.round(rand(48,97));
        if(x+width+40>w)width=w-x;
        ctx.save();ctx.beginPath();ctx.rect(x+1,y,width-rand(1.5,3.5),96);ctx.clip();
        ctx.fillStyle=tones[floor(rand(0,tones.length))];ctx.fillRect(x,y,width,96);
        const knot=rand()<.21,kx=x+width*rand(.25,.75),ky=y+rand(15,81);
        for(let j=0;j<width*1.4;j++){
          const u=x+rand(0,width),v=y+rand(-64,72);
          ctx.strokeStyle=rand()<.5?'#32231c30':'#fff3c92b';
          ctx.lineWidth=rand(.3,1.8);ctx.beginPath();ctx.moveTo(u,v);
          const bend=knot?Math.sign(u-kx)*8*exp(-abs(u-kx)/10):0;
          ctx.quadraticCurveTo(u+bend,ky,u+rand(-2,2),v+rand(32,141));ctx.stroke();
        }
        if(knot){
          for(let i=1;i<=4;i++){
            ctx.beginPath();ctx.ellipse(kx,ky,1.45*i,2.3*i,.14,0,TAU);
            ctx.strokeStyle='#41302272';ctx.stroke();
          }
        }
        const shade=ctx.createLinearGradient(0,y,0,y+96);
        shade.addColorStop(0,'#201810be');shade.addColorStop(.27,'#20181000');
        shade.addColorStop(.74,'#20181000');shade.addColorStop(1,'#201810ce');
        ctx.fillStyle=shade;ctx.fillRect(x,y,width,96);ctx.restore();x+=width;
      }
    }
    grain(ctx,w,h,23);
  });
  const backing=solid(shakes);
  backing.onBeforeCompile=wood.onBeforeCompile;
  roofBackingMaterial=backing;
  const boards=batch(backing),boardDepth=.192;
  const pitchY=z=>roofLevel(0,z);
  for(const sign of [-1,1]){
    const span=sign>0?-roofCenter:roofCenter+9.65;
    const edge=z=>min(6.19,5.72+abs(z-roofCenter)*3.64/6.215);
    for(let i=0;i*boardDepth<span;i++){
      const z1=roofCenter+sign*max(ridgeSlot.depth,i*boardDepth);
      const z2=roofCenter+sign*max(ridgeSlot.depth,min(span,(i+1)*boardDepth));
      const y1=pitchY(z1)-.098,y2=pitchY(z2)-.098;
      const tint=C(0xfff9eb).multiplyScalar(rand(.89,1.13));
      const start=rand(),end=start+abs(z2-z1)/(4*boardDepth);
      const v=floor(start*4)*.25;
      function strip(a,b,c,d){
        const first=boards.pos.length/3;
        for(const [x,y,z,t] of [[a,y1,z1,v],[b,y1,z1,v],[c,y2,z2,v+end-start],[d,y2,z2,v+end-start]])
          boards.vert(V(x,y,z),x/3.2+start,t,tint);
        for(const n of [0,1,2,0,2,3])boards.idx.push(first+n);
        if(i&&b-a>.04)box((a+b)/2,y1-.021,z1,b-a,.042,.045,0xffedd2,wood);
      }
      if(sign<0||z2<=valleyZ)strip(-4.57,edge(z1),edge(z2),-4.57);
      else {
        strip(-4.57,gableX-halfGable(z1),gableX-halfGable(z2),-4.57);
        strip(gableX+halfGable(z1),edge(z1),edge(z2),gableX+halfGable(z2));
      }
    }
  }
  // Long ridge, purlins and bearing plates. The original rafters remain
  // visible between the planks and these heavier members.
  const stock=0xead9c1;
  box(.57,4.365,roofCenter,10.29,.255,.19,stock,wood);
  for(let z of [-2.28,-6.50,-8.26,-9.39]){
    const right=z< -8.15?4.05:6.13;
    const part=(a,b)=>box((a+b)/2,pitchY(z)-.29,z,b-a,.165,.14,stock,wood);
    if(z>valleyZ){
      part(-4.55,gableX-halfGable(z));part(gableX+halfGable(z),right);
    }else part(-4.55,right);
  }
  // Transverse timber trusses with paired ties, verticals and diagonal
  // struts. Their bearing locations are inferred from the room spans.
  // At 1:07 and 2:17 the outer ties sit on the bedroom walls, with
  // the diagonal braces visible through the open space above them.
  const bearing=partitionTop+.096,centerTie=3.10;
  for(const [x,rear,tie] of [[-4.55,-8.45,bearing],[gableX,-6.24,centerTie],[4.05,-8.15,bearing]]){
    if(x===gableX){
      const support=tie-.096-partitionTop;
      box(x,partitionTop+support/2,rear,.24,support,.105,stock,wood);
    }
    const apex=V(x,pitchY(roofCenter)-.39,roofCenter);
    const joint=z=>V(x,(x===gableX?max(pitchY(z),gableY):pitchY(z))-.39,z);
    for(const side of [-1,1]){
      box(x+side*.088,tie,rear/2,.063,.192,-rear,stock,wood);
    }
    box(x,(tie+apex.y)/2,roofCenter,.115,apex.y-tie,.137,stock,wood);
    for(const end of [0,rear]){
      const foot=V(x,tie,end),knee=joint(mix(roofCenter,end,.51));
      if(x===gableX&&end===0){
        beam(joint(valleyZ),apex,.134,.174,stock);
        beam(V(x,tie,valleyZ),joint(valleyZ),.115,.12,stock);
      }else beam(joint(end),apex,.134,.174,stock);
      if(x!==gableX&&end===0){
        // End the original diagonal at the attic edge without changing its slope.
        const z=-1,brace=V(x,mix(tie,knee.y,z/knee.z),z);
        beam(brace,knee,.108,.122,stock);
        box(x,(tie+brace.y)/2,z,.108,brace.y-tie,.11,stock,wood);
      }else beam(foot,knee,.108,.122,stock);
      if(abs(end-roofCenter)>2.7){
        beam(V(x,tie,roofCenter),knee,.108,.122,stock);
        box(x,(tie+knee.y)/2,knee.z,.108,knee.y-tie,.11,stock,wood);
      }
    }
    // Paired washer plates and hex heads at the brace connections.
    for(const end of [0,rear]){
      const knee=joint(mix(roofCenter,end,.51));
      for(const side of [-1,1])for(const offset of [-.042,.042]){
        const p=V(x+side*.067,knee.y,knee.z+offset);
        rod(p,p.clone().add(V(side*.005,0,0)),.023,.023,0x51483a,plain,12);
        rod(p.clone().add(V(side*.005,0,0)),p.clone().add(V(side*.017,0,0)),.016,.014,0xa39a88,plain,6);
        rod(p.clone().add(V(side*.017,0,0)),p.clone().add(V(side*.0175,0,0)),.014,0,0x958770,plain,6);
      }
    }
    for(const z of [rear+.18,roofCenter,-.18]){
      for(const side of [-1,1])for(const offset of [-.04,.04]){
        const pin=V(x+side*.118,tie+offset,z);
        rod(pin,pin.clone().add(V(side*.012,0,0)),.019,.017,0x7e7362,plain,6);
      }
    }
  }
  seed=originalSeed;
}
// As built at 0:48 and 1:31: L-shaped headers meet over the inside corners.
const deckCorners=[-3.17,2.67],wingZ=.86,frontZ=3.87,postWidth=.26;
function villa(){
  const wallSeed=seed;
  // Measured from interior-plan.png at ~74.4 px/m, with the main facade
  // centred near (670,758). Wall coordinates are centrelines in metres.
  wall(-4.63,4.13,0,[[-2.24,2.21,'kitchen',1.12,2.22],[1.35,3,'living']]);
  wall(-8.38,-4.55,-1,[[-7.32,1.76,'bed']]);
  wall(4.05,8.38,-1,[[6.62,1.94,'bed']]);
  for(let x of [-4.55,4.05])wall(-1,.08,x,[],true);
  wall(-9.73,-.92,-8.3,[[-8.36,.8,'slat',1.56],[-7.31,.8,'slat',1.56],[-4.42,.8,'slat',1.1]],true);
  wall(-8.23,-.92,8.3,[[-6.98,.8,'slat',1.56],[-4.46,.8,'slat',1.1]],true);
  wall(-8.38,4.13,-9.65,[[-6.36,.8,'slat',1.56],[-3.91,.99,'entry',.1,2.18],[-1.69,.8,'slat',1.56],[.30,.8,'slat',1.56],[2.56,1.80,'window',1.1]]);
  wall(-9.73,-8.15,4.05,[[-9.03,.6,'slat',1.1]],true);
  wall(4.05,8.38,-8.15,[[4.57,.6,'slat',1.56],[5.59,.89,'entry',.1,2.18]]);

  // Clear door sizes exclude the 30 mm jambs. Internal doors are shown open.
  const pass=(position,width=.83)=>[position,width+.06,'pass',.1,2.18];
  const across=(x1,x2,z,holes=[])=>wall(x1,x2,z,holes,false,true);
  const along=(x,z1,z2,holes=[])=>wall(z1,z2,x,holes,true,true);
  // Primary suite. Both dressing room openings have unframed returns.
  along(-4.55,-9.65,-1,[pass(-7.35)]);
  across(-8.3,-4.55,-7.86,[pass(-6.06)]);
  along(-6.59,-7.86,-6.76,[pass(-7.34,.73)]);
  across(-8.3,-6.41,-6.76);across(-5.19,-4.55,-6.76);
  across(-8.3,-6.31,-4.89);across(-5.28,-4.55,-4.89);
  // The guest WC and laundry have separate doors on the east of the entry.
  along(-3.10,-9.65,-8.29,[pass(-8.79,.73)]);
  across(-3.35,-1.18,-8.29);
  along(-3.33,-8.29,-6.24,[pass(-7.78)]);
  along(-1.18,-9.65,-6.24);
  across(-3.33,.79,-6.24);
  // Bedroom 3: shower access and the recessed living alcove.
  along(.79,-9.65,-4.36,[pass(-9.05,.93)]);
  // 2.29 m across the outside faces, including two 105 mm returns.
  across(.79,2.975,-5.00);
  along(2.975,-5.64,-4.36);
  across(2.975,4.05,-5.48,[pass(3.50)]);
  // Open from living into the short lobby. Its side doorway leads into
  // the private entry. The WC opens off that entry, facing the bath door.
  along(4.05,-8.15,-1,[pass(-4.915)]);
  across(4.05,5.06,-5.48);
  along(5.06,-8.15,-5.48,[pass(-6.69,.73)]);
  along(6.13,-8.15,-4.36,[pass(-6.77)]);
  across(6.13,8.3,-5.02);
  across(4.05,4.97,-4.43); // bedroom 2 walk-through beside this return

  roomMap=roomShadows(solids);
  // Keep downstream timber textures, terrain and plant seeds independent
  // of partition edits. The original wall pass consumed 4296 random draws.
  seed=wallSeed;
  for(let n=0;n<4296;n++)rand();
  for(const [a,b,c,d,oldTileCount] of [[-8.38,4.05,-9.73,-1,234],[4.05,8.38,-8.23,-1,77],[-4.63,4.13,-1,.08,26]]){
    box((a+b)/2,-.14,(c+d)/2,b-a,.46,d-c,sand,stucco);
    for(let n=0;n<12;n++)rand(); // retain the former ceiling UV draws
    floorSurface(a,b,c,d);
    // Preserve the original stream for all other surfaces. Each old tile
    // used one shade draw and two UV draws for each of its six box faces.
    for(let n=0;n<oldTileCount*13;n++)rand();
  }
  for(let [x,z] of [[-3.92,-10.13],[5.58,-8.63]])box(x,-.042,z,1.24,.14,.85,0xd1bda2,stucco);
  // Finished timber deck over the dark joists. Only the inboard beam bears on piers.
  for(const [l,r,back,front] of [[-8.38,-4.55,-1,1],[4.05,8.38,-1,1],[-4.55,4.05,.08,1],[-3.3,2.8,1,4]]){
    const count=Math.round((front-back)/.128),pitch=(front-back)/count;
    for(let i=0;i<count;i++)box((l+r)/2,-.024,back+(i+.5)*pitch,r-l,.048,pitch-.004,C(0xffe5c2).multiplyScalar(rand(.75,1)),wood);
    for(let x=l+.15;x<r;x+=.45)box(x,-.115,(front+back)/2,.072,.145,front-back-.08,0x574a40,wood);
    for(let x of [l+.09,r-.09]){
      const concrete=batch(stucco),first=concrete.pos.length;
      box(x,-.19,(front+back)/2,.18,.37,front-back-.015,sand,stucco);
      if(back===1)for(let j=first;j<concrete.pos.length;j+=3)
        if(concrete.pos[j+1]<-.37)concrete.pos[j+1]+=.12*clamp((concrete.pos[j+2]-(back+.0075))/(front-back-.015));
    }
    const edge=batch(stucco),first=edge.pos.length;
    box((l+r)/2,-.188,front-.09,r-l,.367,.18,sand,stucco);
    if(back===1)for(let j=first;j<edge.pos.length;j+=3)if(edge.pos[j+1]<-.37)edge.pos[j+1]+=.12;
  }
  for(let z of [1.8,2.85])box(-.25,-.23,z,5.78,.11,.09,0x343433);
  for(let x of [-3.06,2.56,-8.24,8.24,-4.65,4.16]){
    let supportZ=abs(x)<3.3?1.34:.84;
    box(x,-1.28,supportZ,.31,2.14,.31,0xb2a38a,stucco);
    box(x,-.45,supportZ,.36,.18,.36,sand,stucco);
  }
  for(const [x,z] of [...deckCorners.map(x=>[x,frontZ]),...[-8.24,8.24,...deckCorners].map(x=>[x,wingZ])]){
    box(x,1.20,z,postWidth,2.40,postWidth,sand,stucco);obstacle(x,z,postWidth,postWidth);
  }
  function rail(x,z,u,v){
    const n=Math.ceil(hypot(x-u,z-v)/1.65);
    for(let i=0;i<=n;i++){
      let a=mix(x,u,i/n),b=mix(z,v,i/n);
      box(a,.51,b,.038,1.02,.038,metal);
      box(a,.014,b,.105,.028,.105,metal);
    }
    for(let i=1;i<=7;i++)beam(V(x,i*.145,z),V(u,i*.145,v),i===7?.054:.019,i===7?.04:.018,metal,plain);
    obstacle((x+u)/2,(z+v)/2,abs(x-u)+.04,abs(z-v)+.04);
  }
  rail(-8.24,.9,-3.17,.9);rail(2.67,.9,8.24,.9);
  rail(-3.17,3.88,2.67,3.88);
  for(let x of [-3.17,2.67])rail(x,.9,x,3.88);
  for(let x of [-8.24,8.24])rail(x,-1,x,.9);
  roof();interior();
  // Close the ridge except at the two ventilation openings.
  for(const [z0,z1] of [[roofCenter-ridgeSlot.depth,roofCenter],[roofCenter,roofCenter+ridgeSlot.depth]])
    for(const [left,right] of [[-5.72,ridgeSlot.runs[0][0]],[ridgeSlot.runs[0][1],ridgeSlot.runs[1][0]],[ridgeSlot.runs[1][1],5.72]])
      for(const [material,drop,color] of [[wood,.08,0x8b684a],[shingles,0,0xfff6ee],[roofBackingMaterial,.098,0xfff9eb]]){
        const l=material===roofBackingMaterial?max(left,-4.57):left;
        if(l<right)batch(material).quad(V(l,roofLevel(0,z0)-drop,z0),V(right,roofLevel(0,z0)-drop,z0),V(right,roofLevel(0,z1)-drop,z1),V(l,roofLevel(0,z1)-drop,z1),C(color),(right-l)/3,ridgeSlot.depth/2.65,l/3,0);
      }
  flush();
}
function roof(){
  // Hipped planes use physical roof-space UVs so every shingle course stays horizontal.
  function slope(a,b,c,d,valley=false,front=false,rear=false){
    const axis=b.clone().sub(a).normalize(),len=a.distanceTo(b);
    let s=d.clone().sub(a).dot(axis),t=c.clone().sub(a).dot(axis);
    const run=sqrt(max(0,a.distanceToSquared(d)-s*s));
    for(let [mat,y,col] of [[wood,-.08,0x8b684a],[shingles,0,0xfff6ee]]){
      const bt=batch(mat),i=bt.pos.length/3;
      for(let [p,u,v] of [[a,0,0],[b,len,0],[c,t,run],[d,s,run]])
        bt.vert(p.clone().add(V(0,y,0)).add((rear||front)&&p.z===roofCenter?V(0,-ridgeSlot.depth*roofPitch,(rear?-1:1)*ridgeSlot.depth):V(0,0,0)),u/3,v/2.65,C(col));
      if(front){
        // Fan from the intersection to both hips, omitting the triangle
        // over the living room. Retain the soffit outside the front wall.
        for(const [x,z] of [[gableX,valleyZ],[gableX-halfGable(0),0],[gableX+halfGable(0),0]])
          bt.vert(V(x,roofLevel(0,z)+y,z),(x-a.x)/3,(a.z-z)*run/(a.z-d.z)/2.65,C(col));
        for(const n of [0,1,6,0,6,5,0,5,4,0,4,3,3,4,2,2,4,1,1,4,6])bt.idx.push(i+n);
      }else if(valley){
        // The return changes direction at the facade where the two
        // slopes meet. Clip its hidden corner out of the vaulted space.
        const f=(roofLevel(0,0)-b.y)/(c.y-b.y);
        bt.vert(V(mix(b.x,c.x,f),roofLevel(0,0)+y,0),len/3,f*run/2.65,C(col));
        bt.idx.push(i,i+1,i+4, i,i+4,i+3, i+4,i+2,i+3);
      }else bt.idx.push(i,i+1,i+2,i,i+2,i+3);
    }
    beam(a.clone().add(V(0,-.085,0)),b.clone().add(V(0,-.085,0)),.115,.18,teak);
    beam(a.clone().add(V(0,-.006,0)),b.clone().add(V(0,-.006,0)),.14,.045,0x674230,plain);
    for(let i=.16;i<len;i+=.49){
      const f=min(1,s>0?i/s:1,t<len?(len-i)/(len-t):1);
      let p=a.clone().addScaledVector(axis,i).add(V(0,-.145,0));
      const end=p.clone().addScaledVector(d.clone().sub(a).addScaledVector(axis,-s),f);
      if(front&&abs(p.x-gableX)<halfGable(0)){
        const cut=valleyZ+abs(p.x-gableX)*gablePitch/roofPitch;
        beam(p,V(p.x,roofLevel(0,0)-.145,0),.083,.15,teak);
        beam(V(p.x,roofLevel(0,cut)-.145,cut),end,.083,.15,teak);
      }else beam(p,end,.083,.15,teak);
    }
  }
  function cap(a,b,beamEnd=b){
    const n=Math.ceil(a.distanceTo(b)/.29);
    for(let i=0;i<n;i++)rod(a.clone().lerp(b,i/n),a.clone().lerp(b,(i+1.08)/n),.11,.09,C(0x97664d).multiplyScalar(rand(.82,1.2)),plain,9);
    beam(a.clone().add(V(0,-.14,0)),beamEnd.clone().add(V(0,-.14,0)),.18,.21,teak);
  }
  let A=V(-9.36,2.86,1.86),B=V(9.36,2.86,1.86),D=V(-9.36,2.86,-10.57),E=V(9.36,2.86,-10.57);
  let L=V(-5.72,4.72,-4.355),R=V(5.72,4.72,-4.355);
  slope(A,B,R,L,false,true);slope(B,E,R,R);slope(E,D,L,R,false,false,true);slope(D,A,L,L);
  cap(A,L);cap(B,R);cap(D,L);cap(E,R);
  // Raised ridge vent. Stop the common rafters behind the two sawn
  // gable ends and mitre the exposed fascia at the peak.
  const ridgeY=5.36,ventHalf=.89,ridgeX=6.06;
  box(0,4.98,roofCenter,11.53,.08,.30,0xb8ab91);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++)box(0,4.57+i*.068,roofCenter+.66*side,11.64,.035,.09,0xf0bc83,wood);
    for(let x=-5.73;x<5.8;x+=.96)box(x,4.72,roofCenter+.66*side,.065,.38,.09,teak,wood);
    const z=roofCenter+ventHalf*side;
    slope(V(-5.83,4.92,z),V(5.83,4.92,z),V(5.83,ridgeY,roofCenter),V(-5.83,ridgeY,roofCenter));
  }
  
  for(const end of [-1,1]){
    const X=end*ridgeX;
    for(const side of [-1,1]){
      const point=(x,t,drop)=>V(x,ridgeY-.44*t-drop,roofCenter+side*t*ventHalf);
      // Continue the shingle courses over the projecting bargeboards.
      const u=end<0?0:11.66/3,v=u+.23*end/3;
      batch(shingles).quad(point(end*5.83,1,0),point(X,1,0),point(X,0,0),point(end*5.83,0,0),
        C(0xfff6ee),v-u,.994/2.65,u,0);
      const strip=(front,rear,y0,y1,material,color)=>{
        const g=batch(material),c=C(color);
        g.quad(point(front,0,y0),point(front,1,y0),point(front,1,y1),point(front,0,y1),c,.56,.38);
        g.quad(point(front,0,y1),point(front,1,y1),point(rear,1,y1),point(rear,0,y1),c,.56,.45);
        g.quad(point(front,1,y0),point(rear,1,y0),point(rear,1,y1),point(front,1,y1),c,.15,.38);
      };
      strip(X,end*5.82,0,.045,plain,0x65402c);
      strip(end*6.035,end*5.82,.045,.188,wood,0xf7ce98);
      strip(end*6.038,end*5.825,.188,.207,plain,0xd7aa76);
      // Shadowed triangular recess, behind the timber lip.
      batch(plain).quad(point(end*5.81,0,.065),point(end*5.81,1,.065),
        V(end*5.81,4.63,roofCenter+side*ventHalf),V(end*5.81,4.63,roofCenter),C(0x130f0c));
    }
  }

  // A slim ridge tile ends flush with the rake, without a projecting beam.
  for(let i=0;i<42;i++)rod(V(-ridgeX+i*ridgeX/21,ridgeY,roofCenter),
    V(-ridgeX+(i+1)*ridgeX/21,ridgeY,roofCenter),.062,.052,C(0x84523b).multiplyScalar(rand(.85,1.15)),plain,10);
  // Rendered concrete headers below the timber roof, flush with the posts.
  const header=(x,z,w,d)=>box(x,2.59,z,w,.38,d,sand,stucco);
  for(const x of [-8.24,8.24])header(x,-.095,postWidth,1.65);
  for(const corner of deckCorners){
    const outer=Math.sign(corner)*(8.24+postWidth/2);
    const inner=corner-Math.sign(corner)*postWidth/2;
    header((outer+inner)/2,wingZ,abs(outer-inner),postWidth);
  }
  for(let i=0;i<12;i++)rand(); // keep the original roof texture sequence
  const a=V(-4.04,2.94,4.78),b=V(3.54,2.94,4.78),p=V(-.25,4.12,1.22),q=V(gableX,gableY,valleyZ);
  slope(a,b,p,p);cap(a,p);cap(b,p);cap(p,q);
  // Valley beams, light timber lining, battens and short jack rafters.
  const savedGable=seed;
  const lining=solid(woodMap,{emissive:0xffdfaa,emissiveIntensity:.62,emissiveMap:woodMap});
  for(const sign of [-1,1]){
    const pt=(z,f,drop)=>V(gableX+sign*halfGable(z)*f,gableY-halfGable(z)*f*gablePitch-drop,z);
    const edge=pt(0,1,.255);
    beam(pt(valleyZ,1,.255),edge,.16,.26,teak);
    for(let i=0;i<14;i++){
      const z=valleyZ*i/14,next=valleyZ*(i+1)/14+.003;
      batch(lining).quad(pt(z,0,.10),pt(z,1,.10),pt(next,1,.10),pt(next,0,.10),C(0xffe8b5),1.2,.19,0,i*.19);
    }
    for(let z=-.84;z>valleyZ+.12;z-=.46)
      beam(pt(z,0,.185),pt(z,1,.185),.078,.148,teak);
    for(let i=1;i<14;i++){
      const f=i/14;
      beam(pt(0,f,.124),pt(valleyZ*(1-f),1,.124),.042,.044,teak);
    }
    beam(pt(-.09,0,.161),pt(-.09,1,.161),.08,.082,teak);
    beam(pt(-.84,0,.31),pt(-.84,1,.31),.115,.155,teak);
  }
  seed=savedGable;
  for(const k of [a,b]){
    // Stop the terrace eaves at the facade. The triangular valley still
    // overlaps the main roof above, without running rafters through the room.
    slope(k,V(k.x,k.y,0),q,p,true);
    for(let n=0;n<5*12;n++)rand(); // five trimmed rafter boxes
    const x=deckCorners[k===a?0:1];
    header(x,(wingZ+frontZ)/2,postWidth,frontZ-wingZ-postWidth);
    beam(V(x,2.7,3.87),V(-.25,3.07,3.87),.13,.17,teak);
  }
  header(-.25,3.87,6.10,.26);
  // Small louvred gable on the front pitch.
  for(let i=0;i<7;i++)box(-.25,3.79+i*.073,2.29,2.56-i*.36,.074,.14,0x805737,wood);
  for(let s of [-1,1]){
    let x=-.25+1.38*s;
    slope(V(x,3.825,2.31),V(x,3.825,1.1),V(-.25,4.32,1.1),V(-.25,4.32,2.31));
    beam(V(x,3.8,2.32),V(-.25,4.3,2.32),.12,.1,teak);
  }
}
villa();
