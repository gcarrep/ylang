const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
module.exports=async function run(test,{mobile=false,baseline=false,bake=false,width=1440,height=900}={}){
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--disable-background-networking'],executablePath:process.env.CHROME || '/opt/google/chrome/chrome'});
  try{
    const page=await browser.newPage({offline:true,viewport:mobile?{width:390,height:844}:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    page.on('console',msg=>{if(msg.type()==='error'||msg.type()==='warning'||msg.type()==='log')console.log(msg.text());if(msg.type()==='error')errors.push(msg.text())});
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push(r.url())});
    await page.goto(pathToFileURL(path.resolve(baseline?'tests/local/baseline/index.html':'walkthrough/index.html')).href+(bake?'?bake':''),{timeout:120000});
    if(errors.length)throw Error(errors.join('\n'));
    await page.waitForFunction(()=>!document.getElementById('loading')&&!dirty,null,{timeout:90000});
    await test(page);
    if(errors.length)throw Error(errors.join('\n'));
  } finally {await browser.close()}
};
