'use strict';
// Shared with the planar renderer. Matrices transform world positions into
// homogeneous, bias-adjusted texture coordinates. Textures contain linear HDR.
window.Radiance=(()=>{
  const slot=()=>({texture:{value:null},matrix:{value:new T.Matrix4()},strength:{value:1},enabled:{value:0}});
  const reflections={floor:slot(),glass:slot()};
  // 1 while the renderer captures a scene-linear mirror; restored in finally.
  const linearCapture={value:0};
  const planarGLSL=`
    uniform sampler2D radiancePlanarTexture;
    uniform mat4 radiancePlanarMatrix;
    uniform float radiancePlanarStrength;
    uniform float radiancePlanarEnabled;
    float radiancePlanarProject(vec3 worldPoint, out vec2 uv) {
      if (radiancePlanarEnabled < .5) return 0.;
      vec4 p = radiancePlanarMatrix * vec4(worldPoint, 1.);
      if (p.w <= 0.) return 0.;
      uv = p.xy / p.w;
      if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) return 0.;
      float edge = smoothstep(0., .025, min(min(uv.x, uv.y), min(1.-uv.x, 1.-uv.y)));
      return clamp(radiancePlanarStrength * edge, 0., 1.);
    }
    // Glass stays sharp; horizontal receivers explicitly request a mip level.
    vec3 radiancePlanar(vec3 worldPoint, vec3 fallbackColor) {
      vec2 uv;float weight=radiancePlanarProject(worldPoint,uv);
      if(weight<=0.)return fallbackColor;
      return mix(fallbackColor,texture2D(radiancePlanarTexture,uv).rgb,weight);
    }
    vec3 radiancePlanarRough(vec3 worldPoint, vec3 fallbackColor, float lod) {
      vec2 uv;float weight=radiancePlanarProject(worldPoint,uv);
      if(weight<=0.)return fallbackColor;
      return mix(fallbackColor,textureLod(radiancePlanarTexture,uv,lod).rgb,weight);
    }`;
  function bindPlanar(shader,name){
    const s=reflections[name];
    if(!s)throw new Error('Unknown planar reflection slot: '+name);
    Object.assign(shader.uniforms,{radiancePlanarTexture:s.texture,radiancePlanarMatrix:s.matrix,
      radiancePlanarStrength:s.strength,radiancePlanarEnabled:s.enabled});
  }
  return {reflections,linearCapture,planarGLSL,bindPlanar};
})();
