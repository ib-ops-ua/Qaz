// Capture the unmodified bundled renderer through its real pointer callbacks.
// Canvas surfaces only, not screenshots of Android or the browser chrome.
const fs=require('fs'),vm=require('vm'),{createCanvas}=require('@napi-rs/canvas');
const src=fs.readFileSync('build/PerfectOrder.html','utf8').split('<script>')[1].split('</script>')[0];
const out='build/i18n/';
fs.mkdirSync(out,{recursive:true});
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
const raw=ctx.fillText.bind(ctx),bad=[];
let layout;
ctx.fillText=(str,x,y,max)=>{
 let width=ctx.measureText(str).width;
 if(width>max+1)bad.push([layout,strings[s.lang].id,str,Math.round(width),max]);
 raw(str,x,y,max)
};
for(const [w,h] of [[400,760],[240,320],[844,390],[768,1024],[400,1040]]){
 resize(w,h);layout=w+'x'+h;
 if(h===1040){resize(400,760);setup();tap(360,35);tap(288,383);resize(800,500);tap(360,35);tap(288,269);resize(w,h)}
 for(const [i,t] of strings.entries()){
  env.navigator.language=t.id;callbacks.languagechange();
  if(s.lang!==i)throw Error(t.id);
  for(const stage of [1,3,5,20]){
   setup(stage,i);
   if(stage===20){s.moves=Array.from(game.level().solution);paint()}
   if(w===400&&h===760&&stage===5)shot(t.id);
  }
  u.page=Math.floor(i/14);paint();
  if(['ar','uk','hi','zh-Hant'].includes(t.id))shot(layout+'-'+t.id);
  u.page=-1;
 }
}
console.log(bad.length,JSON.stringify(bad.slice(0,12)));
fs.writeFileSync(out+'bad.json',JSON.stringify(bad));
}
run().catch(e=>{console.error(e);process.exitCode=1});
