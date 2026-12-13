// Capture the unmodified bundled renderer through its real pointer callbacks.
// Canvas surfaces only, not screenshots of Android or the browser chrome.
const fs=require('fs'),vm=require('vm'),{createCanvas}=require('@napi-rs/canvas');
const src=fs.readFileSync('preview/PerfectOrder.html','utf8').split('<script>')[1].split('</script>')[0];
const out='build/audit/';
const canvas=createCanvas(400,760),ctx=canvas.getContext('2d'),callbacks={},cache=new Map();
const surface={style:{},get width(){return canvas.width},get height(){return canvas.height},
 set width(w){canvas.width=w},set height(h){canvas.height=h},getContext:()=>ctx,
 getBoundingClientRect:()=>({width:parseFloat(surface.style.width),height:parseFloat(surface.style.height),left:0,top:0}),
 addEventListener:(name,handler)=>callbacks[name]=handler,setPointerCapture(){}};
const body={clientWidth:400,clientHeight:760};
let clock=0;
const env={navigator:{language:'uk-UA'},getComputedStyle:()=>new Proxy({},{get:()=>'0'}),document:{body,querySelector:()=>surface},
 localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)},window:{devicePixelRatio:1,addEventListener:(k,v)=>callbacks[k]=v},
 cancelAnimationFrame(){},performance:{now:()=>clock},matchMedia:()=>({matches:true})};
async function run(){
if(canvas)env.window.sheets=await Promise.all(['icons','skin','picnic','bench','case','cards'].map(id=>
  require('@napi-rs/canvas').loadImage(fs.readFileSync('art/'+id+'.webp'))));
const {game,paint,strings}=vm.runInNewContext(src+';({game,paint,strings})',env);
const {state:s,ui:u}=game;
tap(359,190);
const log=[];
function shot(name){
 fs.writeFileSync(out+name+'.png',canvas.toBuffer('image/png'));
 log.push([name,canvas.width,canvas.height,s.stage,strings[s.lang].id,...s.moves,u.pick,u.turn,u.note,u.hint]);
}
function point(type,x,y,id=1){callbacks[type]({pointerId:id,clientX:x,clientY:y})}
function tap(x,y,a=x,b=y){point('pointerdown',x,y);point('pointerup',a,b)}
function setup(n=1,lang=0){
 Object.assign(s,{moves:Array(6).fill(-1),stage:n,lang});
 Object.assign(u,{pick:-1,turn:0,drag:null,hint:-1,note:'',page:-1});paint();
}
function resize(w,h){body.clientWidth=w;body.clientHeight=h;callbacks.resize()}
function place(i,m){tap(80+i%3*120,545+86*Math.floor(i/3),83+m%4*78,184+Math.floor(m%16/4)*78)}
shot('01-start');
tap(80,545);shot('02-selection');tap(83,184);shot('03-placed');tap(83,184);shot('04-double');
clock+=500;point('pointerdown',83,184);point('pointercancel',83,480);shot('05-cancel');
setup();place(0,2);shot('06-alternative');tap(320,710);shot('07-hint');
for(let i=1;i<6;i++)place(i,[2,0,4,6,8,14][i]);shot('08-won');tap(4,750);shot('09-corner');
setup();tap(200,40);shot('10-title');tap(100,20);tap(140,20);setup();
tap(80,545);point('pointerdown',80,545);point('pointermove',81,182);shot('11-rotated');point('pointercancel',81,182);shot('12-dragcancel');
setup();place(0,3);shot('13-edge');tap(83,184);shot('14-retry');
setup();point('pointerdown',80,545);point('pointerdown',200,545,2);point('pointerup',230,184,2);point('pointerup',83,184);shot('15-two');
setup();point('pointerdown',80,545);resize(800,500);point('pointerup',80,184);shot('16-rotate');
resize(400,760);setup();tap(360,35);tap(288,383);resize(800,500);shot('17-book');tap(360,35);tap(288,269);resize(400,1040);shot('18-flip');tap(360,35);tap(288,229);resize(400,760);
setup(3);shot('19-sort');setup(4);shot('20-workshop');
setup(5);shot("21-mixed");setup(20);s.moves=Array.from(game.level().solution);paint();shot("22-milestone");setup(1);tap(320,710);tap(122,184);shot("23-center");
// Measure text before Canvas applies maxWidth. One row per locale and stage.
const raw=ctx.fillText.bind(ctx),rows=['locale,stage,min_width_factor,field'];
let min=1,field='';
ctx.fillText=(str,x,y,limit)=>{const k=limit/ctx.measureText(str).width;if(k<min){min=k;field=y}raw(str,x,y,limit)};
for(let n of [1,3,4])for(let i=0;i<strings.length;i++){
 min=1;field='';setup(n,i);rows.push([strings[i].id,n,min.toFixed(4),field].join(','));
 if(n===3)shot('lang-'+strings[i].id);
}
for(const [w,h] of [[320,568],[360,800],[768,1024],[240,320],[844,390]]){
 resize(w,h);setup(3);shot('screen-'+w);
}
fs.writeFileSync(out+'widths.csv',rows.join('\n'));
fs.writeFileSync(out+'events.csv',['frame,width,height,stage,locale,m0,m1,m2,m3,m4,m5,pick,turn,note,hint',...log.map(r=>r.join(','))].join('\n'));
// Repeat controlled gesture sequences once per seed at normal portrait scale.
// Rebuild state for each trial. Counters are reproducibility, not user prevalence.
resize(400,760);
const totals={};
function count(key,flag){totals[key]=(totals[key]||0)+Number(flag)}
for(let n=1;n<=240;n++){
  setup(n);
  const m=game.level().solution[0];
  const x=83+m%4*78,y=184+Math.floor(m%16/4)*78;
  // Direct model selection avoids rendering thousands of intermediate frames.
  function choose(){u.pick=0;u.turn=m>>4}
  choose();game.down(x,y);game.up(x,y);game.down(x,y);game.up(x,y);
  count('second_tap_removes',s.moves[0]===-1);
  clock+=500;game.down(x,y);game.up(10,470);
  count('swipe_removes',s.moves[0]===-1);
  game.down(200,750);game.up(200,750);
  count('below_undo_removes',s.moves[0]===-1);
  s.moves=Array.from(game.level().solution);game.down(4,750);game.up(4,750);
  count('bottom_margin_advances',s.stage===n%240+1);
}
fs.writeFileSync(out+'repeats.json',JSON.stringify(totals,null,2));
console.log(totals);
if(Object.values(totals).some(Boolean))throw Error('Accidental action detected');
}
run().catch(error=>{console.error(error);process.exitCode=1});
