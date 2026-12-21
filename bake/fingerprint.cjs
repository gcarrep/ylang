'use strict';
// The fallback cubemap must come from the current public scene and bake.
const fs=require('node:fs'),crypto=require('node:crypto');
module.exports=()=>{
  const hash=crypto.createHash('sha256');
  for(const name of ['index.html','scene.js','villa.js','surfaces.js','island.js','garden.js','bathrooms.js','custom.js','daylight.js','daylight-runtime.js','light-transport.js','lighting.js','reflections.js','radiance.js','engine.js','walk.js']){
    hash.update(name+'\0');hash.update(fs.readFileSync('walkthrough/'+name));
  }
  return hash.digest('hex');
};
