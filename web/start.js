// Browser-only input/audio adapter. Ignore secondary fingers and cancelled drags.
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
// Decode once, including offline file:// launches. Headless tests inject decoded sheets.
const sheets=window.sheets||[];
if(window.Image)atlasURLs.forEach((url,i)=>{
  const image=new window.Image();
  image.onload=()=>{sheets[i]=image;if(view)paint()};
  image.src=url;
});
let view,fold=0;
let audio,active=null,resume=null;
function tone(hz) {
  if (!window.AudioContext) return;
  audio ||= new AudioContext();
  const osc=audio.createOscillator(),gain=audio.createGain();
  osc.frequency.value=hz;osc.connect(gain).connect(audio.destination);
  gain.gain.value=.08;gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.18);
  osc.start();osc.stop(audio.currentTime+.2);
}
function deviceLocale(){
  for(const tag of [navigator.language,...(navigator.languages||[])]){
    if(!tag)continue;
    const index=languageFor(tag,strings,-1);
    if(index>=0)return index;
  }
  return 1;
}
const game=createGame(levels,{
  // Serialize the read/compare/write across same-origin tabs where available.
  serialize:navigator.locks?fn=>navigator.locks.request('perfect-order-profile',fn):null,
  repaint:()=>paint(),
  getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)
},tone,deviceLocale());
let frame;
function checkDay(){
  if(game.refresh()){
    active=null;
    game.ui.born=performance.now();
    game.ui.twist=-1;
    game.ui.until=game.ui.born+(matchMedia('(prefers-reduced-motion: reduce)').matches?0:1600);
  }
}
checkDay();
if(document.fonts)document.fonts.ready.then(()=>paint());
if(window.setInterval)window.setInterval(()=>{if(!document.hidden){checkDay();if(game.ui.intro)paint()}},60000);
function paint() {
  if(document.documentElement)document.documentElement.lang=strings[game.state.lang].id;
  cancelAnimationFrame(frame);
  render(ctx,game,strings,performance.now(),view.wide,view.mode,view.compact,view.scale);
  if(game.ui.until>performance.now()) frame=requestAnimationFrame(paint);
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
  game.cancel();active=null;game.ui.tallActions=view.scale<.85&&!view.compact;paint();
}
window.addEventListener('resize',resize);
for(const event of ['languagechange','focus','pageshow'])window.addEventListener(event,()=>{
  game.syncLanguage(deviceLocale());checkDay();
  paint();
});
window.addEventListener('storage',event=>{
  if(event.key?.startsWith('picnic-v1-') && game.reconcile()){
    active=null;paint();
  }
});
window.addEventListener('blur',()=>{active=null;game.cancel();paint()});
for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture']) {
  canvas.addEventListener(type,e=>{
    const rect=canvas.getBoundingClientRect();
    const px=(e.clientX-rect.left)*view.width/rect.width,py=(e.clientY-rect.top)*view.height/rect.height;
    let [x,y]=logical(px,py,view.wide,game.ui.page>=0,view.mode,view.compact);
    // Mirror the tray and toolbar only. The puzzle itself keeps its anchors.
    if(game.ui.panel){x=px;y=py-panelTop(view.wide,view.compact,view.mode);if(view.mode===3&&y>=400)y-=80;else if(view.mode===3&&y>=320)y=-1}
    else if(game.ui.page<0 && strings[game.state.lang].rtl && y>=502)x=400-x;
    if(type==='pointerdown'){
      if(active!==null || e.isPrimary===false || (e.button!==undefined && e.button!==0))return;
      // Compare raw coordinates before the modal and board transforms diverge.
      if(resume && performance.now()<resume.until && Math.hypot(px-resume.x,py-resume.y)<32)return;
      resume=null;
      active=e.pointerId;canvas.setPointerCapture(active);game.down(x,y);
    }else if(active!==e.pointerId)return;
    else if(type==='pointermove')game.move(x,y);
    else {
      active=null;
      const u=game.ui, before=game.state.moves,turn=u.turn;
      if(type!=='pointerup')game.cancel();
      else {
        const action=game.up(x,y);
        if(action==='fold'){fold=(fold+1)%3;resize();return}
        if(action==='resume')resume={x:px,y:py,until:performance.now()+350};
      }
      if(type==='pointerup' && !matchMedia('(prefers-reduced-motion: reduce)').matches){
        u.spin=turn!==u.turn && u.pick>=0;
        u.land=game.state.moves.findIndex((m,i)=>m>=0 && m!==before[i]);
        u.duration=game.state.stage===1&&u.pick>=0?650:game.won()?920:u.spin?155:225;
        u.until=u.panel==='bolts'?performance.now()+460:game.state.stage===1&&u.pick>=0?performance.now()+650:(u.land>=0||u.spin)?performance.now()+u.duration:0;
      }
    }
    paint();
  });
}
resize();
