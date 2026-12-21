'use strict';
async function prepareDaylight(){
  const loader=new T.TextureLoader();
  const atlas=await loader.loadAsync(daylight.url);
  atlas.flipY=false; atlas.generateMipmaps=false; atlas.minFilter=atlas.magFilter=T.LinearFilter;
  if(capture&&!location.search.includes('bake')){
    const probe=await new T.CubeTextureLoader().loadAsync(capture.faces);
    probe.colorSpace=T.SRGBColorSpace;
    const bay=await loader.loadAsync(capture.bay); bay.flipY=false; bay.colorSpace=T.SRGBColorSpace;
    bayGlass.uniforms.bay.value=bay; installGlass(probe);
  }
  const meshes=studyMeshes(), materials=new Map();
  for(const {id,count,uv,vertex,start} of daylight.meshes){
    const m=meshes[id]; if(!m||m.geometry.attributes.position.count!==count)throw Error('Rebake lighting for mesh '+id);
    const coords=new Float32Array(count*2),set=(i,x,y)=>{coords[2*i]=(x+.5)/daylight.width;coords[2*i+1]=(y+.5)/daylight.height};
    if(vertex){m.geometry=m.geometry.clone();for(let i=0;i<count;i++)set(i,(start+i)%daylight.width,daylight.vertexRow+floor((start+i)/daylight.width));}
    else for(let j=0;j<uv.length;j+=6){const i=uv[j],x=uv[j+1],y=uv[j+2],r=x+uv[j+3]-1,b=y+uv[j+4]-1,q=uv[j+5];set(i,x,y);set(i+1,r,y);set(i+2+q,r,b);set(i+3-q,x,b)}
    m.geometry.setAttribute('bakeUV',new T.BufferAttribute(coords,2));
    const original=m.material,key=original.id+'-'+!!vertex;
    if(!materials.has(key)){
      const mat=original.clone(), prior=original.onBeforeCompile, exposure=original===limestone?6.35:original.map===woodMap?7.3:9.6;
      mat.customProgramCacheKey=()=>original.customProgramCacheKey()+'-empty-daylight-'+!!vertex;
      mat.onBeforeCompile=shader=>{
        prior.call(original,shader,renderer); shader.uniforms.bakedLight={value:atlas};
        const header='uniform sampler2D bakedLight; varying vec3 gi; varying vec3 studyPoint;\n';
        shader.vertexShader=header+'attribute vec2 bakeUV;\n'+shader.vertexShader.replace('void main() {',`void main() { studyPoint=(modelMatrix*vec4(position,1.)).xyz; gi=${vertex?'texture2D(bakedLight,bakeUV).rgb':'vec3(bakeUV,0.)'};`);
        shader.fragmentShader=header+shader.fragmentShader.replace('#include <opaque_fragment>',`
          if(gi.x>0.){
            vec3 indirect=${vertex?'gi':'texture2D(bakedLight,gi.xy).rgb'};
            indirect=indirect*indirect*2.007;
            float openAir=smoothstep(-.06,.35,studyPoint.z);
            vec3 irradiance=indirect*mix(${exposure.toFixed(2)},1.12,openAir);
            vec3 radiance=diffuseColor.rgb*irradiance+reflectedLight.directDiffuse*mix(1.65,.76,openAir)+reflectedLight.directSpecular;
            outgoingLight=1.04*(1.-exp(-radiance));
          }
          ${original===limestone?'outgoingLight=mix(outgoingLight,radiancePlanarRough(tilePos,outgoingLight,2.),.10);':''}
          #include <opaque_fragment>`);
      };
      materials.set(key,mat);
    }
    m.material=materials.get(key);
  }
}
