const run=require('./browser.cjs');
const fs=require('fs');
(async()=>{
 for(const mobile of [false,true]) await run(async page=>{
   const state=await page.evaluate(()=>({views:views.length,buttons:buttons.length,bindings:daylight.meshes.length,capture:!!capture}));
   if(state.views!==17||state.buttons!==17||!state.bindings||!state.capture)throw Error(JSON.stringify(state));
   for(let i=0;i<17;i++){
     await page.evaluate(i=>preset(i),i);
     if(await page.evaluate(()=>home)!==i)throw Error('view '+i);
     if(i===0||i===2||i===6||i===12||i===15){await page.waitForFunction(()=>!dirty);await page.screenshot({path:`tests/local/${mobile?'mobile':'desktop'}-${i}.png`});}
   }
   await page.evaluate(()=>preset(6));
   await page.click('#lights');
   await page.click('[data-day="0"]');
   await page.click('[data-all=off]');
   await page.waitForFunction(()=>!dirty);
   await page.screenshot({path:`tests/local/${mobile?'mobile':'desktop'}-bath-night.png`});
   const fixture=await page.evaluate(()=>{let found=[];scene.traverse(o=>{if(o.material?.isShaderMaterial&&o.material.fragmentShader.includes('fixtureLight'))found.push(o.material)});return {count:found.length,day:found[0]?.uniforms.fixtureDay.value}});
   if(!fixture.count||fixture.day!==0)throw Error('fixture lighting '+JSON.stringify(fixture));
   await page.click('[data-all=on]');
   await page.waitForFunction(()=>!dirty);
   await page.screenshot({path:`tests/local/${mobile?'mobile':'desktop'}-bath-lit.png`});
   for(const mode of ['0','.18','1']) {await page.click(`[data-day="${mode}"]`); if(await page.getAttribute(`[data-day="${mode}"]`,'aria-pressed')!=='true')throw Error('lighting '+mode)}
   await page.click('#lights');
   await page.evaluate(()=>preset(2));
   const before=await page.evaluate(()=>({x,z,yaw}));
   await page.keyboard.down('w');await page.waitForTimeout(3000);await page.keyboard.up('w');
   const after=await page.evaluate(()=>({x,z,yaw}));
   if(Math.hypot(after.x-before.x,after.z-before.z)<.05)throw Error('movement');
   console.log(mobile?'mobile':'desktop',state,'movement OK');
 },{mobile,width:900,height:560});
})().catch(e=>{console.error(e);process.exitCode=1});
