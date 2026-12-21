'use strict';
/* Walkthrough renderer contract: invalidate(reason) after any scene change;
 * render(moving) returns whether a frame was rendered. Radiance slots retain
 * their wrapper identities. Optional window.WalkthroughCompositor.afterResolve
 * receives the visible canvas and frame timings after the WebGL resolve.
 * window.WalkthroughDebug exposes the state and camera for alignment checks.
 */
window.WalkthroughEngine=class WalkthroughEngine {
  constructor(renderer,scene,camera,options={}){
    this.renderer=renderer;this.scene=scene;this.camera=camera;this.samples=0;this.software=!!options.software;this.maxSamples=this.software?4:8;
    this.width=1;this.height=1;this.invalid=true;this.pending=0;
    this.lastWaterResolve=-Infinity;this.waterQuery=null;this.waterVisibility='unknown';this.waterFrustum=new T.Frustum();this.waterMatrix=new T.Matrix4();this.waterBounds=new T.Box3();
    this.frames=0;this.reason='startup';this.reflectionPasses=0;this.contextLost=false;
    const gl=renderer.getContext();this.gl=gl;this.type=gl.getExtension('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
    const target=(w,h,depth=true)=>new T.WebGLRenderTarget(w,h,{type:this.type,depthBuffer:depth,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
    this.target=target;this.sample=target(1,1);this.history=[target(1,1,false),target(1,1,false)];
    this.slots=[['floor',new T.Plane(new T.Vector3(0,1,0),-.1)],['glass',new T.Plane(new T.Vector3(0,0,-1),0)]];
    this.planars=this.slots.map(()=>target(1,1));
    // The rough floor shader samples GPU-generated mip levels.
    for(const planar of this.planars.slice(0,1)){
      planar.texture.generateMipmaps=true;
      planar.texture.minFilter=T.LinearMipmapLinearFilter;
    }
    this.mirror=new T.PerspectiveCamera();
    this.quadScene=new T.Scene();this.quadCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
    this.material=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{current:{value:null},previous:{value:null},weight:{value:1},outputPass:{value:0},edgeAA:{value:0},texel:{value:new T.Vector2(1,1)},waterTime:{value:0},waterEnabled:{value:0},waterDay:{value:1},waterY:{value:0},eye:{value:new T.Vector3()},worldFromClip:{value:new T.Matrix4()}},vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
      varying vec2 vUv; uniform sampler2D current; uniform sampler2D previous; uniform float weight; uniform float outputPass; uniform float edgeAA; uniform vec2 texel;
      uniform float waterTime; uniform float waterEnabled; uniform float waterDay; uniform float waterY; uniform vec3 eye; uniform mat4 worldFromClip;
      // Edge decisions use perceptual brightness; sampled colors stay linear.
      float luma(vec3 c){
        float y=max(dot(c,vec3(.299,.587,.114)),0.);
        return y<=.0031308?12.92*y:1.055*pow(y,1./2.4)-.055;
      }
      float edgeThreshold(float hi){return max(.0312,hi*.125);}
      float waterHash(vec2 p){
        p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);
      }
      float waterNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(waterHash(i),waterHash(i+vec2(1.,0.)),f.x),
                   mix(waterHash(i+vec2(0.,1.)),waterHash(i+vec2(1.,1.)),f.x),f.y);
      }
      vec4 resolveEdge(){
        vec4 center=texture2D(current,vUv);
        vec3 nw=texture2D(current,vUv+texel*vec2(-1.,-1.)).rgb;
        vec3 ne=texture2D(current,vUv+texel*vec2(1.,-1.)).rgb;
        vec3 sw=texture2D(current,vUv+texel*vec2(-1.,1.)).rgb;
        vec3 se=texture2D(current,vUv+texel*vec2(1.,1.)).rgb;
        float m=luma(center.rgb), a=luma(nw), b=luma(ne), c=luma(sw), d=luma(se);
        float lo=min(m,min(min(a,b),min(c,d))), hi=max(m,max(max(a,b),max(c,d)));
        if(hi-lo<edgeThreshold(hi))return center;
        vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d));
        float reduce=max((a+b+c+d)*(.25*.125),1./128.);
        dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+reduce),vec2(-8.),vec2(8.))*texel;
        vec3 inner=.5*(texture2D(current,vUv+dir*(1./3.-.5)).rgb+texture2D(current,vUv+dir*(2./3.-.5)).rgb);
        vec3 outer=inner*.5+.25*(texture2D(current,vUv+dir*-.5).rgb+texture2D(current,vUv+dir*.5).rgb);
        float l=luma(outer);
        return vec4((l<lo||l>hi)?inner:outer,center.a);
      }
      void main(){
        if(outputPass<0.5){gl_FragColor=weight>=1.0?texture2D(current,vUv):mix(texture2D(previous,vUv),texture2D(current,vUv),weight);return;}
        gl_FragColor=edgeAA>0.5?resolveEdge():texture2D(current,vUv);
        // Reconstruct at every output fragment before any nonuniform branch:
        // derivatives of a value computed inside a water-only branch are undefined.
        vec4 farPoint=worldFromClip*vec4(vUv*2.-1.,1.,1.);
        vec3 ray=farPoint.xyz/farPoint.w-eye;
        float safeY=(ray.y<0.?-1.:1.)*max(abs(ray.y),.001);
        vec2 world=eye.xz+ray.xz*((waterY-eye.y)/safeY);
        vec2 dx=dFdx(world),dy=dFdy(world);
        float footprint=max(length(dx),length(dy));
        float water=(1.-gl_FragColor.a)*waterEnabled;
        if(water>.001 && ray.y<-.00001){
          // Filter each scale from world-space pixel gradients calculated above.
          // A slowly varying wind field bends and modulates irregular ripples;
          // independent advected noise avoids periodic crossing wave trains.
          float windFilter=1.-smoothstep(.3,1.2,footprint*.023);
          vec2 windUV=world*.023+vec2(.018,-.012)*waterTime;
          float wind=waterNoise(windUV),gust=waterNoise(windUV+vec2(19.7,43.1));
          vec2 warped=world+(vec2(wind,gust)-.5)*(18.*windFilter);
          float filterA=1.-smoothstep(.3,1.15,footprint*.075*1.6);
          float filterB=1.-smoothstep(.3,1.15,footprint*.105*1.6);
          float a=waterNoise(warped*vec2(.075,.045)+vec2(.18,.05)*waterTime);
          float b=waterNoise(warped*vec2(.045,.105)+vec2(.12,.10)*waterTime+vec2(8.4,27.1));
          a=mix(.5,a,filterA);b=mix(.5,b,filterB);
          float chop=(a-.5)*(.7+.6*gust*windFilter)+(b-.5)*.55;
          float flecks=smoothstep(.55,.76,a*.62+b*.38)*(0.55+.45*wind);
          float light=mix(.07,1.,clamp(waterDay,0.,1.));
          gl_FragColor.rgb=max(vec3(0.),gl_FragColor.rgb+water*light*(vec3(.012,.022,.025)*chop+vec3(.050,.052,.043)*flecks));
        }
        gl_FragColor.a=1.;
        if(outputPass>0.5){ #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }
      }`.replace('{ #include','{\n #include')});
    this.quadScene.add(new T.Mesh(new T.PlaneGeometry(2,2),this.material));
    // Query the actual composited water coverage once per settled view. The
    // query draws no color or depth and never reads pixels back to the CPU.
    this.queryMaterial=new T.ShaderMaterial({depthTest:false,depthWrite:false,colorWrite:false,
      uniforms:{image:{value:null}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'varying vec2 vUv; uniform sampler2D image; void main(){if(texture2D(image,vUv).a>=.995)discard;gl_FragColor=vec4(1.);}'});
    this.queryScene=new T.Scene();this.queryScene.add(new T.Mesh(new T.PlaneGeometry(2,2),this.queryMaterial));
    this.bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
    window.WalkthroughDebug={engine:this,camera,scene,renderer,project:(x,y,z)=>new T.Vector3(x,y,z).project(camera).toArray()};
  }
  invalidate(reason='scene'){
    this.cancelWaterQuery();this.waterVisibility='unknown';
    this.samples=0;this.invalid=true;this.pending=0;this.reason=reason;
    const slots=window.Radiance&&window.Radiance.reflections;
    if(slots)for(const slot of Object.values(slots))slot.enabled.value=0;
  }
  suspendForContextLoss(){
    this.contextLost=true;this.invalidate('context lost');
    const slots=window.Radiance&&window.Radiance.reflections;
    if(slots)for(const slot of Object.values(slots))slot.texture.value=null;
    this.material.uniforms.current.value=null;this.material.uniforms.previous.value=null;
  }
  restoreContext(){
    this.contextLost=false;this.invalidate('context restored');
    if(this.renderer.shadowMap)this.renderer.shadowMap.needsUpdate=true;
    this.scene.traverse(object=>{if(object.isLight&&object.castShadow&&object.shadow)object.shadow.needsUpdate=true});
  }
  resize(w,h){
    this.width=Math.max(1,Math.round(w));this.height=Math.max(1,Math.round(h));
    this.material.uniforms.texel.value.set(1/this.width,1/this.height);
    for(const t of [this.sample,...this.history])t.setSize(this.width,this.height);
    const scale=Math.min(.35,512/Math.max(this.width,this.height));
    for(const t of this.planars)t.setSize(Math.max(1,Math.round(this.width*scale)),Math.max(1,Math.round(this.height*scale)));
    this.invalidate('resize');
  }
  reflection(index){
    if(this.contextLost||(typeof this.gl.isContextLost==='function'&&this.gl.isContextLost()))return;
    const radiance=window.Radiance;if(!radiance||!radiance.reflections)return;
    const [name,base]=this.slots[index],slot=radiance.reflections[name];if(!slot)return;
    const plane=base.clone(),eye=this.camera.position;
    if(plane.distanceToPoint(eye)<0)plane.negate();
    if(plane.distanceToPoint(eye)<.02){slot.enabled.value=0;return;}
    const mirror=this.mirror,normal=plane.normal, reflected=p=>p.clone().addScaledVector(normal,-2*plane.distanceToPoint(p));
    this.camera.updateMatrixWorld();mirror.position.copy(reflected(eye));
    const forward=this.camera.getWorldDirection(new T.Vector3());
    const target=reflected(eye.clone().add(forward));
    const up=this.camera.up.clone().applyQuaternion(this.camera.quaternion).reflect(normal);
    mirror.up.copy(up);mirror.lookAt(target);mirror.near=this.camera.near;mirror.far=this.camera.far;
    mirror.projectionMatrix.copy(this.camera.projectionMatrix);mirror.updateMatrixWorld();
    // Keep the mirror itself on the original plane. Move only the clip plane
    // 1 mm toward the viewer so double-sided receiver faces cannot self-occlude.
    const clip=plane.clone();clip.constant-=.001;
    clip.applyMatrix4(mirror.matrixWorldInverse);
    const c=new T.Vector4(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant),p=mirror.projectionMatrix.elements;
    const q=new T.Vector4((Math.sign(c.x)+p[8])/p[0],(Math.sign(c.y)+p[9])/p[5],-1,(1+p[10])/p[14]);
    const denom=c.dot(q);if(Math.abs(denom)<1e-6){slot.enabled.value=0;return;}
    c.multiplyScalar(2/denom);p[2]=c.x;p[6]=c.y;p[10]=c.z+1;p[14]=c.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    const values=Object.values(radiance.reflections).map(s=>[s,s.enabled.value,s.texture.value]);
    for(const [s] of values){s.enabled.value=0;s.texture.value=null;}
    const oldTarget=this.renderer.getRenderTarget(),oldTone=this.renderer.toneMapping;
    const capture=radiance.linearCapture,oldCapture=capture&&capture.value;
    // Bay panes are offset on either side of their nominal plane, including
    // bedroom bays. Hide only their shader meshes for the glass pass.
    const hidden=[];
    if(name==='glass')this.scene.traverse(object=>{
      if(!object.isMesh||!object.visible)return;
      const materials=Array.isArray(object.material)?object.material:[object.material];
      if(materials.some(material=>material&&material.isShaderMaterial&&material.fragmentShader.includes('uniform sampler2D bay;'))){
        hidden.push(object);object.visible=false;
      }
    });
    try {
      if(capture)capture.value=1;
      this.renderer.toneMapping=T.NoToneMapping;
      this.renderer.setRenderTarget(this.planars[index]);this.renderer.render(this.scene,mirror);
      slot.texture.value=this.planars[index].texture;
      slot.matrix.value.copy(this.bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
      this.reflectionPasses++;
    } finally {if(capture)capture.value=oldCapture;for(const object of hidden)object.visible=true;this.renderer.setRenderTarget(oldTarget);this.renderer.toneMapping=oldTone;for(const [s,v,texture] of values){s.enabled.value=v;s.texture.value=texture;}}
    slot.texture.value=this.planars[index].texture;
    slot.enabled.value=1;
  }
  cancelWaterQuery(){
    if(this.waterQuery){try{this.gl.deleteQuery(this.waterQuery)}catch(_){}this.waterQuery=null;}
  }
  canAnimateWater(){
    return !this.software&&
      !(typeof document.hasFocus==='function'&&!document.hasFocus())&&
      !(typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)&&this.waterVisible();
  }
  startWaterQuery(){
    const gl=this.gl,r=this.renderer;
    if(!gl.createQuery||!gl.beginQuery||!gl.endQuery||!gl.getQueryParameter||!gl.deleteQuery){this.waterVisibility='unavailable';return false;}
    let query,started=false;const target=r.getRenderTarget(),autoClear=r.autoClear;
    try{
      query=gl.createQuery();if(!query)throw Error('query unavailable');
      this.queryMaterial.uniforms.image.value=this.material.uniforms.current.value;
      r.autoClear=false;r.setRenderTarget(this.sample);
      gl.beginQuery(gl.ANY_SAMPLES_PASSED,query);started=true;
      r.render(this.queryScene,this.quadCamera);
      gl.endQuery(gl.ANY_SAMPLES_PASSED);started=false;
      this.waterQuery=query;this.waterQueryStarted=performance.now();this.waterVisibility='pending';
      window.WalkthroughCompositor?.suspend?.();
      return true;
    }catch(_){
      if(started)try{gl.endQuery(gl.ANY_SAMPLES_PASSED)}catch(_){}
      if(query)try{gl.deleteQuery(query)}catch(_){}
      this.waterVisibility='unavailable';return false;
    }finally{r.autoClear=autoClear;r.setRenderTarget(target);}
  }
  pollWaterQuery(){
    try{
      if(!this.gl.getQueryParameter(this.waterQuery,this.gl.QUERY_RESULT_AVAILABLE)){
        if(performance.now()-this.waterQueryStarted<2000)return 'pending';
        this.cancelWaterQuery();return this.waterVisibility='unavailable';
      }
      const visible=!!this.gl.getQueryParameter(this.waterQuery,this.gl.QUERY_RESULT);
      this.cancelWaterQuery();return this.waterVisibility=visible?'visible':'occluded';
    }catch(_){this.cancelWaterQuery();return this.waterVisibility='unavailable';}
  }
  waterVisible(){
    const water=window.WalkthroughLagoon;
    if(!water||!water.visible||!water.material?.uniforms?.waterMask)return false;
    this.camera.updateMatrixWorld();
    this.waterMatrix.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse);
    this.waterFrustum.setFromProjectionMatrix(this.waterMatrix);
    // The plane extends under terrain; from the house test the bay side only.
    const nearZ=this.camera.position.z<70?90:-900;
    this.waterBounds.min.set(-900,water.position.y-.01,nearZ);
    this.waterBounds.max.set(900,water.position.y+.01,900);
    return this.waterFrustum.intersectsBox(this.waterBounds);
  }
  prepareWater(now){
    const u=this.material.uniforms,water=window.WalkthroughLagoon;
    u.waterEnabled.value=water?1:0;u.waterTime.value=now*.001;
    if(!water)return;
    u.waterY.value=water.position.y;
    u.waterDay.value=water.material.uniforms.dayAmount?.value??1;
    this.camera.getWorldPosition(u.eye.value);
    u.worldFromClip.value.multiplyMatrices(this.camera.matrixWorld,this.camera.projectionMatrixInverse);
  }
  render(moving){
    if(this.contextLost||(typeof this.gl.isContextLost==='function'&&this.gl.isContextLost())||document.hidden||document.querySelector('dialog[open]'))return false;
    if(moving){this.invalidate('motion');}
    if(!moving&&!this.invalid&&this.samples>=this.maxSamples){
      const now=performance.now();
      if(!this.canAnimateWater())return false;
      if(this.waterVisibility==='unknown'){
        if(!this.startWaterQuery())return false;
        return false;
      }
      if(this.waterVisibility==='pending'){
        const result=this.pollWaterQuery();
        if(result==='pending')return false;
        if(result!=='visible'){
          // The final snapshot was deferred until the query completed. Restore
          // a single normal compositor round for a view with no visible water.
          const compositor=window.WalkthroughCompositor,hook=compositor?.afterResolve;
          if(typeof hook!=='function'||compositor.diagnostic?.status==='unavailable')return false;
          this.renderer.setRenderTarget(null);this.renderer.render(this.quadScene,this.quadCamera);
          try{hook({canvas:this.renderer.domElement,renderer:this.renderer,samples:this.samples,maxSamples:this.maxSamples,moving:false,time:now,duration:performance.now()-now});}catch(error){console.warn('Optional resolve hook failed.',error);}
          return true;
        }
      }
      if(this.waterVisibility!=='visible'||now-this.lastWaterResolve<1000/12)return false;
      this.prepareWater(now);this.lastWaterResolve=now;
      this.material.uniforms.outputPass.value=1;
      this.renderer.setRenderTarget(null);this.renderer.render(this.quadScene,this.quadCamera);
      return true;
    }
    const started=performance.now();
    const r=this.renderer,c=this.camera;
    if(this.invalid){this.pending=0;this.invalid=false;}
    // One reflection per frame, no recursive planar sampling; settle before accumulating.
    if(!moving&&this.pending<this.slots.length){this.reflection(this.pending++);this.samples=0;}
    const jitter=[[0,0],[-.25,.1667],[.25,-.3889],[-.375,-.0556],[.125,.2778],[-.125,-.2778],[.375,.0556],[-.4375,.3889]][this.samples%8];
    if(!moving)c.setViewOffset(this.width,this.height,jitter[0],jitter[1],this.width,this.height);
    const oldTone=r.toneMapping;r.toneMapping=T.NoToneMapping;
    const water=window.WalkthroughLagoon,mask=water?.material?.uniforms?.waterMask;
    try {if(mask)mask.value=1;r.setRenderTarget(this.sample);r.render(this.scene,c);} finally {if(mask)mask.value=0;c.clearViewOffset();r.toneMapping=oldTone;}
    this.prepareWater(performance.now());
    const next=this.samples%2,prev=1-next;
    this.material.uniforms.current.value=this.sample.texture;
    if(!moving){
      this.material.uniforms.previous.value=this.history[prev].texture;
      this.material.uniforms.weight.value=this.samples?1/(this.samples+1):1;this.material.uniforms.outputPass.value=0;
      r.setRenderTarget(this.history[next]);r.render(this.quadScene,this.quadCamera);
      this.material.uniforms.current.value=this.history[next].texture;
    }
    this.material.uniforms.edgeAA.value=(moving||this.samples===0)?1:0;
    this.material.uniforms.outputPass.value=1;r.setRenderTarget(null);r.render(this.quadScene,this.quadCamera);
    r.setRenderTarget(null);this.samples=moving?0:this.samples+1;this.frames++;
    // Defer the final compositor snapshot only while testing a potential bay.
    const queryStarted=!moving&&this.samples>=this.maxSamples&&this.canAnimateWater()&&this.startWaterQuery();
    const hook=window.WalkthroughCompositor && window.WalkthroughCompositor.afterResolve;
    if(!queryStarted && typeof hook==='function'){try {hook({canvas:r.domElement,renderer:r,samples:this.samples,maxSamples:this.maxSamples,moving,time:performance.now(),duration:performance.now()-started});}catch(error){console.warn('Optional resolve hook failed.',error);}}
    return true;
  }
};
