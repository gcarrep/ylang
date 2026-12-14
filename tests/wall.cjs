const run=require('./browser.cjs');
run(async page=>{await page.evaluate(()=>preset(15));await page.waitForFunction(()=>!dirty);await page.screenshot({path:'tests/local/wall.png'});},{width:900,height:560,bake:true}).catch(e=>{console.error(e);process.exitCode=1});
