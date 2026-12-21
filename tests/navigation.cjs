'use strict';
const run=require('./browser.cjs');
run(async page=>{
  const state=await page.evaluate(()=>{
    const failures=[];
    for(let i=0;i<views.length;i++){
      let escaped=false;
      for(const [dx,dz] of [[.45,0],[-.45,0],[0,.45],[0,-.45]]){
        preset(i);const sx=x,sz=z;move(dx,dz);
        if(Math.hypot(x-sx,z-sz)>.05)escaped=true;
      }
      if(!escaped)failures.push(i);
    }
    preset(2);
    return {count:views.length,failures};
  });
  if(state.count!==17||state.failures.length)throw Error('Navigation views: '+JSON.stringify(state));
  await page.click('#motion-settings');
  if(await page.getAttribute('#motion-settings','aria-expanded')!=='true')throw Error('Settings did not open');
  await page.click('#baths');
  if(!await page.isHidden('#motion-menu')||await page.isHidden('#bath-menu'))throw Error('Rooms did not replace settings');
  await page.keyboard.press('h');
  if(!await page.isHidden('#bath-menu')||await page.isHidden('#guide'))throw Error('Help did not replace rooms');
  await page.keyboard.press('l');
  if(!await page.isHidden('#guide')||await page.isHidden('#light-menu'))throw Error('Lighting did not replace help');
  await page.keyboard.press('Escape');
  if(!await page.isHidden('#light-menu'))throw Error('Escape did not close lighting');
  await page.click('#motion-settings');
  await page.locator('nav button').nth(2).click();
  if(!await page.isHidden('#motion-menu'))throw Error('Preset did not close settings');
  await page.click('#motion-settings');
  for(const id of ['body-camera','footsteps'])if(await page.isChecked('#'+id))throw Error(id+' should default off');
  await page.check('#body-camera');
  const gaitCheck=await page.evaluate(()=>{
    const surfaces=[gait.surface(-6,.5,true),gait.surface(6,.5,true),gait.surface(-3.92,-10.13,false),gait.surface(-16,-2,false)];
    for(let i=0;i<20;i++)gait.update(.04,.016,0,0,true);
    let offset;for(let i=0;i<200;i++)offset=gait.update(0,.016,0,0,true);
    gait.reset();return {surfaces,offset};
  });
  if(gaitCheck.surfaces.join(',')!=='wood,wood,concrete,gravel'||gaitCheck.offset.vertical||gaitCheck.offset.sway)throw Error('Gait surfaces or settling: '+JSON.stringify(gaitCheck));
  await page.click('#motion-settings');
  await page.click('#lights');
  for(const mode of ['0','.18','1']){
    await page.click(`[data-day="${mode}"]`);
    if(await page.getAttribute(`[data-day="${mode}"]`,'aria-pressed')!=='true')throw Error('Lighting '+mode);
  }
  await page.click('[data-day="0"]');
  await page.click('[data-all="off"]');
  const off=await page.evaluate(()=>lighting.field.image.data.reduce((a,b)=>a+b,0));
  await page.click('[data-all="on"]');
  const on=await page.evaluate(()=>lighting.field.image.data.reduce((a,b)=>a+b,0));
  if(off!==0||on<=off)throw Error('Circuit bounce field did not respond');
  const glow=await page.evaluate(()=>{
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <opaque_fragment>\n#include <tonemapping_fragment>'};
    wood.onBeforeCompile(shader);
    return shader.uniforms.ventTimberDay===daylightExposure&&shader.fragmentShader.includes('ventGlow');
  });
  if(!glow)throw Error('Daylight slot glow missing');
  await page.click('#lights');
  await page.evaluate(()=>preset(2));
  await page.waitForFunction(()=>engine.samples>=2&&engine.reflectionPasses>=2,null,{timeout:90000});
  const render=await page.evaluate(()=>({floor:Radiance.reflections.floor.enabled.value,glass:Radiance.reflections.glass.enabled.value,ratio:renderer.getPixelRatio(),slots:engine.slots.map(slot=>slot[0])}));
  if(!render.floor||!render.glass||render.slots.join(',')!=='floor,glass')throw Error('Live reflections: '+JSON.stringify(render));
  await page.keyboard.down('w');
  await page.waitForTimeout(500);
  const movingRatio=await page.evaluate(()=>renderer.getPixelRatio());
  await page.keyboard.up('w');
  if(movingRatio!==render.ratio)throw Error('Resolution changed during movement');
  console.log('17 views, settings and lighting controls passed');
},{width:540,height:360}).catch(error=>{console.error(error);process.exitCode=1});
