const run=require('./browser.cjs');
(async()=>{
 await run(async page=>{
  await page.evaluate(()=>preset(15));await page.waitForFunction(()=>!dirty);
  await page.screenshot({path:'tests/local/wall-final.png'});
  console.log('Final probe and kitchen view loaded offline');
 },{width:900,height:560});
 await run(async page=>{
  await page.evaluate(()=>preset(2));
  const client=await page.context().newCDPSession(page);
  const before=await page.evaluate(()=>({x,z,yaw}));
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:66,y:710}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:66,y:680}]});
  await page.waitForTimeout(3000);
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const after=await page.evaluate(()=>({x,z,yaw}));
  if(Math.hypot(after.x-before.x,after.z-before.z)<.03)throw Error('touch stick did not move');
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:250,y:400}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:220,y:400}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  if(await page.evaluate(()=>yaw)===after.yaw)throw Error('touch look did not turn');
  console.log('Mobile touch movement and look OK');
 },{mobile:true});
})().catch(e=>{console.error(e);process.exitCode=1});
