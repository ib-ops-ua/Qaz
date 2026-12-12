// Run the bundled browser script with a real Canvas backend when available.
// The pointer harness also works in CI without a native graphics dependency.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const html=fs.readFileSync('build/PerfectOrder.html','utf8');
const graphics=process.argv.includes('--frames');
const canvas=graphics?require('@napi-rs/canvas').createCanvas(800,1520):null;
const callbacks={},cache=new Map();
const surface={getContext:()=>canvas?canvas.getContext('2d'):new Proxy({},{get:()=>()=>{}}),
  getBoundingClientRect:()=>({width:400,height:760,left:0,top:0}),setPointerCapture(){},
  addEventListener:(k,v)=>callbacks[k]=v};
const env={document:{querySelector:()=>surface},localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)},
  window:{},cancelAnimationFrame(){},performance,matchMedia:()=>({matches:true})};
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
