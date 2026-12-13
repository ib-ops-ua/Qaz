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
    box(x,y+6,w,h,17,c===ink?'#112943':'#a8532b');box(x,y,w,h,17,c);
    box(x+2,y+2,w-4,h-6,15,c===ink?'#216077':'#ffffff24');
    box(x+8,y+2,w-16,3,2,'#ffffff50');
  }
  function skin(sx,sy,sw,sh,x,y,w,h){
    if(sheets[1])ctx.drawImage(sheets[1],(400*level.theme+sx)*1.5,sy*1.5,sw*1.5,sh*1.5,x,y,w,h);
  }
  function stamp(id,x,y,d){
    if(sheets[0])ctx.drawImage(sheets[0],id%6*160,Math.floor(id/6)*160,160,160,x-d/2,y-d/2,d,d);
  }
  function piece(i,cx,cy,turn,unit) {
    const a=level.items[i], w=a[turn]*unit-5,h=a[1-turn]*unit-5;
    const x=cx-w/2,y=cy-h/2,r=Math.min(w/3,h/3,14);
    box(x,y+2,w,h,r,'#47283c66');box(x,y,w,h,r,colors[i]);
    box(x+1,y+1,w-2,h-5,r,'#ffffff4a');box(x+4,y+2,w-8,2,1,'#fff9');
    for(let k=1;k<a[turn];k++)box(x+k*unit-3,y+4,1.5,h-8,0,'#70402f44');
    for(let k=1;k<a[1-turn];k++)box(x+4,y+k*unit-3,w-8,1.5,0,'#70402f44');
    const d=Math.min(w+6,h+6,unit*1.48);
    box(cx-d*.35,cy+d*.21,d*.7,d*.2,d*.1,'#51224133');
    stamp(a[3]+15*level.theme,cx,cy-2,d);
    if(a[2]>=0) {
      const tag=unit<60?14:16;
      const tx=unit<60?cx-39:x+tag,ty=unit<60?cy-(compact?15:22):y+tag;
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
  const width=wide?800:400,height=wide?500:compact?560:fold===2?1040:760;
  box(0,0,width,height,0,'#bde6d8');
  skin(0,0,400,460,0,0,width,height);
  for(const x of [5,395]){
    stamp(level.theme?21:30,x,174,50);
    stamp(level.theme?22:31,x,216,44);
    stamp(level.theme?20:30,x,417,40);
  }
  box(69,4,203,57,24,'#fffdf2b0');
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
  if(sheets[1])skin(0,460,400,400,5,111,390,390);
  else box(35,136,330,330,22,'#995b3a');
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
    const tile=mask&(1<<c)?(accent==='#aaffbc'?2:3):Number(s.stage>=3 && c>=8);
    if(sheets[1])skin(tile*100,860,100,100,x+1.5,y+1.5,75,75);
    else box(x+2,y+2,74,74,11,mask&(1<<c)?accent:s.stage<3?'#ffebc7':c<8?'#ffdf99':'#bfe5ee');
    if(s.stage>=3)text(c<8?'▲':'■',x+39,y+39,19,'#835e46');
    else dot(x+39,y+39,3,'#52344a35');
  }
  ctx.restore();
  if(wide) {
    for(let i=0;i<6;i++)dot(540+i*24,405,6,s.moves[i]>=0?ink:"#fffa");
    text(t.remove,600,73,16,ink,364);
  }
  for(let i=0;i<6;i++) {
    ctx.save();

    if(wide)ctx.translate(400,-380);else if(fold===2)ctx.translate(0,160);
    const x=80+(t.rtl?2-i%3:i%3)*120,y=compact?377+Math.floor(i/3)*67:545+Math.floor(i/3)*86,a=level.items[i],m=s.moves[i];
    const half=compact?30:39;
    box(x-56,y-half+3,112,half*2,17,'#15426466');
    box(x-56,y-half,112,half*2,17,i===u.pick?'#174566':m<0?'#fffaf0':'#fff7');
    if(i===u.pick)box(x-53,y-half+3,106,half*2-6,15,'#fff49f');
    if(m<0) {
      const turn=i===u.pick?u.turn:0;
      piece(i,x,y,turn,Math.min(54,103/a[turn],(half*2-7)/a[1-turn]));
    } else {
      stamp(33,x,y,43);
      ctx.restore();ctx.save();boardTransform();
      const turn=m>>4;
      piece(i,44+(m%4+a[turn]/2)*78,145+(((m%16)>>2)+a[1-turn]/2)*78,turn,78);
      if(u.pick<0 && u.hint===m && i===u.conflict)text('×',44+(m%4)*78+18,145+((m%16)>>2)*78+18,24,'#a32c24');
    }
    ctx.restore();
  }
  if(!compact && !wide)for(let i=0;i<6;i++)dot(160+i*16,492,4,s.moves[i]>=0?ink:'#fff9');
  ctx.save();if(wide)ctx.translate(400,-380);else if(fold===2)ctx.translate(0,160);
  if(compact)ctx.translate(0,-200);
  if(done) {
    key(24,687,352,53,ink);text(s.stage===240?t.again:t.next,200,714,21,milk);
    for(let n=0;n<38;n++)box(n*73%396,(n*163+time*.08)%760,7,9,3,colors[n%6]);
  } else {
    [t.rotate,t.undo,t.hint].forEach((str,i)=>{
      const col=t.rtl?2-i:i;
      key(24+col*120,687,112,52,i===2?'#ffce60':ink);
      if(i===2 && sheets[0])stamp(32,80+120*col,scale<.67?713:700,scale<.67?44:30);
      else text(['↻','↶','✦'][i],80+120*col,scale<.67?713:701,scale<.67?32:20,i===2?ink:milk);
      if(scale>=.67)text(str,80+120*col,725,17,i===2?ink:milk,103);
    });
  }
  ctx.restore();
  if(u.drag && u.drag.y>=0 && u.drag.y<500){
    ctx.save();boardTransform();piece(u.pick,u.drag.x,u.drag.y-40,u.turn,35);ctx.restore();
  }
}
