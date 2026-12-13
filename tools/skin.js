// Bake gradients, shadows and stitching once. Each theme gets a 400-unit
// column: background, case, then four inset cell variations. No baked labels.
const {createCanvas}=require('@napi-rs/canvas'),fs=require('fs');
const sheet=createCanvas(1200,1440),g=sheet.getContext('2d');
g.scale(1.5,1.5);
function rect(x,y,w,h,r,...palette){
  const fill=g.createLinearGradient(0,y,0,y+h);
  palette.forEach((c,i)=>fill.addColorStop(i/Math.max(1,palette.length-1),c));
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
}
function shadow(blur,y,color='#09285355'){
  g.shadowBlur=blur;g.shadowOffsetY=y;g.shadowColor=color;
}
for(const shop of [false,true]){
  g.save();g.translate(shop?400:0,0);
  rect(0,0,400,460,0,...(shop?['#e4f2ff','#9ec3ef','#758bd1']:['#fef2cd','#a7e1cf','#60c9bd']));
  g.save();g.clip();
  g.translate(200,230);g.rotate(shop?-.55:-.08);
  for(let n=-360;n<365;n+=36){
    rect(n,-360,shop?2:17,720,0,'#ffffff40');
    rect(-360,n,720,shop?2:17,0,'#ffffff40');
  }
  g.restore();
  g.translate(0,460);
  const edge=shop?'#263774':'#913b26',rim=shop?'#557cca':'#ef6a31';
  shadow(12,9);
  rect(16,21,368,363,37,edge);shadow(0,0,'transparent');
  rect(16,15,368,363,37,rim,edge);
  rect(16,11,368,363,37,shop?'#efffff':'#fff2a3',rim);
  rect(19,15,362,355,34,...(shop?['#accfff','#6192e2','#4b6ac0']:['#ffbc50','#ff9242','#ff8342']));
  rect(29,26,342,340,27,edge,shop?'#aadeff':'#ffcd78');
  rect(33,30,334,332,23,shop?'#182d57':'#682d27',shop?'#5679a8':'#ae6444');
  g.beginPath();g.roundRect(24,21,352,346,30);g.setLineDash([4,5]);
  g.lineWidth=1.5;g.strokeStyle='#ffffff85';g.stroke();
  for(const x of [72,293]){
    shadow(3,2);rect(x,9,35,18,5,edge);shadow(0,0,'transparent');
    rect(x,6,35,18,5,shop?'#ffffff':'#ffe895',shop?'#78addf':'#d37620');
    rect(x+12,10,11,11,6,edge);rect(x+14,11,7,7,4,'#ffffea','#ffb444');
  }
  g.translate(0,400);
  const cells=[shop?['#9eb6d4','#d8e9ff','#bed6f3']:['#d6a473','#ffedcc','#ffdcac'],
    ['#72b2c8','#d6f8ff','#aaddf4'],['#31b78a','#a6ffba','#50eb94'],['#d04854','#ffc1b4','#ff7c67']];
  cells.forEach(([a,b,c],i)=>{
    const x=i*100;
    rect(x,0,100,100,16,a,c);
    rect(x,5,100,95,16,b,c);
    rect(x+8,96,84,2,1,'#ffffff85');
  });
  g.restore();
}
fs.writeFileSync('art/skin.webp',sheet.toBuffer('image/webp',91));
