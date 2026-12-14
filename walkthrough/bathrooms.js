'use strict';
// All dimensions in metres. Each fixture is built facing local +Z with its
// origin on the finished wall at floor height. No external texture files.
const bathrooms=(()=>{
  const peach=0xdeaa8b, mango=0xf8d590, sky=0xa7c4d4;
  const rooms=[];
  const up=V(0,1,0), east=PI/2, west=-PI/2;
  const floor=.1;
  let room, origin, angle, group;
  const point=(x,y,z)=>V(x,y,z).applyAxisAngle(up,angle).add(origin);
  function anchor(x,z,rotation=0){
    angle=rotation;
    origin=V(x,floor,z);
  }
  function footprint(x,z,w,d){
    const p=point(x,0,z),side=abs(sin(angle))>.5;
    obstacle(p.x,p.z,side?d:w,side?w:d);
  }

  // Procedural texture used by the sanitary fixture materials.
  const clouds=texture(512,512,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h);
    for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
      let q=128;
      for(let f=4;f<=256;f*=2)q+=32*(noise(i*f/w,j*f/h,f)-.5);
      img.data[k]=img.data[k+1]=img.data[k+2]=q;img.data[k+3]=255;
    }
    ctx.putImageData(img,0,0);
  });
  clouds.colorSpace=T.NoColorSpace;
  const vertexShader=`
    varying vec3 p,n;
    varying vec2 st;
    varying vec3 tint;
    void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;
      n=mat3(modelMatrix)*normal;
      tint=color;st=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`;
  const common=`
    varying vec3 p,n,tint;
    varying vec2 st;
    uniform vec4 bounds;
    uniform vec3 windowPos,finish;
    uniform sampler2D clouds;
    float sq(float v){return v*v;}
    float daylight(){
      vec3 d=p-windowPos;
      return 1./(1.+dot(d,d)*1.8);
    }
    float corners(vec3 N){
      vec2 e=min(p.xz-bounds.xy,bounds.zw-p.xz);
      float side=mix(e.x,e.y,abs(N.x));
      return (1.-.28*exp(-9.*side))*(1.-.38*exp(-9.*(p.y-.1))-.23*exp(-10.*(2.54-p.y)));
    }

  `;
  const shader=(body,opts={})=>new T.ShaderMaterial({
    vertexColors:true,vertexShader,uniforms:room.uniforms,side:T.DoubleSide,
    fragmentShader:common+`
      void main(){
        vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
        vec3 view=normalize(cameraPosition-p);
        vec3 R=reflect(-view,N);
        float fresnel=pow(1.-clamp(dot(view,N),0.,1.),4.);
        float alpha=1.;
        vec3 col=tint;
        ${body}
        gl_FragColor=vec4(col,alpha);
        #include <colorspace_fragment>
      }`,...opts
  });
  function materials(){
    room.ceramic=shader(`
      vec3 L=normalize(windowPos-p);
      float lum=.46+.32*N.y+.18*dot(N,L)-.11*N.x+.06*daylight();
      vec3 bounce=mix(finish,vec3(.88,.92,1.),.58);
      col*=mix(bounce*.35,vec3(1.,.995,.98),clamp(lum,0.,1.1));
      col+=.22*pow(max(0.,dot(R,L)),24.)+.08*pow(max(0.,R.y),18.)+.08*fresnel;`);
    // Analytic reflection bands for polished metal, with the brightest
    // reflection pointing at this room's actual louvred window.
    room.chrome=shader(`
      vec3 L=normalize(windowPos-p);
      float t=R.y+.16*R.x-.1*R.z;
      float lum=.09+.53*smoothstep(.0,.4,t)+.32*smoothstep(.19,.6,-t);
      lum+=.63*exp(-sq((t-.12)*9.))+.28*exp(-sq((t+.25)*14.));
      lum*=.32+.68*smoothstep(.08,.28,abs(R.x+.46*R.z));
      lum+=1.7*pow(max(0.,dot(R,L)),12.)+.32*fresnel;
      col*=vec3(.97,1.,1.03)*lum+.045*finish;`);
    room.clear=shader(`
      float gleam=pow(max(0.,dot(R,normalize(windowPos-p))),14.);
      col=vec3(.59,.84,.88)+gleam*.45;
      alpha=.065+.42*fresnel+.14*gleam;`,{transparent:true,depthWrite:false});
  }
  function begin(left,right,back,front,finish,windowPos,wet){
    room={left,right,back,front,parts:new Map(),uniforms:{
      bounds:{value:new T.Vector4(left,back,right,front)},windowPos:{value:windowPos},
      finish:{value:C(finish||0xffffff)},clouds:{value:clouds}
    }};
    group=new T.Group();scene.add(group);
    rooms.push(room);
    materials();
  }

  // Merge the fixed parts by material inside each room. Preserve the smooth
  // normals on moulded surfaces and the sharp seams between separate parts.
  function part(g,mat,col=0xffffff){
    g.rotateY(angle).translate(origin.x,origin.y,origin.z);
    if(!room.parts.has(mat))room.parts.set(mat,{position:[],normal:[],color:[],uv:[],index:[]});
    const out=room.parts.get(mat),base=out.position.length/3,c=C(col);
    const a=g.attributes;
    for(let k=0;k<a.position.count;k++){
      out.position.push(a.position.getX(k),a.position.getY(k),a.position.getZ(k));
      out.normal.push(a.normal.getX(k),a.normal.getY(k),a.normal.getZ(k));
      out.uv.push(a.uv?.getX(k)||0,a.uv?.getY(k)||0);
      const shade=a.color?.getX(k)??1;
      out.color.push(c.r*shade,c.g*shade,c.b*shade);
    }
    for(let k=0;k<(g.index?.count||a.position.count);k++)out.index.push(base+(g.index?.getX(k)??k));
    g.dispose();
  }
  function end(){
    for(const [mat,attrs] of room.parts){
      const geo=new T.BufferGeometry();
      for(const key of ['position','normal','color','uv'])
        geo.setAttribute(key,new T.Float32BufferAttribute(attrs[key],key==='uv'?2:3));
      geo.setIndex(attrs.index);
      group.add(new T.Mesh(geo,mat));
    }
    room.parts.clear();
  }
  // Round the edges using a short circular fillet. Keep the centre of each
  // face flat, even on very thin drawer fronts and mixer levers.
  function block(x,y,z,w,h,d,r,mat,col){
    r=min(r,w*.49,h*.49,d*.49);
    const steps=r?5:1,g=new T.BoxGeometry(w,h,d,steps,steps,steps);
    const {position:p,normal:n,uv}=g.attributes;
    const v=V(),q=V(),size=V(w/2,h/2,d/2);
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);
      if(r){
        for(const axis of ['x','y','z']){
          const s=size[axis],sign=Math.sign(v[axis]);
          q[axis]=(s-r)*sign;
          v[axis]=sign*mix(s-r,s,(abs(v[axis])/s-.2)/.8);
        }
        v.sub(q).normalize();n.setXYZ(i,v.x,v.y,v.z);
        v.multiplyScalar(r).add(q);
        p.setXYZ(i,v.x,v.y,v.z);
      }
      uv.setXY(i,(abs(n.getX(i))>.5?v.z+z:v.x+x),v.y+y);
    }
    part(g.translate(x,y,z),mat,col);
  }
  function pin(a,b,r,mat=room.chrome,col=0xffffff,rTop=r,steps=24){
    const u=V(...a),v=V(...b),mid=u.clone().lerp(v,.5);
    const g=new T.CylinderGeometry(rTop,r,u.distanceTo(v),steps);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.sub(u).normalize()));
    part(g.translate(mid.x,mid.y,mid.z),mat,col);
  }
  function tube(coords,r,mat=room.chrome,col=0xffffff){
    const path=new T.CatmullRomCurve3(coords.map(v=>V(...v)));
    part(new T.TubeGeometry(path,coords.length*6,r,12,false),mat,col);
  }
  // Lofts are ordered from the underside over the lip and down to the
  // waste. Each ring gives y, width, depth, corner radius, centre Z,
  // occlusion, optional centre X and optional larger front corner radius.
  function loft(rows,mat=room.ceramic,col=0xffffff){
    const pos=[],idx=[],shades=[],steps=10,count=4*(steps+1);
    for(const [y,w,d,r,z,shade=1,x=0,front=r] of rows){
      for(let j=0;j<4;j++){
        const rad=min(j<2?front:r,w*.4999,d*.4999);
        for(let k=0;k<=steps;k++){
          const t=(j+k/steps)*PI/2;
          pos.push(x+(j===0||j===3?1:-1)*(w/2-rad)+cos(t)*rad,
            y,z+(j<2?1:-1)*(d/2-rad)+sin(t)*rad);
          shades.push(shade,shade,shade);
        }
      }
    }
    for(let j=0;j<rows.length-1;j++)for(let k=0;k<count;k++){
      const a=j*count+k,b=j*count+(k+1)%count;
      idx.push(a,a+count,b,b,a+count,b+count);
    }
    const g=new T.BufferGeometry();
    // Close the centre of the lid, bowl or well.
    const last=pos.length/3-count;
    for(let k=1;k<count-1;k++)idx.push(last,last+k+1,last+k);
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(shades,3));
    g.setIndex(idx);g.computeVertexNormals();
    part(g,mat,col);
  }

  // Soft contact shadows on the mounting surface and the existing floor.
  const shadow=new T.ShaderMaterial({
    vertexColors:true,transparent:true,depthWrite:false,
    vertexShader,fragmentShader:`
      varying vec2 st;
      varying vec3 tint;
      void main(){
        float d=length(max(abs(st)-tint.xy,vec2(0.)));
        gl_FragColor=vec4(.09,.055,.03,tint.z*exp(-4.*d*d));
      }`
  });
  function shade(x,y,z,w,h,blur,opacity,flat=false){
    const g=new T.PlaneGeometry(w+2*blur,h+2*blur);
    const {position:p,uv}=g.attributes;
    for(let i=0;i<4;i++)uv.setXY(i,p.getX(i)/blur,p.getY(i)/blur);
    if(flat){
      g.rotateX(-PI/2);
      // Trim contact shadows to the wet room, even beside a thin partition.
      for(let i=0;i<4;i++){
        const a=point(p.getX(i)+x,y,p.getZ(i)+z);
        a.x=clamp(a.x,room.left,room.right);
        a.z=clamp(a.z,room.back,room.front);
        a.sub(origin).applyAxisAngle(up,-angle);
        p.setXYZ(i,a.x-x,0,a.z-z);
        uv.setXY(i,(a.x-x)/blur,(a.z-z)/blur);
      }
    }
    part(g.translate(x,y,z),shadow,new T.Color(w/(2*blur),h/(2*blur),opacity));
  }

  const nearby=(r,x,z,pad)=>x>r.left-pad&&x<r.right+pad&&z>r.back-pad&&z<r.front+pad;
  function waste(x,y,z,r=.0225){
    pin([x,y-.004,z],[x,y+.001,z],r+.003,room.chrome,0x46464a);
    pin([x,y+.001,z],[x,y+.003,z],r,room.chrome,0xffffff,r*.93);
    pin([x,y+.003,z],[x,y+.004,z],r*.82,room.chrome,0xcdd3d7);
  }
  function toilet(width,offset=0,finish=shader(`col=vec3(.59,.58,.56)*corners(N)+.16*N.y+.06*daylight();`)){
    // October entry WC: boxed cistern with a shallow ledge. Estimated dimensions.
    const depth=.18,height=1.17;
    block(offset,height/2,depth/2,width,height,depth,.003,finish);
    footprint(offset,depth/2,width,depth);
    origin=point(0,0,depth);
    footprint(0,.265,.36,.53);
    shade(0,.003,.215,.20,.29,.21,.56,true);
    shade(0,.27,.002,.29,.29,.11,.47);
    // Lyra Plus, 530 x 360. Rear ceramic trap, rounded pan, seat and lid.
    loft([
      [.085,.164,.224,.013,.113,.53,0,.075],
      [.091,.183,.241,.014,.122,.64,0,.083],
      [.17,.209,.26,.018,.131,.77,0,.082],
      [.31,.314,.34,.02,.171,.87,0,.11],
      [.382,.339,.37,.02,.186,.94,0,.12]
    ]);
    loft([
      [.15,.016,.06,.008,.247,.52],
      [.158,.16,.225,.063,.26,.69,0,.08],
      [.18,.235,.37,.065,.258,.83,0,.117],
      [.213,.295,.451,.046,.248,.92,0,.147],
      [.266,.344,.502,.03,.252,.97,0,.169],
      [.329,.36,.529,.022,.265,1,0,.177],
      [.386,.36,.529,.022,.265,1,0,.177],
      [.397,.354,.523,.02,.264,1,0,.175],
      [.4,.342,.51,.022,.264,.94,0,.17],
      [.4,.265,.368,.10,.309,.81,0,.132],
      [.383,.258,.356,.10,.309,.65,0,.129],
      [.27,.163,.194,.08,.29,.52]
    ]);
    for(const x of [-.108,.108])pin([x,.397,.065],[x,.426,.065],.018);
    loft([
      [.401,.328,.454,.028,.29,.45,0,.163],
      [.408,.341,.464,.029,.29,.74,0,.17],
      [.418,.345,.465,.03,.29,.9,0,.171],
      [.42,.34,.46,.03,.29,.57,0,.169],
      [.424,.348,.469,.031,.29,.85,0,.173],
      [.433,.35,.47,.032,.29,1,0,.174],
      [.441,.344,.464,.032,.29,1,0,.17],
      [.445,.323,.444,.034,.29,1,0,.16],
      [.448,.01,.01,.004,.29]
    ]);
    shade(0,.99,.002,.21,.138,.042,.42);
    block(0,1,.009,.225,.157,.015,.006,room.chrome);
    pin([0,1,.016],[0,1,.02],.055,room.chrome,0x434447);
    pin([0,1,.02],[0,1,.024],.052,room.chrome,0xf1f4f6,.051);
    tube([[-.05,1.008,.024],[-.028,.987,.024],[0,.981,.024],[.028,.987,.024],[.05,1.008,.024]],.0015,room.chrome,0x4d4846);
  }
  function mixer(y){
    for(const x of [-.075,.075]){
      pin([x,y,0],[x,y,.016],.033,room.chrome,0xffffff,.029);
      pin([x,y,.016],[x,y,.084],.014);
      pin([x,y,.022],[x,y,.05],.018,room.chrome,0xffffff,.018,6);
    }
    pin([-.102,y,.084],[.102,y,.084],.024);
    pin([0,y-.026,.084],[0,y+.055,.084],.026);
    pin([0,y+.055,.084],[0,y+.06,.084],.021,room.chrome,0x49484a);
    pin([0,y+.06,.084],[0,y+.084,.084],.025);
    block(0,y+.084,.125,.037,.009,.112,.004,room.chrome);
  }
  function shower(){
    const y=1.04;
    mixer(y);
    pin([-.101,y,.084],[-.134,y,.084],.026);
    pin([.099,y,.084],[.128,y,.084],.025);
    pin([0,y-.025,.084],[0,y-.058,.084],.012);
    pin([0,1.93,0],[0,1.93,.022],.03);
    pin([0,1.93,.02],[0,1.93,.081],.011);
    pin([0,1.13,.079],[0,2.047,.079],.012);
    pin([0,1.91,.079],[0,1.955,.079],.016);
    tube([[0,2.045,.079],[0,2.126,.079],[0,2.171,.095],[0,2.195,.139],
      [0,2.195,.26],[0,2.195,.406],[0,2.183,.439],[0,2.146,.447]],.011);
    pin([0,2.151,.447],[0,2.125,.447],.018,room.chrome,0xffffff,.029);
    pin([0,2.125,.447],[0,2.116,.447],.043,room.chrome,0xffffff,.128,56);
    pin([0,2.116,.447],[0,2.106,.447],.128,room.chrome,0xffffff,.126,56);
    pin([0,2.106,.447],[0,2.104,.447],.118,room.chrome,0x9ea3a5,.118,56);
    for(let ring=1;ring<=5;ring++){
      for(let j=0;j<ring*6;j++){
        const a=TAU*j/(ring*6),x=.021*ring*cos(a),z=.447+.021*ring*sin(a);
        pin([x,2.104,z],[x,2.10,z],.0026,room.ceramic,0x484746,.002,6);
      }
    }
    // Adjustable cradle, tilted hand spray and a flexible hanging hose.
    pin([-.01,1.48,.078],[.164,1.48,.078],.014);
    pin([0,1.452,.079],[0,1.51,.079],.022);
    pin([.163,1.455,.079],[.163,1.505,.079],.023);
    pin([.163,1.407,.065],[.163,1.63,.113],.014,room.chrome,0xffffff,.019);
    pin([.163,1.655,.108],[.163,1.641,.133],.047,room.chrome,0xffffff,.058,40);
    pin([.163,1.641,.133],[.163,1.638,.138],.052,room.chrome,0x84898a);
    for(let j=0;j<16;j++){
      const a=TAU*j/16,y=1.638+.031*sin(a),x=.163+.036*cos(a),z=.138+.0174*sin(a);
      pin([x,y,z],[x,y-.002,z+.003],.0025,room.ceramic,0x555558,.002,6);
    }
    tube([[0,.99,.084],[.018,.798,.133],[.092,.67,.161],[.184,.679,.138],
      [.227,.794,.094],[.211,1.06,.061],[.167,1.327,.052],[.163,1.413,.068]],.007);
    shade(0,1.56,.002,.02,.99,.082,.24);
    shade(0,1.024,.003,.198,.054,.086,.38);
  }
  function screen(w){
    footprint(0,0,w,.012);
    block(0,1.025,0,w,2.04,.01,0,room.clear);
    const edge=0x82a49e;
    block(0,2.046,0,w,.004,.011,0,room.ceramic,edge);
    block(w/2,1.025,0,.004,2.04,.011,0,room.ceramic,edge);
    block(-w/2,1.024,0,.018,2.048,.023,.003,room.chrome);
    block(0,.006,0,w,.012,.015,.002,room.chrome);
    for(let y of [.22,1.82])block(-w/2+.016,y,0,.048,.048,.027,.004,room.chrome);
  }
  function drain(){
    block(0,.002,0,.1,.004,.1,.001,room.chrome);
    block(0,.004,0,.09,.001,.09,0,room.chrome,0x3a3732);
    block(0,.005,0,.084,.001,.084,0,room.chrome);
    for(let k=-3;k<=3;k++)block(0,.006,.01*k,.069,.001,.004,0,room.ceramic,0x3e4042);
  }
  function bath(width){
    const h=.56,z=.385;
    footprint(0,.38,width,.76);
    shade(0,.002,.733,width,.04,.15,.52,true);
    // The white apron and the two end infills support the lip, leaving the
    // entire well open. Easy 1700 x 750 x 420, waste at the steep end.
    block(0,(h-.035)/2,.743,width,h-.035,.026,0,paint);
    for(const side of [-1,1]){
      const w=(width-1.696)/2;
      block(side*(.848+w/2),(h-.035)/2,.378,w,h-.035,.756,.001,paint);
    }
    loft([
      [h-.038,1.68,.73,.019,z,.73],
      [h-.034,1.698,.748,.018,z,.96],
      [h-.009,1.7,.75,.018,z],
      [h-.003,1.696,.746,.018,z],
      [h,1.682,.732,.02,z],
      [h,1.52,.622,.056,z],
      [h-.003,1.501,.61,.06,z,.98],
      [h-.015,1.48,.588,.065,z,.94],
      [h-.05,1.435,.563,.071,z,.9,-.008],
      [h-.18,1.318,.511,.074,z,.83,-.046],
      [h-.32,1.185,.46,.084,z,.75,-.083],
      [h-.374,1.11,.422,.091,z,.72,-.101],
      [h-.402,1.024,.353,.098,z,.72,-.107],
      [h-.414,.947,.286,.111,z,.8,-.114],
      [h-.419,.35,.10,.045,z,.83,-.367],
      [h-.42,.01,.01,.004,z,.7,-.512]
    ]);
    waste(-.512,h-.419,z,.031);
    pin([-.742,h-.091,z],[-.702,h-.091,z],.037,room.chrome,0xffffff,.031);
    const p=origin;
    origin=point(-.54,0,0);
    mixer(.745);
    block(0,.74,.145,.052,.032,.145,.011,room.chrome);
    pin([0,.708,.193],[0,.731,.193],.016);
    pin([0,.75,.183],[0,.789,.183],.006);
    pin([0,.786,.183],[0,.793,.183],.012);
    shade(0,.736,.003,.21,.065,.083,.42);
    origin=p;
  }

  // Fixed sanitary fixtures.
  begin(-8.22,-4.63,-9.57,-7.9125,peach,V(-6.36,1.89,-9.54),[-8.22,-6.87,-9.57,-7.9125]);
  anchor(-7.52,-9.563);shower();
  anchor(-7.97,-9.32);drain();
  anchor(-6.87,-9.108,west);screen(.91);
  end();

  begin(6.1825,8.22,-8.07,-5.0725,mango,V(8.2,1.89,-6.98),[6.1825,8.22,-5.8355,-5.0725]);
  anchor(7.20125,-5.0795,PI);bath(2.0235);
  end();

  begin(-1.1275,.7375,-9.57,-6.2925,sky,V(.3,1.89,-9.54),[-1.1275,.7375,-7.411,-6.2925]);
  anchor(-1.1205,-7.917,east);toilet(.68);
  anchor(-1.1205,-6.753,east);shower();
  anchor(-.848,-6.58);drain();
  anchor(-.62,-7.411);screen(1.00);
  end();

  begin(-8.22,-6.6425,-7.8075,-6.8125,null,V(-8.2,1.89,-7.31));
  anchor(-8.22,-7.31,east);toilet(.995);
  end();

  begin(4.13,5.0075,-8.07,-5.5325,null,V(4.57,1.89,-8.05));
  anchor(4.57,-8.07);toilet(.8775,-.00125);
  end();

  begin(-3.0475,-1.2325,-9.57,-8.3425,null,V(-1.69,1.89,-9.55));
  anchor(-1.2325,-8.902,west);toilet(1.2275,-.05425);
  end();
  return {near:(x,z)=>rooms.some(r=>nearby(r,x,z,.46))};
})();
