'use strict';
// Captured from this model, with shadow and diffuse lighting already applied.
// Project a reflection ray onto the room envelope before reading the cubemap.
const daylightExposure={value:1};
const reflectionGLSL=`
  uniform samplerCube roomProbe;
  uniform float captureDay;
  vec3 studioReflection(vec3 point,vec3 ray,float lod){
    vec3 bounds=mix(vec3(-4.46,.10,-5.75),vec3(3.98,3.16,-.04),step(vec3(0.),ray));
    vec3 distanceToWall=(bounds-point)/(ray+vec3(1.e-6));
    float travel=max(.05,min(min(distanceToWall.x,distanceToWall.y),distanceToWall.z));
    vec3 hit=point+travel*ray-vec3(-.71,1.47,-2.8);
    return textureLod(roomProbe,hit,lod).rgb*mix(.025,1.,captureDay);
  }
`;
function installGlass(probe){
  bayGlass.uniforms.roomProbe={value:probe};
  bayGlass.uniforms.captureDay=daylightExposure;
  bayGlass.fragmentShader=reflectionGLSL+`
    varying vec3 world;
    uniform sampler2D bay;
    void main(){
      vec3 eye=normalize(cameraPosition-world);
      float cosI=abs(eye.z);
      float fresnel=.04+.96*pow(1.-cosI,5.);
      vec2 uv=.5+vec2(eye.x,-eye.y+.015)/max(.43,cosI)*vec2(.25,.365);
      vec3 exterior=texture2D(bay,clamp(uv,.002,.998)).rgb*mix(.025,1.,captureDay);
      vec3 interior=studioReflection(world,vec3(-eye.xy,eye.z),.65);
      float front=step(0.,eye.z);
      vec3 c=mix(interior,exterior,front)*vec3(.86,.97,.95);
      // Alpha blending is in display space. The paired faces account for
      // reflections from the two air/glass boundaries.
      float coverage=mix(.042,.19,front)+.46*fresnel;
      gl_FragColor=vec4(c,coverage);
      #include <colorspace_fragment>
    }`;
  // Screen and smoked glass use the same parallax correction as the worktops.
  scene.traverse(m=>{
    if(!m.isMesh)return;
    const screen=m.parent.name.startsWith('Samsung ')&&m.material.isMeshBasicMaterial;
    const tabletop=m.parent.name.startsWith('Olir ')&&Array.isArray(m.material);
    if(!screen&&!tabletop)return;
    const mat=screen?m.material:m.material[1];
    mat.onBeforeCompile=s=>{
      s.uniforms.roomProbe={value:probe};s.uniforms.captureDay=daylightExposure;
      s.vertexShader='varying vec3 surfacePoint;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n surfacePoint=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader=reflectionGLSL+'varying vec3 surfacePoint;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 dir=normalize(surfacePoint-cameraPosition),planeNormal=${screen?'vec3(0.,0.,1.)':'vec3(0.,1.,0.)'};
        vec3 image=studioReflection(surfacePoint,reflect(dir,planeNormal),${screen?'1.8':'.9'});
        float shine=pow(1.-abs(dot(dir,planeNormal)),5.);
        outgoingLight=outgoingLight*${screen?'.44':'.68'}+image*(${screen?'.064':'.18'}+.56*shine);
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey=()=>screen?'tv':'smoked';
  });
}
