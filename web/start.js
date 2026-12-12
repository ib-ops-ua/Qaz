// Browser-only input/audio adapter. Ignore secondary fingers and cancelled drags.
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
let view,fold=0;
let audio,active=null;
function tone(hz) {
  if (!window.AudioContext) return;
  audio ||= new AudioContext();
  const osc=audio.createOscillator(),gain=audio.createGain();
  osc.frequency.value=hz;osc.connect(gain).connect(audio.destination);
  gain.gain.value=.08;gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.18);
  osc.start();osc.stop(audio.currentTime+.2);
}
const game=createGame(levels,{
  getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)
},tone);
let frame;
function paint() {
  cancelAnimationFrame(frame);
  render(ctx,game,strings,performance.now(),view.wide,fold);
  if(game.won() && !matchMedia('(prefers-reduced-motion: reduce)').matches) frame=requestAnimationFrame(paint);
}
// Resizing cancels capture only. The selected item and all prior moves survive.
function resize() {
  const style=getComputedStyle(document.body);
  const w= document.body.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
  const h= document.body.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
  if(w<1 || h<1)return;
  view=layout(w,h,window.devicePixelRatio||1,(navigator.deviceMemory||4)<=2,fold);
  canvas.width=Math.round(view.width*view.density);
  canvas.height=Math.round(view.height*view.density);
  canvas.style.width=view.width*view.scale+'px';
  canvas.style.height=view.height*view.scale+'px';
  ctx.setTransform(canvas.width/view.width,0,0,canvas.height/view.height,0,0);
  game.ui.drag=null;active=null;paint();
}
window.addEventListener('resize',resize);
for(const type of ['pointerdown','pointermove','pointerup','pointercancel']) {
  canvas.addEventListener(type,e=>{
    const rect=canvas.getBoundingClientRect();
    const px=(e.clientX-rect.left)*view.width/rect.width,py=(e.clientY-rect.top)*view.height/rect.height;
    const [x,y]=logical(px,py,view.wide,game.ui.page>=0,fold);
    if(type==='pointerdown' && active===null && game.ui.page<0 && px>=90 && px<=320 && py<65) {
      fold=(fold+1)%3; resize();return;
    }
    if(type==='pointerdown' && view.wide && game.ui.page<0 && px>=400 && py<122)return;
    if(type==='pointerdown' && active===null) {
      active=e.pointerId;canvas.setPointerCapture(active);game.down(x,y);
    } else if(active!==e.pointerId) return;
    else if(type==='pointermove') {
      if(!game.ui.drag)return;
      game.ui.drag={x,y,px,py};
    } else {
      if(type==='pointerup')game.up(x,y);
      game.ui.drag=null;active=null;
    }
    paint();
  });
}
resize();
