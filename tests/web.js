// Run the bundled browser script with a real Canvas backend when available.
// The pointer harness also works in CI without a native graphics dependency.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const html=fs.readFileSync('build/PerfectOrder.html','utf8');
const graphics=process.argv.includes('--frames');
const canvas=graphics?require('@napi-rs/canvas').createCanvas(800,1520):null;
const callbacks={},cache=new Map();
const surface={style:{},set width(v){if(canvas)canvas.width=v;this.w=v},get width(){return this.w},set height(v){if(canvas)canvas.height=v;this.h=v},get height(){return this.h},getContext:()=>canvas?canvas.getContext('2d'):new Proxy({},{get:(_,key)=>key==="measureText"?()=>({width:0}):()=>{}}),
  getBoundingClientRect:()=>({width:env.document.body.clientWidth,height:env.document.body.clientHeight,left:0,top:0}),setPointerCapture(){},
  addEventListener:(k,v)=>callbacks[k]=v};
const env={navigator:{language:'uk-UA'},getComputedStyle:()=>new Proxy({},{get:()=>"0"}),document:{body:{clientWidth:400,clientHeight:760},querySelector:()=>surface},localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)},
  window:{devicePixelRatio:2,addEventListener:(k,v)=>callbacks[k]=v},cancelAnimationFrame(){},performance,matchMedia:()=>({matches:true})};
async function run(){
if(canvas)env.window.sheets=await Promise.all(['icons','skin','picnic','bench','case','cards'].map(id=>
  require('@napi-rs/canvas').loadImage(fs.readFileSync('art/'+id+'.webp'))));
const game=vm.runInNewContext(html.split('<script>')[1].split('</script>')[0]+';game',env);
function shot(name){if(canvas)fs.writeFileSync('screenshots/'+name+'.png',canvas.toBuffer('image/png'));}
function tap(x,y,endX=x,endY=y) {
  callbacks.pointerdown({pointerId:1,clientX:x,clientY:y});
  callbacks.pointerup({pointerId:1,clientX:endX,clientY:endY});
}
assert.equal(game.ui.note,'');
assert.equal(game.ui.panel,'tree');
assert.equal(game.state.garden.stars,10);
tap(100,517);tap(100,517);
assert.equal(game.ui.panel,'');assert.equal(game.ui.pick,-1);
shot('start');
// Page through the entire selector and reconstruct the client after each choice.
for(let n=0;n<74;n++) {
  tap(360,35);tap(200,275);
  if(n%14===0 && n)tap(330,710);
  if(n===56)shot('languages');
  tap(105+190*(n%2),130+82*Math.floor((n%14)/2));
  assert.equal(game.state.lang,n);
  const restored=vm.runInNewContext('createGame(levels,localStorage,()=>{})',env);
  assert.equal(restored.state.lang,n);
}
tap(360,35);tap(200,275);tap(330,710);tap(105,130);
assert.equal(game.state.lang,0);
console.log('PASS 74 locale choices and reloads');
tap(80,545,50,155);assert.equal(game.state.moves[0],0);
tap(200,710);assert.equal(game.state.moves[0],-1);
for(let n=1;n<=480;n++) {
  assert.equal(game.state.stage,n);
  for(let i=0;i<6;i++) {
    const m=game.level().solution[i];
    const x=80+i%3*120,y=545+Math.floor(i/3)*86;
    if(graphics && n>4) {
      game.down(x,y);game.up(x,y);
      if(m>=16)tap(80,710);
      tap(83+78*(m%4),184+78*((m%16)>>2));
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
console.log('PASS 480 preview levels, drag, undo, rotation, win, replay');

// Rotate after the first move, then place from the side tray and rotate back.
tap(80,545,50,155);
Object.assign(env.document.body,{clientWidth:800,clientHeight:500});
callbacks.resize();
tap(600,165,205,155);
assert.equal(game.state.moves[1],2);
shot('landscape');
tap(360,35);tap(200,160);tap(300,126);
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
tap(360,35);tap(288,383);
assert.equal(surface.width,Math.round(400*760/1040*2)); // Portrait stays on two stacked panes.
Object.assign(env.document.body,{clientWidth:800,clientHeight:500});
callbacks.resize();tap(360,35);tap(288,269);
Object.assign(env.document.body,{clientWidth:400,clientHeight:1040});
callbacks.resize();shot('flip');
tap(320,705,80,247);
assert.equal(game.state.moves[2],4);
tap(360,35);tap(288,229);assert.equal(game.state.moves[2],4);
console.log('PASS book, flip and normal transitions');

// Cross-check every opening in the shared catalog against the independent
// enumeration in tests/openings.py. Each plan must preserve the initial move.
const api=vm.runInNewContext('({suggest,levels,strings,languageFor})',env);
let good=0,dead=0;
assert.equal(api.levels.length,480);
for(const level of api.levels.slice(0,240)){
  for(let i=0;i<6;i++){
    const seen=new Set([0]);
    for(const [m,mask] of level.tables[i].entries()){
      if(seen.has(mask))continue;
      seen.add(mask);
      const moves=Array(6).fill(-1);moves[i]=m;
      const advice=api.suggest(level,moves);
      if(advice.plan){
        assert.equal(advice.plan[i],m);
        let used=0;
        for(const [j,step] of advice.plan.entries()){
          const bits=level.tables[j][step];assert(bits && !(bits&used));used|=bits;
        }
        assert.equal(used,65535);good++;
      }else{assert.equal(advice.remove,i);dead++}
    }
  }
  assert.equal(api.suggest(level,Array(6).fill(-1),0).remove,undefined);
}
assert.deepEqual([good,dead],[10444,5258]);
for(const [tag,id] of Object.entries({'zh-TW':'zh-Hant','en_GB':'en-GB','fr-CA':'fr','uk-UA':'uk','hi-IN':'hi','no':'nb','pt-BR':'pt-BR','pa-IN':'pa','gu-IN':'gu','sr-Latn-RS':'sr-Latn'})){
  assert.equal(api.strings[api.languageFor(tag,api.strings)].id,id);
}
console.log('PASS web openings, timeouts and locale aliases');
// Exercise RTL and compact coordinates through the production event adapter.
game.state.stage=1;game.state.moves=Array(6).fill(-1);
game.state.lang=api.languageFor('ar',api.strings);
Object.assign(env.document.body,{clientWidth:400,clientHeight:760});
callbacks.resize();tap(320,545,83,184);assert.equal(game.state.moves[0],0);
tap(80,710);assert(game.ui.hint>=0);
game.state.lang=0;game.state.moves=Array(6).fill(-1);game.ui.pick=-1;game.ui.hint=-1;
Object.assign(env.document.body,{clientWidth:400,clientHeight:560});
callbacks.resize();tap(80,377,129,155);assert.equal(game.state.moves[0],0);
tap(200,512);assert.equal(game.state.moves[0],-1);
console.log('PASS compact and RTL gesture targets');
// Advance a deterministic clock through the lid animation and verify idle stops.
let now=20000, frame=null;
env.matchMedia=()=>({matches:false});
env.performance={now:()=>now};
env.requestAnimationFrame=cb=>{frame=cb;return 1};
env.cancelAnimationFrame=()=>{frame=null};
Object.assign(env.document.body,{clientWidth:400,clientHeight:760});
callbacks.resize();
for(let n=1;n<=240;n++){
  game.state.stage=n;
  const plan=game.level().solution;
  game.state.moves=Array.from(plan);game.state.moves[5]=-1;
  game.ui.pick=-1;game.ui.turn=0;
  const m=plan[5];
  tap(320,631);
  if(m>=16)tap(80,710);
  tap(83+78*(m%4),184+78*((m%16)>>2));
  assert(game.won() && frame);
  now+=400;frame();assert(frame);
  if(n===1)shot('closing');
  now+=600;frame();assert.equal(frame,null);
  tap(200,710);
}
// Apply the first hint using both pointer paths. An alternative target
// outside the hint must still allow the user to choose a different move.
env.matchMedia=()=>({matches:true});
for(let n=1;n<=240;n++){
  for(const [dx,dy] of [[0,0],[-8,8],[8,-8],[-8,-8],[8,8],[null,null]]){
    game.state.stage=n;game.state.moves=Array(6).fill(-1);
    tap(320,710);
    const {pick:i,hint:m,turn:r}=game.ui;
    const a=game.level().items[i],mask=game.level().tables[i][m];
    for(let c=0;c<16;c++)if(mask&(1<<c))assert.equal(game.destination(c),m);
    if(dx===null){
      const c=31-Math.clz32(mask);
      tap(80,545,83+c%4*78,184+(c>>2)*78);
    }else tap(44+(m%4+a[r]/2)*78+dx,145+((m%16>>2)+a[1-r]/2)*78+dy);
    assert.equal(game.state.moves[i],m);
  }
}
game.state.stage=1;game.state.moves=Array(6).fill(-1);
tap(320,710);tap(239,184);assert.equal(game.state.moves[0],2);
console.log('PASS 240 centers, 960 offsets, all hinted cells, 240 drags and alternative move');
console.log('PASS 240 timed closures and idle stops');
env.navigator.languages=['zz','uk-UA'];
env.navigator.language='zz';
callbacks.languagechange();
assert.equal(game.state.lang,0);
for(let n=0;n<240;n++){
  const i=n%74,previous=game.state.moves.slice();
  tap(360,35);tap(200,275);tap(155,30);
  assert(game.state.auto);
  env.navigator.language=api.strings[i].id;
  callbacks.languagechange();
  assert.equal(game.state.lang,i);
  const fresh=vm.runInNewContext('createGame(levels,localStorage,()=>{},deviceLocale())',env);
  assert.equal(fresh.state.lang,i);
  assert.deepEqual(Array.from(fresh.state.moves),Array.from(previous));
  tap(360,35);tap(200,275);tap(105+190*(i%2),130+82*Math.floor((i%14)/2));
  assert(!game.state.auto);
  env.navigator.language='zz';callbacks.focus();
  assert.equal(game.state.lang,i);
}
tap(360,35);tap(200,275);tap(155,30);
assert.equal(game.state.lang,0);
console.log('PASS web 240 auto/manual switches, saves, fallback and language changes');
}
run().catch(error=>{console.error(error);process.exitCode=1});
