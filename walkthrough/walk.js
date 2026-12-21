'use strict';
const views=[
  // x, z, floor, point of interest
  [3.7,15.9,false, -.23,1.69,.1],
  [2.33,3.42,true, -.38,.56,2.1],
  [1.5,-4.06,true, 1.5,.64,-1.66],
  [.03,3.38,true, 3.1,1.77,16],
  [-11.1,-16.9,false, -1.56,1.65,-5],
  [-1.63,3.67,false, 1.2,-.49,1.15],
  [-6.15,-7.80,true, -6.31,1.26,-9.55],
  [6.69,-7.31,true, 7.36,.84,-5.28],
  [.51,-9.33,true, -.79,1.09,-7.48],
  [-6.52,-7.32,true, -7.85,.88,-7.35],
  [4.66,-5.99,true, 4.54,1,-7.98],
  [-3.14,-8.8,true, -1.64,.89,-8.97],
  [-4.98,-3.93,true,-7.48,.69,-2.82],
  [7.22,-3.89,true,4.93,.7,-2.58],
  [1.28,-6.08,true,3.12,.68,-7.73],
  [-.87,-3.16,true,-1.48,1.11,-5.97],
  [-3.16,-7.72,true,-1.93,1.31,-6.94],
];
const buttons=[...document.querySelectorAll("nav button:not(#reset)"),...document.querySelectorAll("#bath-menu button")];
let x,z,upstairs,yaw,pitch,home,dirty=true,last=0,overlook=false;
let resolution=1,restoreAt=0;
let engine;
const gait=createGait();
let gaitOffset={vertical:0,sway:0};
const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
const software=info && /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
let joystick={x:0,y:0},keys=new Set(),lookId=null,stickId=null;
const eye=1.59;
function floorY(){
  if(overlook)return .72;
  if(!upstairs)return grade(x,z);
  return z<(x< -4.55||x>4.05?-1:0)?.1:0;
}
function select(index){
  home=index;buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===index)));
}
function preset(index){
  gait.reset();gaitOffset={vertical:0,sway:0};
  closeOverlays();
  let tx,ty,tz;
  [x,z,upstairs,tx,ty,tz]=views[index];
  wideLiving=index===2||(index>=12&&index<=16);overlook=index===0;wideBath=index>=6&&index<12;restoreAt=0;resize();
  $('hint').style.opacity=wideBath?0:1;
  camera.position.set(x,floorY()+eye,z);
  yaw=Math.atan2(tx-x,z-tz);
  pitch=Math.atan2(ty-camera.position.y,hypot(tx-x,tz-z));
  select(index);dirty=true;
  for(const m of moving)m.open=0;
  doors(1);
}
function doors(dt){
  for(const m of moving){
    let near=hypot(x-m.x,z-m.z)<1.45 && (upstairs||m.hinge);
    let target=near?1:0;
    let delta=clamp(target-m.open,-dt*2.2,dt*3.25);
    if(delta)dirty=true;
    m.open+=delta;
    if(m.hinge)m.door.rotation.y=-m.open*1.56;
    else m.door.position.x=m.travel*m.open;
  }
}
const radius=.19;
function blocked(a,b){
  if(abs(a)>15.4||b>18.6||b< -17.5)return true;
  if(!upstairs && b>-.9 && abs(a)<8.59){
    if(b>1.21 && b<4.21 && abs(a+.25)<3.25){
      if(abs(a+.25)>2.83 || grade(a,b)>-2.09 || b<2.02)return true;
    }else if(b<1.21)return true;
  }
  for(let [l,r,f,g] of solids){
    if(!upstairs&&f>0&&g<4.1&&l>=-3.45&&r<=2.95)continue;
    if(a>l-radius&&a<r+radius&&b>f-radius&&b<g+radius)return true;
  }
  for(let m of moving)if(m.open<.82&&abs(b-m.z)<.22&&abs(a-m.x)<.74)return true;
  return false;
}
function move(dx,dz){
  const n=Math.ceil(hypot(dx,dz)/.075);
  for(let i=0;i<n;i++){
    if(!blocked(x+dx/n,z))x+=dx/n;
    if(!blocked(x,z+dz/n))z+=dz/n;
    if(z< -7.6)upstairs=abs(x)<8.32&&z>(x<4.05?-9.65:-8.15);
  }
}
function freeLook(){if(home!==-1)select(-1);restoreAt=performance.now()+240;dirty=true;$('hint').style.opacity=0}
function look(dx,dy){ yaw+=dx;pitch=clamp(pitch+dy,-1.46,1.46);freeLook() }
function closeOverlays(){
  for(const [id,control] of [['bath-menu','baths'],['guide','help'],['light-menu','lights'],['motion-menu','motion-settings']]){
    $(id).hidden=true;$(control).setAttribute('aria-expanded','false');
  }
}
function bathMenu(show){
  if(show)closeOverlays();
  $('bath-menu').hidden=!show;$('baths').setAttribute('aria-expanded',String(show));
}
function help(show){
  if(show)closeOverlays();
  $('guide').hidden=!show;$('help').setAttribute('aria-expanded',String(show))
}
$('baths').onclick=()=>bathMenu($('bath-menu').hidden);
window.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#baths,#bath-menu'))bathMenu(false);
  if(!e.target.closest('#help,#guide'))help(false);
});
async function full(){
  try {if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{$('full').hidden=true}
}
if(!document.fullscreenEnabled)$('full').style.display='none';
$('help').onclick=()=>help($('guide').hidden);
$('full').onclick=full;
$('reset').onclick=()=>preset(0);
buttons.forEach((b,i)=>b.onclick=()=>preset(i));
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  let key=e.key.toLowerCase();
  if(key.startsWith('arrow'))e.preventDefault();
  keys.add(key);
  if(!e.repeat){
    if(key==='h')help($('guide').hidden);
    if(key==='escape')closeOverlays();
    if(key==='f')full();
    if(key==='r')preset(0);
    if(/^[1-9]$/.test(key))preset(+key-1);
  }
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{keys.clear();releaseStick();lookId=null});
let px,py;
canvas.onpointerdown=e=>{
  if(lookId!==null)return;
  help(false);canvas.setPointerCapture(e.pointerId);lookId=e.pointerId;px=e.clientX;py=e.clientY;
};
canvas.onpointermove=e=>{
  if(e.pointerId!==lookId)return;
  const speed=1.65/min(innerHeight,innerWidth);
  look((px-e.clientX)*speed,(e.clientY-py)*speed);px=e.clientX;py=e.clientY;
};
canvas.onlostpointercapture=()=>lookId=null;
const stick=$('stick');
function stickMove(e){
  if(stickId!==e.pointerId)return;
  let rect=stick.getBoundingClientRect(),a=e.clientX-rect.x-50,b=e.clientY-rect.y-50;
  const len=max(34,hypot(a,b));joystick.x=a/len;joystick.y=b/len;
  stick.firstElementChild.style.transform='translate('+joystick.x*31+'px,'+joystick.y*31+'px)';
}
function releaseStick(){
  joystick={x:0,y:0};stickId=null;stick.firstElementChild.style.transform='';
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stickId=e.pointerId;stickMove(e)};
stick.onpointermove=stickMove;stick.onlostpointercapture=releaseStick;
let wideBath=false,wideLiving=false;
function resize(){
  camera.aspect=innerWidth/innerHeight;
  camera.fov=overlook?clamp(2*Math.atan(.62/camera.aspect)*180/PI,38,104):clamp(2*Math.atan(.84/camera.aspect)*180/PI,58,97);
  if(wideLiving)camera.fov=clamp(2*Math.atan(1.35/camera.aspect)*180/PI,80,111);
  if(wideBath)camera.fov=clamp(2*Math.atan(1.29/camera.aspect)*180/PI,78,113);
  camera.updateProjectionMatrix();
  resolution=min(devicePixelRatio,1.6,sqrt(2650000/(innerWidth*innerHeight)));
  if(renderer.getPixelRatio()!==resolution)renderer.setPixelRatio(resolution);
  renderer.setSize(innerWidth,innerHeight,false);
  if(engine)engine.resize(Math.round(innerWidth*resolution),Math.round(innerHeight*resolution));
  dirty=true;
}
window.addEventListener('resize',resize);
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();engine?.suspendForContextLoss();});
canvas.addEventListener('webglcontextrestored',()=>{engine?.restoreContext();resize();dirty=true;});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){engine?.invalidate('visibility');dirty=true;}});
function drawFrame(time){
  const dt=min(.09,(time-last)/1000);last=time;
  const oldX=x,oldZ=z;
  const previousGaitOffset=gaitOffset;
  camera.position.y-=gaitOffset.vertical;
  const key=k=>Number(keys.has(k));
  let a=key('d')-key('a')+joystick.x,b=key('w')-key('s')-joystick.y;
  let horizontal=key('arrowright')-key('arrowleft'),vertical=key('arrowup')-key('arrowdown');
  if(horizontal||vertical)look(horizontal*dt*1.72,vertical*dt*1.35);
  if(a||b){
    freeLook();
    if(overlook){overlook=false;resize()}
    if(wideLiving){wideLiving=false;resize()}
    const speed=dt*(keys.has('shift')?4.55:2.44)/max(1,hypot(a,b));
    move((cos(yaw)*a+sin(yaw)*b)*speed,(sin(yaw)*a-cos(yaw)*b)*speed);
    if(wideBath&&!bathrooms.near(x,z)){wideBath=false;resize()}
  }
  doors(dt);
  let dy=floorY()+eye-camera.position.y;
  if(abs(dy)>.0001){camera.position.y+=dy*(1-exp(-(abs(dy)>1?2.25:12)*dt));dirty=true}
  gaitOffset=gait.update(hypot(x-oldX,z-oldZ),dt,x,z,upstairs);
  camera.position.y+=gaitOffset.vertical;
  if(gaitOffset.vertical!==previousGaitOffset.vertical||gaitOffset.sway!==previousGaitOffset.sway)dirty=true;
  if(dirty){
    camera.position.x=x+cos(yaw)*gaitOffset.sway;camera.position.z=z+sin(yaw)*gaitOffset.sway;
    camera.rotation.set(pitch,-yaw,0,'YXZ');
    engine.invalidate('scene or camera');
    dirty=false;
  }
  engine.render(time<restoreAt);
  requestAnimationFrame(drawFrame);
}
let lighting;
async function start(){
await prepareDaylight();
lighting=createLighting();
engine=new window.WalkthroughEngine(renderer,scene,camera,{software:!!software});
resize();preset(0);
// A single capture looking out from the deck supplies exterior reflections on the bay facade.
let reflection=new T.PerspectiveCamera(102,1.5,.1,1500);
reflection.position.set(0,1.08,4.25);reflection.rotation.y=PI;
renderer.setRenderTarget(refTarget);renderer.render(scene,reflection);renderer.setRenderTarget(null);
$('loading').remove();
requestAnimationFrame(drawFrame);

}
start().catch(error=>{console.error(error);$('loading').textContent='Unable to load Ylang. Keep the walkthrough files together.'});
