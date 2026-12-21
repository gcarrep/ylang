'use strict';
// Navigation stays independent of the optional visual camera offset.
function createGait(){
  let phase=0,vertical=0,sway=0,side=0,context=null,buffers=null,lastClip=-1;
  const playing=new Set();
  const motion=document.getElementById('body-camera');
  const sound=document.getElementById('footsteps');
  const menu=document.getElementById('motion-menu');
  const button=document.getElementById('motion-settings');
  button.onclick=()=>{const show=menu.hidden;closeOverlays();menu.hidden=!show;button.setAttribute('aria-expanded',String(show));};
  window.addEventListener('pointerdown',event=>{if(!event.target.closest('#motion-settings,#motion-menu')){menu.hidden=true;button.setAttribute('aria-expanded','false');}});
  function stop(){for(const source of playing)try{source.stop()}catch(_){} playing.clear();}
  sound.onchange=()=>{
    if(!sound.checked){stop();return;}
    try{
      context??=new (window.AudioContext||window.webkitAudioContext)();
      if(!buffers){
        buffers={};
        for(const [surface,clips] of Object.entries(window.WalkthroughFootstepData))buffers[surface]=clips.map(encoded=>{
          const bytes=atob(encoded),buffer=context.createBuffer(1,bytes.length/2,16000),out=buffer.getChannelData(0);
          for(let i=0;i<out.length;i++){let sample=bytes.charCodeAt(i*2)|(bytes.charCodeAt(i*2+1)<<8);if(sample>=32768)sample-=65536;out[i]=sample/32768;}
          return buffer;
        });
      }
      context.resume().catch(()=>{});
    }catch(_){sound.checked=false;}
  };
  function surface(x,z,upstairs){
    if(upstairs){
      if((z>=-1&&z<=1&&((x>=-8.38&&x<=-4.55)||(x>=4.05&&x<=8.38)))||
         (x>=-4.55&&x<=4.05&&z>=.08&&z<=1)||(x>=-3.3&&x<=2.8&&z>=1&&z<=4))return 'wood';
      return 'concrete';
    }
    if((Math.abs(x+3.92)<=.62&&Math.abs(z+10.13)<=.425)||(Math.abs(x-5.58)<=.62&&Math.abs(z+8.63)<=.425))return 'concrete';
    if(parkingEdge(x,z)<=0||Math.abs(roadOffset(x,z))<=2.14||walkDistance(x,z)<=.62)return 'gravel';
    return 'grass';
  }
  function step(material){
    if(!sound.checked||!context||context.state!=='running'||!buffers||document.hidden)return;
    const clips=buffers[material];let n=Math.floor(Math.random()*clips.length);
    if(clips.length>1&&n===lastClip)n=(n+1)%clips.length;
    lastClip=n;
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=clips[n];source.playbackRate.value=(side?.97:1.03)*(0.98+Math.random()*.04);
    gain.gain.value=material==='grass'||material==='gravel'?.24:.20;
    source.connect(gain).connect(context.destination);playing.add(source);
    source.onended=()=>playing.delete(source);source.start();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  return {
    update(distance,dt,x,z,upstairs){
      if(distance>0){
        phase+=distance/.75;
        if(phase>=1){phase%=1;side^=1;step(surface(x,z,upstairs));}
      }else phase=0;
      const enabled=motion.checked&&distance>0;
      const blend=1-Math.exp(-dt*12);
      vertical+=((enabled?(Math.cos(phase*Math.PI*2)-1)*.006:0)-vertical)*blend;
      sway+=((enabled?Math.sin((side+phase)*Math.PI)*.012:0)-sway)*blend;
      if(Math.abs(vertical)<.00001)vertical=0;
      if(Math.abs(sway)<.00001)sway=0;
      return {vertical,sway};
    },
    reset(){phase=0;vertical=sway=0;stop();},surface
  };
}
