// Run the bundled browser script with a real Canvas backend when available.
// The pointer harness also works in CI without a native graphics dependency.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const html=fs.readFileSync('build/PerfectOrder.html','utf8');
const graphics=process.argv.includes('--frames');
const canvas=graphics?require('@napi-rs/canvas').createCanvas(800,1520):null;
const callbacks={},cache=new Map();
const surface={style:{},set width(v){if(canvas)canvas.width=v;this.w=v},get width(){return this.w},set height(v){if(canvas)canvas.height=v;this.h=v},get height(){return this.h},getContext:()=>canvas?canvas.getContext('2d'):new Proxy({},{get:()=>()=>{}}),
  getBoundingClientRect:()=>({width:env.document.body.clientWidth,height:env.document.body.clientHeight,left:0,top:0}),setPointerCapture(){},
  addEventListener:(k,v)=>callbacks[k]=v};
const env={navigator:{},getComputedStyle:()=>new Proxy({},{get:()=>"0"}),document:{body:{clientWidth:400,clientHeight:760},querySelector:()=>surface},localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)},
  window:{devicePixelRatio:2,addEventListener:(k,v)=>callbacks[k]=v},cancelAnimationFrame(){},performance,matchMedia:()=>({matches:true})};
const game=vm.runInNewContext(html.split('<script>')[1].split('</script>')[0]+';game',env);
function shot(name){if(canvas)fs.writeFileSync('screenshots/'+name+'.png',canvas.toBuffer('image/png'));}
function tap(x,y,endX=x,endY=y) {
  callbacks.pointerdown({pointerId:1,clientX:x,clientY:y});
  callbacks.pointerup({pointerId:1,clientX:endX,clientY:endY});
}
assert.equal(game.ui.note,'');
shot('start');
// Page through the entire selector and reconstruct the client after each choice.
for(let n=0;n<70;n++) {
  tap(360,35);
  if(n%14===0 && n)tap(330,710);
  if(n===56)shot('languages');
  tap(105+190*(n%2),130+82*Math.floor((n%14)/2));
  assert.equal(game.state.lang,n);
  const restored=vm.runInNewContext('createGame(levels,localStorage,()=>{})',env);
  assert.equal(restored.state.lang,n);
}
tap(360,35);tap(330,710);tap(105,130);
assert.equal(game.state.lang,0);
console.log('PASS 70 locale choices and reloads');
tap(80,545,50,155);assert.equal(game.state.moves[0],0);
tap(200,710);assert.equal(game.state.moves[0],-1);
for(let n=1;n<=240;n++) {
  assert.equal(game.state.stage,n);
  for(let i=0;i<6;i++) {
    const m=game.level().solution[i];
    const x=80+i%3*120,y=545+Math.floor(i/3)*86;
    if(graphics && n>4) {
      game.down(x,y);game.up(x,y);
      if(m>=16)game.down(80,710);
      game.down(83+78*(m%4),184+78*((m%16)>>2));
    } else {
      tap(x,y);
      if(m>=16)tap(80,710);
      tap(83+78*(m%4),184+78*((m%16)>>2));
    }
    if(n===3 && i===2)shot('sort');
  }
  assert(game.won());
  if(n===4)shot('workshop');
  tap(200,710);
}
assert.equal(game.state.stage,1);
console.log('PASS 240 preview levels, drag, undo, rotation, win, replay');

// Rotate after the first move, then place from the side tray and rotate back.
tap(80,545,50,155);
Object.assign(env.document.body,{clientWidth:800,clientHeight:500});
callbacks.resize();
tap(600,165,205,155);
assert.equal(game.state.moves[1],2);
shot('landscape');
tap(360,35);tap(300,126);
assert.equal(game.state.lang,1);
Object.assign(env.document.body,{clientWidth:400,clientHeight:760});
callbacks.resize();assert.equal(game.state.moves[0],0);
for(const [w,h] of [[240,320],[320,568],[360,800],[390,844],[430,932],[768,1024],[800,1280],[1440,3200],[1024,1024],[1768,2208]]) {
  for(const [x,y] of [[w,h],[h,w],[w,h],[h,w]]) {
    const v=vm.runInNewContext('layout('+x+','+y+',3,true)',env);
    assert(v.width*v.scale<=x+.01 && v.height*v.scale<=y+.01 && v.density<=1);
  }
}
console.log('PASS 40 sizing cases, rotate during play and side tray input');
// Force each hinge axis even when the OS does not expose posture information.
tap(302,35);
assert.equal(surface.width,800); // 400px container fits half scale at 2x DPR.
Object.assign(env.document.body,{clientWidth:800,clientHeight:500});
callbacks.resize();tap(302,35);
Object.assign(env.document.body,{clientWidth:400,clientHeight:1040});
callbacks.resize();shot('flip');
tap(320,705,80,247);
assert.equal(game.state.moves[2],4);
tap(302,35);assert.equal(game.state.moves[2],4);
console.log('PASS book, flip and normal transitions');
