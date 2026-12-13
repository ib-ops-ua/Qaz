// Canvas renderer for the portable build and reproducible offscreen QA frames.
// Coordinates are logical portrait pixels, independent of device pixel ratio.
function render(ctx,game,strings,time=0,wide=false,fold=0,compact=false,scale=1) {
  const {state:s,ui:u}=game, level=game.level(), t=strings[s.lang];
  const ink='#183e46', milk='#fffbeb', done=game.won();
  const colors=['#ffa566','#8bd1f4','#abb0fa','#f8cc54','#76d8af','#fe918b'];
  function box(x,y,w,h,r,color) {
    ctx.fillStyle=color; ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
  }
  function dot(x,y,r,c) {ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();}
  function text(str,x,y,size,c=ink,max=390) {
    ctx.fillStyle=c;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold '+size+'px "DejaVu Sans","Noto Sans CJK JP","Noto Sans Thai","Noto Sans Devanagari","Noto Sans Bengali","Noto Sans Tamil","Noto Sans Telugu","Noto Sans Georgian","Noto Sans Armenian",Arial,sans-serif';if((y===725 || y===43) && ctx.measureText(str).width>max) {
      const fitted=Math.max(14,Math.floor(size*max/ctx.measureText(str).width));
      ctx.font=ctx.font.replace(size+'px',fitted+'px');
    }
    ctx.fillText(str,x,y,max);
  }
  // Balance long prompts across lines before Canvas applies horizontal scaling.
  function prompt(str,color){
    const size=scale<.75?19:16;
    ctx.font='bold '+size+'px "DejaVu Sans","Noto Sans CJK JP","Noto Sans Thai","Noto Sans Devanagari","Noto Sans Bengali","Noto Sans Tamil","Noto Sans Telugu",Arial,sans-serif';
    if(ctx.measureText(str).width<=370)return text(str,200,86,size,color,374);
    const words=str.split(' ');
    let best=[str],width=Infinity;
    for(let i=1;i<words.length;i++){
      const pair=[words.slice(0,i).join(' '),words.slice(i).join(' ')];
      const w=Math.max(...pair.map(line=>ctx.measureText(line).width));
      if(w<width){best=pair;width=w}
    }
    if(best.length===1)return text(str,200,86,size,color,374);
    text(best[0],200,74,size,color,374);
    text(best[1],200,96,size,color,374);
  }
  function key(x,y,w,h,c) {
    box(x,y+5,w,h,17,'#163c46');box(x,y,w,h,17,c);
    box(x+8,y+2,w-16,3,2,'#ffffff50');
  }
  // Food illustrations use layered silhouettes. Workshop tokens have distinct
  // stamped motifs and a metal rim, available in the fallback system font.
  function token(id,x,y,r) {
    ctx.save();ctx.translate(x,y);ctx.scale(r/20,r/20);
    dot(0,2,20,'#42293a28');dot(0,0,20,milk);
    if(level.theme) {
      dot(0,0,17,'#dae1db');
      text(['✂','✎','✦','✿','✚','♣','⚙','⚑','☀','☂','♞','♜','♠','♥','★'][id],0,1,24,ink);
    } else {
      const fruit=['#ea5140','#ffaa27','#e65a77','#9dc946','#765dcc'][id%5];
      if(id<5) {
        dot(-4,2,9,fruit);dot(4,2,9,fruit);
        box(-1,-13,3,9,1,'#754129');ctx.rotate(-.52);box(4,-10,10,6,3,'#469850');
        dot(-6,-6,2,'#ffffffba');
      } else if(id<10) {
        dot(0,0,15,fruit);dot(0,0,12,milk);dot(0,0,11,fruit);
        for(let n=0;n<8;n++){ctx.rotate(Math.PI/4);box(-.7,0,1.4,11,1,milk);}
        dot(0,0,2,milk);
      } else {
        for(const [a,b] of [[0,8],[-6,1],[6,1],[0,-5]]) {
          dot(a,b,6,fruit);dot(a-2,b-2,1.6,'#fff8');
        }
        ctx.rotate(.4);box(-4,-15,13,5,3,'#267c57');
      }
    }
    ctx.restore();
  }
  function piece(i,cx,cy,turn,unit) {
    const a=level.items[i], w=a[turn]*unit-5,h=a[1-turn]*unit-5;
    const x=cx-w/2,y=cy-h/2,r=Math.min(w/3,h/3,14);
    box(x,y+3,w,h,r,'#48262655');box(x,y,w,h,r,colors[i]);
    box(x,y+h-6,w,6,3,'#69263835');box(x+4,y+2,w-8,3,2,'#ffffff88');
    for(let k=1;k<a[turn];k++)box(x+k*unit-3,y+4,1,h-8,0,'#70402f40');
    for(let k=1;k<a[1-turn];k++)box(x+4,y+k*unit-3,w-8,1,0,'#70402f40');
    token(a[3],cx,cy-1,Math.min(24,unit*.38,(Math.min(w,h)-3)/2));
    if(a[2]>=0) {
      const tag=unit<60?14:16;
      const tx=unit<60?cx-39:x+tag,ty=unit<60?cy-22:y+tag;
      dot(tx,ty,tag,ink);text(a[2]?'■':'▲',tx,ty,16,milk);
    }
  }
  if(fold===2)box(0,0,400,1040,0,"#bde6d8");
  if(wide)box(0,0,800,500,0,'#bde6d8');
  ctx.direction=t.rtl?'rtl':'ltr';
  if(u.page>=0) {
    ctx.save();if(compact)ctx.scale(1,560/760);
    box(0,0,400,760,0,'#bde6d8');
    text(t.name,wide?200:180,45,25,ink,280);text('×',wide?754:360,45,32);
    for(let i=0;i<14;i++) {
      const n=u.page*14+i,entry=strings[n],x=wide?100+200*(i%4):105+190*(i%2),y=wide?126+82*(i>>2):130+82*(i>>1)+(fold===2 && i>=8?160:0);
      box(x-90,y-36,180,72,15,n===s.lang?'#ffce60':milk);
      ctx.direction=entry.rtl?'rtl':'ltr';
      text(entry.name,x,y-9,17,ink,166);
      ctx.direction='ltr';text(entry.id,x,y+16,13);
    }
    ctx.save();if(wide)ctx.translate(200,-254);else if(fold===2)ctx.translate(0,160);
    key(16,683,110,54,ink);key(274,683,110,54,ink);
    text('‹',71,709,32,milk);text('›',329,709,32,milk);text((u.page+1)+' / 5',wide?285:200,710,20);
    ctx.restore();ctx.restore();return;
  }
  // Gingham tablecloth, folded handle and double rim.
  box(0,0,400,760,0,level.theme?'#b7cfe4':'#a5d9c9');
  for(let i=0;i<760;i+=40){box(0,i,400,20,0,'#fff2');box(i,0,20,760,0,'#fff2');}
  key(12,13,50,46,ink);text(u.sound?'♫':'×',37,36,22,milk);
  key(331,13,62,46,ink);text(t.lang,362,36,17,milk,55);
  text(t.level.toUpperCase()+'  '+String(s.stage).padStart(2,'0'),170,16,15,ink,206);
  text(t.title[level.theme],170,43,25,ink,206);
  key(280,13,46,46,milk);
  box(290,25,28,22,4,ink);box(293,28,22,16,2,milk);
  if(fold===1)box(303,26,2,19,1,ink);
  if(fold===2)box(291,35,26,2,1,ink);
  prompt(done?(s.stage===240?t.done:t.win):t[u.note || (s.stage<3?'pack':'sort')],u.note?'#93291b':ink);
  function boardTransform(){
    if(compact){ctx.translate(200,110);ctx.scale(.61,.61);ctx.translate(-200,-110)}
  }
  ctx.save();boardTransform();
  box(145,110,110,40,18,'#945132');box(157,119,86,24,10,'#bde6d8');
  box(23,130,354,354,34,'#18464b46');box(23,124,354,354,32,'#874429');
  box(23,120,354,352,32,'#e99150');box(27,123,346,343,28,'#ffd48a');
  box(35,136,330,330,22,'#995b3a');box(39,141,322,321,18,'#683e32');
  for(const x of [78,293]){box(x,119,29,17,5,'#a05c36');dot(x+14,127,4,'#ffe292');}
  const hover=u.drag?game.cell(u.drag.x,u.drag.y):-1;
  let mask=0,accent='#aaffbc';
  if(hover>=0) {
    mask=level.tables[u.pick][hover+16*u.turn];
    if(!mask || s.moves.some((m,i)=>m>=0 && (level.tables[i][m]&mask))) {
      mask=mask || 1<<hover;accent='#ff9282';
    }
  } else if(u.hint>=0) {
    mask=level.tables[u.pick<0?u.conflict:u.pick][u.hint];
  }
  for(let c=0;c<16;c++) {
    const x=44+c%4*78,y=145+(c>>2)*78;
    box(x+2,y+2,74,74,11,mask&(1<<c)?accent:s.stage<3?'#ffebc7':c<8?'#ffdf99':'#bfe5ee');
    if(s.stage>=3)text(c<8?'▲':'■',x+39,y+39,19,'#835e46');
    else dot(x+39,y+39,3,'#d7ad82');
  }
  ctx.restore();
  if(wide) {
    box(400,0,400,500,0,level.theme?'#b7cfe4':'#a5d9c9');
    text(t.remove,600,73,16,ink,364);
  }
  for(let i=0;i<6;i++) {
    ctx.save();
    if(compact){ctx.translate(0,344);ctx.scale(1,.78);ctx.translate(0,-502)}
    if(wide)ctx.translate(400,-380);else if(fold===2)ctx.translate(0,160);
    const x=80+(t.rtl?2-i%3:i%3)*120,y=545+Math.floor(i/3)*86,a=level.items[i],m=s.moves[i];
    box(x-56,y-38,112,78,15,'#20505b36');
    box(x-56,y-40,112,77,15,i===u.pick?ink:'#fff8e9');
    if(m<0) {
      const turn=i===u.pick?u.turn:0;
      piece(i,x,y,turn,Math.min(44,98/a[turn],65/a[1-turn]));
    } else {
      text('✓',x,y,25,'#559887');
      ctx.restore();ctx.save();boardTransform();
      const turn=m>>4;
      piece(i,44+(m%4+a[turn]/2)*78,145+(((m%16)>>2)+a[1-turn]/2)*78,turn,78);
      if(u.pick<0 && u.hint===m && i===u.conflict)text('×',44+(m%4)*78+18,145+((m%16)>>2)*78+18,24,'#a32c24');
    }
    ctx.restore();
  }
  if(!compact)for(let i=0;i<6;i++)dot(160+i*16,492,4,s.moves[i]>=0?ink:'#fff9');
  ctx.save();if(wide)ctx.translate(400,-380);else if(fold===2)ctx.translate(0,160);
  if(compact)ctx.translate(0,-200);
  if(done) {
    key(24,687,352,53,ink);text(s.stage===240?t.again:t.next,200,714,21,milk);
    for(let n=0;n<38;n++)box(n*73%396,(n*163+time*.08)%760,7,9,3,colors[n%6]);
  } else {
    [t.rotate,t.undo,t.hint].forEach((str,i)=>{
      const col=t.rtl?2-i:i;
      key(24+col*120,687,112,52,i===2?'#ffce60':ink);
      text(['↻','↶','✦'][i],80+120*col,scale<.67?713:701,scale<.67?32:20,i===2?ink:milk);
      if(scale>=.67)text(str,80+120*col,725,17,i===2?ink:milk,103);
    });
  }
  ctx.restore();
  if(u.drag && u.drag.y>=0 && u.drag.y<500){
    ctx.save();boardTransform();piece(u.pick,u.drag.x,u.drag.y-40,u.turn,35);ctx.restore();
  }
}
