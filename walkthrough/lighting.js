'use strict';
// Positions are in metres.
function createLighting(){
  const saved=seed, circuits=new Map(), targets=[],sources=[];
  const porcelain=0xfff9ed,black=0x393632,bronze=0xac8655;
  const face=(a,b,c,d,mat)=>batch(mat).quad(a,b,c,d,C(0xffffff));
  function circuit(name){
    if(!circuits.has(name))circuits.set(name,{
      name,on:false,lens:new T.MeshBasicMaterial({side:T.DoubleSide}),
      rocker:new T.MeshBasicMaterial({side:T.DoubleSide}),points:[]
    });
    return circuits.get(name);
  }
  function light(name,x,y,z,r=3,power=.75){
    const group=circuit(name);
    const source={x,y,z,r,power,group};
    sources.push(source);group.points.push(source);
    return group.lens;
  }
  function disc(x,y,z,r,material){
    const b=batch(material),color=C(0xffffff);
    const pt=a=>V(x+r*cos(a),y,z+r*sin(a));
    for(let i=0;i<24;i++){
      const j=b.pos.length/3;
      for(const p of [V(x,y,z),pt(i*TAU/24),pt((i+1)*TAU/24)])b.vert(p,.5,.5,color);
      b.idx.push(j,j+1,j+2);
    }
  }
  function down(name,x,z,r=.055){
    const y=ceilingFace-.003;
    disc(x,y,z,r+.014,plainWhite);
    disc(x,y-.002,z,r,light(name,x,y-.05,z,2.55,.69));
  }
  const plainWhite=solid(null);
  function panel(name,x,z,y=ceilingFace){
    box(x,y-.018,z,.60,.036,.60,porcelain);
    box(x,y-.039,z,.554,.009,.554,porcelain,light(name,x,y-.08,z,3.5,.95));
  }
  const living='Living room',island='Kitchen',salon='Salon',deck='Terrace',outside='Exterior',
    entry='Main entry',hall='Private entry',laundry='Laundry',guest='Guest WC',dressing='Dressing room';
  // Light sources remain available on their circuits without hanging fixtures.
  light(living,1.5,2.5,-2.31,3.05,.67);
  light(island,-2.21,2.5,-2.9,3.05,.67);
  // Wall normals point into the occupied space.
  const S=0,E=PI/2,N=PI,W=-PI/2;
  function wall(x,y,z,a){
    const u=V(cos(a),0,-sin(a)),n=V(sin(a),0,cos(a));
    const pt=(dx,dy,dz)=>V(x,y+dy,z).addScaledVector(u,dx).addScaledVector(n,dz);
    const slab=(dx,dy,dz,w,h,d,color,mat=plain)=>{
      const p=pt(dx,dy,dz);
      box(p.x,p.y,p.z,w,h,d,color,mat,new T.Quaternion().setFromAxisAngle(V(0,1,0),a));
    };
    return {pt,slab,n};
  }
  function sconce(name,x,z,a,exterior=false){
    const {pt,slab}=wall(x,exterior&&z===-.92?2.43:2.14,z,a),p=pt(0,0,.18);
    const m=light(name,p.x,p.y,p.z,exterior?2.8:2.45,.64);
    slab(0,0,.027,.14,.23,.055,exterior?black:bronze);
    slab(0,0,.089,.123,.184,.083,porcelain,m);
    for(const s of [-1,1])slab(0,s*.103,.083,.15,.027,.12,exterior?black:bronze);
  }
  sconce(salon,-2.23,-6.1875,S);sconce(salon,.7375,-5.38,W);
  panel(deck,-1.86,2.14,2.57);panel(deck,1.31,2.14,2.57);
  // Support the terrace panels from the pitched deck roof.
  for(const x of [-1.86,1.31])for(const s of [-1,1])for(const t of [-1,1]){
    const u=x+s*.24,v=2.14+t*.24;
    rod(V(u,2.57,v),V(u,gableAt(u)-.075,v),.004,.004,black);
  }
  for(const x of [-4.35,-.56,3.91])sconce(outside,x,.08,S,true);
  for(const x of [-6.46,6.25])sconce(outside,x,-.92,S,true);
  for(const x of [-4.53,-3.12])sconce(outside,x,-9.73,N,true);
  for(const x of [5.02,6.13])sconce(outside,x,-8.23,N,true);
  const bed=['Chambre 1','Chambre 2','Chambre 3'];
  for(const [i,x,z] of [[0,-6.46,-2.99],[1,6.25,-2.73],[2,2.43,-7.62]])panel(bed[i],x,z);
  const baths=['Bath 1','Bath 2','Bath 3'];
  for(const [i,x,z] of [[0,-6.2,-8.51],[0,-5.32,-8.51],[1,6.88,-6.94],[1,7.69,-6.94],[2,-.05,-9.13],[2,-.05,-7.95]])
    down(baths[i],x,z,.069);
  for(const [name,x,z] of [[entry,-3.94,-8.56],[entry,-3.94,-7.26],[hall,5.57,-6.76],[guest,-2.13,-8.97],['WC 1',-7.43,-7.32],['WC 2',4.57,-6.83],[dressing,-5.79,-5.85],[dressing,-7.09,-5.85],[bed[1],7.32,-4.68],[bed[2],1.55,-8.88]])down(name,x,z);
  const ly=ceilingFace-.082;
  rod(V(-2.22,ly,-7.33),V(-2.22,ceilingFace,-7.33),.155,.16,porcelain,plain,28);
  disc(-2.22,ly,-7.33,.145,light(laundry,-2.22,ly,-7.33,2.6,.82));
  const readers=['Reading · left','Reading · right'];
  for(const [i,z] of [[0,-1.65],[1,-3.91]]){
    box(-8.195,1.38,z,.05,.14,.083,bronze);
    rod(V(-8.17,1.38,z),V(-8.035,1.38,z),.012,.012,bronze);
    rod(V(-8.035,1.31,z),V(-8.035,1.4,z),.045,.035,bronze,plain,18);
    disc(-8.035,1.309,z,.041,light(readers[i],-7.99,1.26,z,1.34,.8));
  }

  // French socket faceplates, with a recessed cup, two contacts and earth pin.
  const whitePlate=solid(null,{emissive:0xbfc7ce});
  const cup=solid(texture(128,128,c=>{
    c.fillStyle='#ffffff';c.fillRect(0,0,128,128);
    const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
    dot(64,64,40,'#b2b5b8');dot(64,67,37,'#f2f3f4');
    for(const x of [45,83])dot(x,66,6,'#302d2a');
    dot(64,45,6,'#888c90');dot(64,43,4,'#d7dadd');
  }));
  cup.emissive.copy(whitePlate.emissive);cup.emissiveMap=cup.map;
  function outlet(x,z,a,y=.4,count=1,cover=false){
    const {slab,pt}=wall(x,y,z,a);
    slab(0,0,.009,count*.083,.084,.018,0xffffff,whitePlate);
    for(let i=0;i<count;i++){
      const u=(i-(count-1)/2)*.083;
      const p=(s,t)=>pt(u+s*.04,t*.04,.019);
      face(p(-1,-1),p(1,-1),p(1,1),p(-1,1),cup);
      if(cover){
        slab(u,0,.025,.071,.068,.009,0xffffff,whitePlate);slab(u,.034,.031,.07,.008,.012,0xeeeeee,whitePlate);
      }
    }
  }
  for(const z of [-1.81,-4.12])outlet(-8.22,z,E,.94,2);
  outlet(-4.63,-1.84,W,.95,2);
  for(const z of [-1.66,-3.57])outlet(4.13,z,E,.78,2);
  outlet(4.84,-4.3775,S);outlet(3.97,-3.7,W);
  outlet(.8425,-7.13,E);outlet(3.97,-8.79,W,.75);outlet(3.97,-6.53,W,.75);
  outlet(.56,-6.1875,S);outlet(-3.1,-6.1875,S,.4,2);
  outlet(3.97,-1.25,W);outlet(1.79,-4.9475,S,.4,2);
  outlet(-4.455,-1.03,E,1.2,2);outlet(-4.455,-2.78,E,1.2,2);
  outlet(-3.68,-.062,N,1.2,2);
  outlet(-4.47,-8.04,E);outlet(-1.107,-9.33,E);outlet(-1.2325,-6.6,W,1.2,1,true);
  outlet(-4.75,-9.549,S,1.2);outlet(8.12,-8.05,S,1.2);
  outlet(5.56,-.92,S,.4,1,true);outlet(-.84,.08,S,.4,1,true);
  outlet(-3.22,-9.73,N,.4,1,true);outlet(6.73,-8.23,N,.4,1,true);

  // Electrical outlets around the shell.
  outlet(-4.47,-4.22,E,.30);outlet(-4.47,-3.39,E,.70);
  outlet(-4.47,-1.83,E,.70,2);outlet(-4.47,-1.83,E,2.30);
  outlet(-2.96,-.08,N,.70);outlet(-1.2325,-7.44,W,.70);
  outlet(-4.47,-8.47,E,.4);
  function switches(x,z,a,names,y=1.2){
    const {pt,slab,n}=wall(x,y,z,a);
    slab(0,0,.009,names.length*.084,.087,.018,0xffffff,whitePlate);
    names.forEach((name,i)=>{
      const u=(i-(names.length-1)/2)*.084,group=circuit(name);
      slab(u,0,.02,.064,.067,.004,0xb3b5b7);
      slab(u,0,.025,.06,.062,.009,0xffffff,whitePlate);
      slab(u,-.017,.030,.019,.004,.002,porcelain,group.rocker);
      targets.push({p:pt(u,0,.03),n,group});
    });
  }
  switches(-3.11,-6.1875,S,[island,living,salon]);
  switches(-4.47,-5.13,E,[island,entry]);
  switches(-.72,-.08,N,[living,deck,outside]);
  switches(3.15,-.08,N,[deck,outside]);
  switches(3.0275,-4.72,E,[living,salon]);
  switches(-3.26,-9.57,S,[outside,entry]);switches(-4.47,-7.96,E,[entry]);
  switches(-2.83,-8.3425,N,[guest]);switches(-3.2775,-7.12,E,[laundry]);
  switches(-4.63,-6.855,W,[dressing]);switches(-6.78,-6.8125,N,['WC 1']);
  switches(-5.42,-7.9125,N,[baths[0]]);
  switches(-5.08,-4.8375,S,[bed[0],dressing]);
  switches(-4.93,-1.08,N,[outside,bed[0]]);
  switches(5.1125,-7.66,E,[outside,hall]);switches(5.1125,-5.95,E,[hall]);
  switches(5.0075,-6.1,W,['WC 2']);switches(6.203,-6.04,E,[baths[1]]);
  switches(4.33,-4.3775,S,[bed[1],hall]);switches(5.41,-1.08,N,[bed[1],outside]);
  switches(2.68,-5.0525,N,[bed[2]]);switches(1.07,-9.57,S,[baths[2]]);
  switches(3.97,-6.46,W,[bed[2]]);

  for(const [i,z] of [[0,-1.65],[1,-3.91]])switches(-8.22,z,E,[readers[i],bed[0]],1.09);
  flush();seed=saved;

  // Trace each lamp at four heights and cache diffuse floor, wall and roof bounce.
  const walls=wallPanels;
  function occluded(a,b,x,z){return villaLightRayOccluded(a,1.45,b,x,1.45,z,walls);}
  const Wd=80,Ht=64,lampField=new Float32Array(Wd*Ht*4);
  const half=typeof T.HalfFloatType!=='undefined'&&typeof T.DataUtils?.toHalfFloat==='function';
  const bytes=half?new Uint16Array(lampField.length):new Uint8Array(lampField.length);
  const field=new T.DataTexture(bytes,Wd,Ht,T.RGBAFormat,half?T.HalfFloatType:T.UnsignedByteType);
  field.minFilter=field.magFilter=T.LinearFilter;
  const roof=(x,z)=>x>-4.55&&x<4.05&&z>-6.2&&z<0
    ?max(roofLevel(x,z),z>valleyZ?gableAt(x):0):null;
  for(const lamp of sources)lamp.patch=villaLightPatch(lamp,walls,Wd,Ht,4,roof);
  const exposure=daylightExposure;
  function update(){
    lampField.fill(0);
    for(const group of circuits.values()){
      group.lens.color.set(group.on?0xffefbf:0xb8b6ae);
      group.rocker.color.set(group.on?0xffbf52:0x686864);
      group.button.setAttribute('aria-pressed',group.on);
      if(!group.on)continue;
      for(const {patch} of group.points)for(let j=0;j<patch.length;j+=5)
        for(let k=0;k<4;k++)lampField[patch[j]+k]+=patch[j+1+k];
    }
    writeVillaLightField(lampField,bytes,half?T.DataUtils.toHalfFloat:null);
    field.needsUpdate=true;dirty=true;
  }
  // Keep the villa's existing material-specific shaders and ambient occlusion.
  const seen=new Set();
  scene.traverse(o=>{
    const m=o.material;
    // Fixture shaders use procedural reflections, so they need the same
    // day and local circuit field as the standard shell materials.
    if(m?.isShaderMaterial && m.fragmentShader.includes('varying vec3 p,n,tint;') && !seen.has(m)){
      seen.add(m);
      m.uniforms.fixtureDay=exposure;
      m.uniforms.fixtureLight={value:field};
      m.fragmentShader='uniform float fixtureDay; uniform sampler2D fixtureLight;\n'+m.fragmentShader.replace('gl_FragColor=vec4(col,alpha);',`
        vec2 lightUV=(p.xz+vec2(10.,11.))/vec2(20.,16.);
        vec3 flux=texture2D(fixtureLight,lightUV).rgb;
        float level=mix(mix(flux.r,flux.g,smoothstep(.1,1.25,p.y)),flux.b,smoothstep(1.25,2.53,p.y));
        level*=1.-smoothstep(.48,.5,max(abs(lightUV.x-.5),abs(lightUV.y-.5)));
        col*=mix(vec3(.018,.032,.068),vec3(1.),fixtureDay)+vec3(1.,.68,.39)*level*(1.45-.55*fixtureDay);
        gl_FragColor=vec4(col,alpha);`);
    }
    if(!m||seen.has(m)||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial))return;
    seen.add(m);
    const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-villa-light';
    m.onBeforeCompile=function(s,renderer){
      previous.call(this,s,renderer);
      s.uniforms.villaLight={value:field};s.uniforms.dayAmount=exposure;
      s.vertexShader='varying vec3 villaPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 vpLocal=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          vpLocal=instanceMatrix*vpLocal;
        #endif
        villaPoint=(modelMatrix*vpLocal).xyz;`);
      s.fragmentShader='uniform float dayAmount; uniform sampler2D villaLight; varying vec3 villaPoint;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 warm=vec3(1.,.68,.39);
        vec2 st=(villaPoint.xz+vec2(10.,11.))/vec2(20.,16.);
        vec4 flux=texture2D(villaLight,st);
        float level=mix(mix(flux.r,flux.g,smoothstep(.1,1.25,villaPoint.y)),flux.b,smoothstep(1.25,2.53,villaPoint.y));
        float roofHeight=4.72-max(abs(villaPoint.z+4.355)*(1.86/6.215),(abs(villaPoint.x)-5.72)*(1.86/3.64));
        float gable=4.12-abs(villaPoint.x+.25)*(1.18/3.79);
        if(villaPoint.z>(4.72-4.355*(1.86/6.215)-4.12)/(1.86/6.215))roofHeight=max(roofHeight,gable);
        roofHeight=max(2.54,roofHeight);
        level=mix(level,flux.a,smoothstep(2.53,roofHeight,villaPoint.y));
        level*=smoothstep(-.18,.04,villaPoint.y)*(1.-smoothstep(4.8,5.2,villaPoint.y));
        level*=1.-smoothstep(.48,.5,max(abs(st.x-.5),abs(st.y-.5)));
        // Reduce borrowed daylight in the rear bedroom and service rooms,
        // while retaining a brighter pool near the bedroom's rear opening.
        float rear=smoothstep(.65,.78,villaPoint.x)*(1.-smoothstep(4.10,4.24,villaPoint.x))
          *smoothstep(-9.86,-9.68,villaPoint.z)*(1.-smoothstep(-5.10,-4.94,villaPoint.z))
          *(1.-smoothstep(2.50,2.68,villaPoint.y));
        float windowLight=exp(-max(0.,villaPoint.z+9.65)*.85);
        float floorFacing=max(0.,inverseTransformDirection(normal,viewMatrix).y);
        float rearGain=mix(.30,.48,windowLight)+.19*windowLight*floorFacing;
        float service=smoothstep(-3.40,-3.18,villaPoint.x)*(1.-smoothstep(-1.27,-1.10,villaPoint.x))
          *smoothstep(-9.80,-9.52,villaPoint.z)*(1.-smoothstep(-6.38,-6.20,villaPoint.z))
          *(1.-smoothstep(2.50,2.68,villaPoint.y));
        outgoingLight*=mix(1.,mix(1.,rearGain,rear)*(1.-.16*service),dayAmount);
        outgoingLight*=mix(vec3(.018,.032,.068),vec3(1.),dayAmount);
        vec2 texel=vec2(2./80.,2./64.);
        float gx=texture2D(villaLight,st+vec2(texel.x,0.)).g-texture2D(villaLight,st-vec2(texel.x,0.)).g;
        float gz=texture2D(villaLight,st+vec2(0.,texel.y)).g-texture2D(villaLight,st-vec2(0.,texel.y)).g;
        float gy=mix((flux.g-flux.r)/1.15,(flux.b-flux.g)/1.28,smoothstep(.75,1.8,villaPoint.y));
        gy=mix(gy,(flux.a-flux.b)/max(.3,roofHeight-2.53),smoothstep(2.53,roofHeight,villaPoint.y));
        vec3 worldNormal=normalize(inverseTransformDirection(normal,viewMatrix));
        float facing=.58+.30*clamp(2.*dot(worldNormal,vec3(gx,gy,gz)),-.7,1.);
        outgoingLight+=diffuseColor.rgb*warm*level*facing*(1.30-.45*dayAmount);
        #include <opaque_fragment>`);
    };
  });
  for(const mesh of [sky,lagoon]){
    const m=mesh.material;
    m.uniforms.dayAmount=exposure;
    m.fragmentShader='uniform float dayAmount;\n'+m.fragmentShader.replace('gl_FragColor=vec4(col,1.);',`
      col*=mix(vec3(.009,.022,.065),vec3(1.),dayAmount);
      col+=vec3(.45,.105,.022)*dayAmount*(1.-dayAmount)*3.;
      gl_FragColor=vec4(col,1.);`);
  }
  const menu=$('light-menu'),btn=$('lights'),status=$('light-status');
  let timer;
  function show(visible){
    if(visible)closeOverlays();
    menu.hidden=!visible;btn.setAttribute('aria-expanded',visible);
  }
  function toggle(group){
    group.on=!group.on;update();
    status.textContent=group.name+' · '+(group.on?'On':'Off');
    status.hidden=false;clearTimeout(timer);timer=setTimeout(()=>status.hidden=true,1400);
  }
  for(const group of circuits.values()){
    const b=document.createElement('button');b.textContent=group.name;
    b.onclick=()=>toggle(group);group.button=b;$('circuits').append(b);
  }
  function mode(value){
    exposure.value=value;
    scene.fog.color.set(value===1?0xa5cee1:value===0?0x101c35:0x925f55);
    for(const b of menu.querySelectorAll('[data-day]'))b.setAttribute('aria-pressed',+b.dataset.day===value);
    for(const g of circuits.values())g.on=value!==1;
    update();
    if(typeof reflection!=='undefined'){
      renderer.setRenderTarget(refTarget);renderer.render(scene,reflection);renderer.setRenderTarget(null);
    }
  }
  for(const b of menu.querySelectorAll('[data-day]'))b.onclick=()=>mode(+b.dataset.day);
  for(const b of menu.querySelectorAll('[data-all]'))b.onclick=()=>{
    for(const g of circuits.values())g.on=b.dataset.all==='on';
    update();
  };
  btn.onclick=()=>show(menu.hidden);
  window.addEventListener('pointerdown',e=>{if(!e.target.closest('#lights,#light-menu'))show(false)});
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'||e.key.toLowerCase()==='h')show(false);
    if(e.key.toLowerCase()==='l'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey)show(menu.hidden);
  });
  let tap;
  canvas.addEventListener('pointerdown',e=>{tap=[e.pointerId,e.clientX,e.clientY]});
  canvas.addEventListener('pointermove',e=>{
    if(tap&&tap[0]===e.pointerId&&hypot(e.clientX-tap[1],e.clientY-tap[2])>7)tap=null;
  });
  canvas.addEventListener('pointerup',e=>{
    if(!tap||tap[0]!==e.pointerId)return;
    tap=null;
    const eye=camera.position;
    let winner,best=Infinity;
    for(const {p,n,group} of targets){
      const dir=eye.clone().sub(p);
      if(dir.length()>3.6||dir.dot(n)<=0)continue;
      const q=p.clone().project(camera);
      if(q.z>1||q.z<0)continue;
      const d=hypot((q.x+1)*innerWidth/2-e.clientX,(1-q.y)*innerHeight/2-e.clientY);
      if(d<best&&d<max(21,innerHeight*.05/(dir.length()*Math.tan(camera.fov*PI/360)))&&!occluded(eye.x,eye.z,p.x,p.z)){
        best=d;winner=group;
      }
    }
    if(winner)toggle(winner);
  });
  update();
  return {targets,circuits,sources,mode,field};
}
