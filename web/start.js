// Browser-only input/audio adapter. Ignore secondary fingers and cancelled drags.
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
ctx.scale(2,2);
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
  render(ctx,game,strings,performance.now());
  if(game.won() && !matchMedia('(prefers-reduced-motion: reduce)').matches) frame=requestAnimationFrame(paint);
}
for(const type of ['pointerdown','pointermove','pointerup','pointercancel']) {
  canvas.addEventListener(type,e=>{
    const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*400/rect.width,y=(e.clientY-rect.top)*760/rect.height;
    if(type==='pointerdown' && active===null) {
      active=e.pointerId;canvas.setPointerCapture(active);game.down(x,y);
    } else if(active!==e.pointerId) return;
    else if(type==='pointermove') {
      if(!game.ui.drag)return;
      game.ui.drag={x,y};
    } else {
      if(type==='pointerup')game.up(x,y);
      game.ui.drag=null;active=null;
    }
    paint();
  });
}
paint();
