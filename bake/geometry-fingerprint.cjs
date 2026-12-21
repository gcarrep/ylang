'use strict';
const fs=require('node:fs'),crypto=require('node:crypto');
module.exports=()=>{
  const hash=crypto.createHash('sha256');
  for(const name of ['walkthrough/scene.js','walkthrough/villa.js','walkthrough/surfaces.js','bake/export.cjs','bake/layout.js']){
    hash.update(name+'\0');hash.update(fs.readFileSync(name));
  }
  return hash.digest('hex');
};
