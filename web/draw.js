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
    ctx.font='bold '+size+'px "GardenArabic","Noto Sans Arabic","DejaVu Sans","Noto Sans CJK JP","Noto Sans Thai","Noto Sans Devanagari","Noto Sans Bengali","Noto Sans Tamil","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Telugu","Noto Sans Georgian","Noto Sans Armenian",Arial,sans-serif';if(size>14 && ctx.measureText(str).width>max) {
      const fitted=Math.max(14,Math.floor(size*max/ctx.measureText(str).width));
      ctx.font=ctx.font.replace(size+'px',fitted+'px');
    }
    ctx.fillText(str,x,y,max);
  }
  // Balance long prompts across lines before Canvas applies horizontal scaling.
  function prompt(str,color){
    const size=scale<.75?19:16;
    ctx.font='bold '+size+'px "GardenArabic","Noto Sans Arabic","DejaVu Sans","Noto Sans CJK JP","Noto Sans Thai","Noto Sans Devanagari","Noto Sans Bengali","Noto Sans Tamil","Noto Sans Gujarati","Noto Sans Gurmukhi","Noto Sans Telugu",Arial,sans-serif';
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
    box(x,y+6,w,h,17,c===ink?'#064f4c':'#a8532b');box(x,y,w,h,17,c);
    box(x+2,y+2,w-4,h-6,15,c===ink?'#008377':'#ffffff24');
    box(x+8,y+2,w-16,3,2,'#ffffff50');
  }
  function skin(sx,sy,sw,sh,x,y,w,h){
    if(sheets[1])ctx.drawImage(sheets[1],(400*level.theme+sx)*1.5,sy*1.5,sw*1.5,sh*1.5,x,y,w,h);
  }
  function stamp(id,x,y,d){
    if(sheets[0])ctx.drawImage(sheets[0],(id-32)*160,0,160,160,x-d/2,y-d/2,d,d);
  }
  // Form and orientation come from the same item as the legal move masks.
  // Tray art is sized independently so even a four-cell pencil remains legible.
  function piece(i,cx,cy,turn,unit,tray=false){
    const a=level.items[i],w=a[turn],h=a[1-turn],id=level.sprites[i];
    const tall=h>w, pick=tray && u.pick===i, placed=unit===78;
    let d=tray?(w===h?(compact?44:60):tall?(compact?48:66):91):unit*Math.max(w,h)*.97;
    const sheet=sheets[2+level.theme];
    if(placed && i===u.land)d*=1+.055*Math.sin(Math.PI*motion);
    if(tray && pick){
      const size=compact?5:6, step=size+1;
      const y=cy+(compact?21:28);
      const xx=tall?cx+29:cx;
      const yy=tall?cy+7:y;
      box(xx-w*step/2-3,yy-h*step/2-3,w*step+6,h*step+6,5,'#fffbeaee');
      for(let r=0;r<h;r++)for(let c=0;c<w;c++)
        box(xx+(c-w/2)*step,yy+(r-h/2)*step,size,size,1.5,ink);
      if(s.stage>=3){
        const tagY=cy-(compact?16:24);
        if(a[2]<0){
          box(cx-55,tagY-10,30,20,8,ink);
          text('\u200e▲■\u200e',cx-40,tagY,12,milk);
        }else{
          dot(cx-43,tagY,12,ink);
          text(a[2]?'■':'▲',cx-43,tagY,14,milk);
        }
        if(!tall && w!==h)d=77;
      }
      if(!tall)cy-=compact?6:8;
      if(w>=3 && h===1)cx+=6;
      if(tall)cx-=6;
      if(pick)cy-=3;
    }
    if(tray&&!pick)d=w===h?(compact?58:77):tall?(compact?59:78):104;
    ctx.save();ctx.translate(cx,cy);
    ctx.rotate((tall?Math.PI/2:0)+(pick && u.spin?(tall?-1:1)*motion*Math.PI/2:0));
    if(sheet){
      ctx.shadowOffsetY=pick?6:3;ctx.shadowBlur=pick?7:4;ctx.shadowColor='#45251170';
      // Widen the illustration only in the tray. Crop transparent padding
      // so an enlarged sprite does not sample a neighbouring cell.
      const ratio=tray && Math.min(w,h)===1 && Math.max(w,h)>=3?
        (Math.max(w,h)===4?(tall?2.7:1.85):(tall?1.45:1.15)):1;
      const band=ratio>1?(Math.max(w,h)===4?54:88):180;
      const height=d*ratio*band/180;
      ctx.drawImage(sheet,id%4*180,Math.floor(id/4)*180+90-band/2,180,band,-d/2,-height/2,d,height);
    }else dot(0,0,10,ink);
    ctx.restore();
  }
  const stacked=fold===3,gap=stacked?80:0;
  const motion=Math.max(0,Math.min(1,(u.until-time)/u.duration||0));
  if(fold===2)box(0,0,400,1040,0,"#bde6d8");
  if(wide)box(0,0,800,500,0,'#bde6d8');
  ctx.direction=t.rtl?'rtl':'ltr';
  if(u.page>=0) {
    ctx.save();if(compact)ctx.scale(1,560/760);
    box(0,0,400,stacked?720:760,0,'#bde6d8');
    const ax=wide?420:12;
    box(ax,8,294,48,15,s.auto?'#ffce60':ink);
    text(t.device+' · '+strings[game.device()].lang,ax+147,32,17,s.auto?ink:milk,278);
    text('×',wide?754:360,45,32);
    for(let i=0;i<14 && u.page*14+i<strings.length;i++) {
      const n=u.page*14+i,entry=strings[n],x=wide?100+200*(i%4):105+190*(i%2),y=wide?126+82*(i>>2):stacked?(i<8?104+68*(i>>1):410+78*((i-8)>>1)):130+82*(i>>1)+(fold===2 && i>=8?160:0);
      box(x-90,y-(stacked?30:36),180,stacked?60:72,15,!s.auto&&n===s.lang?'#ffce60':milk);
      ctx.direction=entry.rtl?'rtl':'ltr';
      text(entry.name,x,y-9,17,ink,166);
      ctx.direction='ltr';text(entry.id,x,y+16,13);
    }
    ctx.save();if(wide)ctx.translate(200,-254);else if(stacked)ctx.translate(0,-50);else if(fold===2)ctx.translate(0,160);
    key(16,683,110,54,ink);key(274,683,110,54,ink);
    text('‹',71,709,32,milk);text('›',329,709,32,milk);text((u.page+1)+' / '+Math.ceil(strings.length/14),wide?415:200,710,20);
    ctx.restore();ctx.restore();return;
  }
  function progress(x,y){
    const step=(s.stage-1)%20+1;
    box(x-160,y-39,320,78,24,'#fffdf3ed');
    text(t.level+'  '+s.stage+'    +5 ★',x,y-16,18,ink,277);
    box(x-132,y+7,202,12,6,'#c0dad1');
    box(x-132,y+7,202*step/20,12,6,'#008377');
    ctx.save();ctx.direction='ltr';text(step+' / 20',x+106,y+13,14);ctx.restore();
  }
  const width=wide?800:400,height=wide?500:compact?560:stacked?720:fold===2?1040:760;
  box(0,0,width,height,0,'#bde6d8');
  skin(0,0,400,460,0,0,width,height);
  // The modal fits a single hinge pane. All day counts and puzzle numbers are LTR.
  const g=s.garden;
  if(u.panel){
    box(0,0,width,height,0,'#10394188');
    ctx.save();ctx.translate(0,panelTop(wide,compact,fold));
    box(9,10,382,399+gap,30,'#125257');box(9,3,382,399+gap,30,'#fff5dc');
    const settings=u.panel==='settings',tree=u.panel==='tree';
    text(settings?t.name:t.daily,171,35,22,ink,298);
    key(332,9,53,46,ink);text('×',359,32,29,milk);
    ctx.direction='ltr';
    if(settings){
      key(36,90,328,72,ink);text(t.device,200,110,18,milk,300);text(t.name,200,141,20,milk,300);
      key(36,186,152,80,g.sound?'#ffce60':ink);text(g.sound?'♫  ✓':'♫  ×',112,225,28,g.sound?ink:milk);
      key(212,186,152,80,ink);box(265,206,46,36,6,milk);box(269,210,38,28,3,ink);
      if(fold<2)box(286,210,4,28,1,milk);else box(269,222,38,4,1,milk);
      text('↻',331,224,22,milk);text('★ '+g.stars,200,297,22);
      for(let j=0;j<6;j++){
        const x=65+j*54,goal=50*(j+1);
        dot(x,351+gap,25,'#ffe0a0');
        if(g.stars>=goal&&sheets[2])ctx.drawImage(sheets[2],j%4*180,Math.floor(j/4)*180,180,180,x-22,329+gap,44,44);
        else text(String(goal),x,351+gap,15);
      }
    }else{
      box(25,68,350,244,24,'#b6e8e5');
      dot(303,121,32,'#fff4ac');
      for(const [x,y,r] of [[61,112,14],[78,106,20],[96,114,12],[331,161,12],[351,161,16]])dot(x,y,r,'#fffef1b0');
      box(25,261,350,51,22,'#a3d88c');
      if(tree){
        const age=g.growth,phase=u.intro&&u.until>time?Math.max(0,Math.min(1,(time-u.born)/1450)):1;
        const a=age===1?Math.max(0,(phase-.64)/.36):age-1+phase;
        const h=22+Math.min(a,30)*2.37+Math.max(0,a-30)*.65;
        function branch(x,y,X,Y,r,col){
          ctx.beginPath();ctx.strokeStyle=col;ctx.lineWidth=r;ctx.lineCap='round';ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();
        }
        if(age===1&&phase<.66)dot(200,91+phase*phase*345,7,'#995533');
        if(a>0){
          const sprout=244-h;
          for(const sign of [-1,1]){
            ctx.save();ctx.translate(200+sign*7,sprout);ctx.rotate(sign*-.55);
            box(-10,-5,20,10,5,sign===1?'#419835':'#76b932');
            box(-7,-1,14,2,1,'#d6e96f');ctx.restore();
          }
          const bark=a<31?'#43813e':'#934b29';
          branch(200,244,200,244-h,3+Math.max(0,a-30)*.21,bark);
          for(let j=0;j<Math.min(30,Math.ceil(a/3));j++){
            const f=Math.min(1,a/3-j),angle=j*2.4,span=Math.min(94,13+a*.94);
            const x=200+Math.sin(angle)*span*(.55+j%4*.15),y=244-h*(.53+.47*((j*7)%13)/12);
            branch(200,y+13,x,y,2+Math.min(4,a/18),bark);
            const r=(8+Math.min(a,60)*.21)*f;
            dot(x,y,r,['#207956','#48a850','#86be3b'][j%3]);dot(x-3,y-3,r*.55,'#e5ff9d55');
          }
          // One new bright bud per day in the final phase.
          for(let j=0;j<Math.floor(a)-60;j++){
            const k=j%20,x=200+Math.sin(k*2.4)*spanFor(a,k)+(j>=20?8:-4);
            const y=244-h*(.53+.47*((k*7)%13)/12)+(j>=20?6:-6);
            dot(x,y,5,j%2?'#ff7050':'#ffd35b');dot(x-1,y-1,2,milk);
          }
        }
        function spanFor(age,j){return Math.min(94,13+age*.94)*(.55+j%4*.15)}
        // A brief watering arc makes even the small changes between two days visible.
        if(age>1&&phase<1)for(let i=0;i<7;i++){
          const f=(phase*2+i*.13)%1;
          dot(124+i*6+f*40,95+f*135,3,'#319bcf');
        }
        for(let i=0;i<Math.min(g.trees,3);i++){
          const x=51+26*i;
          box(x-3,223,6,41,2,'#a34722');
          dot(x,221,16,'#338558');dot(x+3,214,12,'#8fc84d');dot(x+5,220,4,'#ff7656');
        }
        if(age===99){
          for(let j=0;j<8;j++)dot(200+10*Math.cos(j*Math.PI/4),104+10*Math.sin(j*Math.PI/4),7,'#fff4d3');
          dot(200,104,8,'#fc9e1b');
        }
        box(171,240,58,39,10,'#c95c35');box(165,236,70,13,6,'#f89454');text('♥',200,262,18,milk);
        box(34,76,103,32,16,ink);text(age+' / 99',85,92,17,milk);
        text('★ '+g.stars,90,286,20,ink,115);text('+'+(10+5*((g.visits-1)%7)),200,294,17);
        text('♛ '+g.best,308,286,18);if(g.trees)text('× '+g.trees,79,188,16);
        key(26,330+gap,214,58,'#ffce60');text('▶',49,359+gap,19);
        text(t.level+' '+s.stage,146,359+gap,21,ink,166);
        key(252,330+gap,122,58,ink);text(g.bolts===6?'✓ 6/6':'⚙ +15 ★',313,359+gap,18,milk,110);
      }else{
        box(46,104,308,191,28,'#944629');box(46,97,308,191,28,'#dd7441');
        box(53,103,294,176,24,'#faab5b');
        const order=boltOrder(g.day);
        order.forEach((n,i)=>{
          const x=100+i%3*100,y=152+Math.floor(i/3)*98;
          dot(x,y,35,'#793e2d');dot(x,y,26,'#532f28');
          const turn=i===u.twist&&u.until>time?Math.max(0,(u.until-time)/460):0;
          if(n<=g.bolts&&!turn){text('✓',x,y,27,milk);return}
          ctx.save();ctx.translate(x,y-(turn?20*(1-turn):0));ctx.rotate(turn*6.28);
          dot(0,0,36,'#42596b');dot(0,-4,34,n===g.bolts+1?'#ffdb57':'#d5f0f2');
          ctx.beginPath();
          for(let j=0;j<6;j++)ctx.lineTo(28*Math.cos(j*Math.PI/3),-4+28*Math.sin(j*Math.PI/3));
          ctx.closePath();ctx.fillStyle='#ffffff85';ctx.fill();ctx.strokeStyle='#42667d';ctx.lineWidth=2;ctx.stroke();
          for(const sign of [-1,1])box(sign*20-3,-6,6,4,2,ink);
          text(String(n),0,-3,28);ctx.restore();
        });
        text(g.bolts===6?'✓ +15 ★':'1 → 6',200,82,20);
        key(26,330+gap,348,58,ink);text('♣   '+g.growth+' / 99     ★ '+g.stars,200,359+gap,21,milk,315);
      }
    }
    ctx.restore();return;
  }
  box(7,63,386,46,18,'#fffdf2bb');
  box(97,4,212,55,24,'#fffdf2cc');
  key(7,7,85,48,'#ffce60');text('★ '+g.stars,49,31,18,ink,76);
  key(315,7,78,48,ink);text('⚙ '+t.lang,354,31,17,milk,68);
  text(t.level+'  '+s.stage,202,17,15,ink,192);
  text(t.title[level.theme],202,41,24,ink,192);
  prompt(u.hint>=0 && u.pick>=0 && !u.note?t.hint+'  ↓':done?(s.stage===480?t.done:t.win):t[u.note || (s.stage<3?'pack':level.items.some(a=>a[2]===-1)?'mixed':'sort')],u.note?'#93291b':ink);
  function boardTransform(){
    if(compact||stacked){ctx.translate(200,110);ctx.scale(.61,.61);ctx.translate(-200,-110)}
  }
  ctx.save();boardTransform();
  if(!level.theme && sheets[4]){
    box(18,126,364,365,33,'#64362640');
    ctx.drawImage(sheets[4],13,110,374,390);
  }else if(sheets[1])skin(0,460,400,400,5,111,390,390);
  else box(35,136,330,330,22,'#995b3a');
  const hover=u.drag?game.cell(u.drag.x,u.drag.y):-1;
  let mask=0,accent='#aaffbc';
  if(hover>=0) {
    mask=level.tables[u.pick][game.destination(hover)];
    if(!mask || s.moves.some((m,i)=>m>=0 && (level.tables[i][m]&mask))) {
      mask=mask || 1<<hover;accent='#ff9282';
    }
  } else if(u.hint>=0) {
    mask=level.tables[u.pick<0?u.conflict:u.pick][u.hint];
  }
  if(level.theme)box(44,145,312,312,9,'#e3eef7');
  if(s.stage>=3)box(44,301,312,156,8,'#81d9e777');
  ctx.strokeStyle='#75533273';ctx.lineWidth=1.4;ctx.setLineDash([5,4]);
  ctx.beginPath();
  for(let i=1;i<4;i++){
    ctx.moveTo(44+78*i,145);ctx.lineTo(44+78*i,457);
    ctx.moveTo(44,145+78*i);ctx.lineTo(356,145+78*i);
  }
  ctx.stroke();
  const occupied=s.moves.reduce((bits,m,i)=>m<0?bits:bits|level.tables[i][m],0);
  for(let c=0;c<16;c++){
    const x=44+c%4*78,y=145+(c>>2)*78;
    box(x+2,y+2,74,74,10,'#53331418');
    box(x+4,y+5,70,70,9,'#fffbe754');
    box(x+9,y+70,60,3,2,'#ffffff75');
    if(mask&(1<<c)){
      box(x+1,y+1,76,76,8,accent==='#aaffbc'?'#53efd9ad':'#ff735eaa');
      ctx.strokeStyle=accent==='#aaffbc'?'#087967':'#a52921';ctx.stroke();
    }
    if(s.stage>=3 && (u.pick>=0||!(~occupied & ((1<<c)-1) & (c<8?255:65280))) && !(occupied&(1<<c)))text(c<8?'▲':'■',x+39,y+39,19,'#665343');
  }
  // Show an anchor on the first board. This is not an automatic hint.
  if(s.stage===1 && !occupied && u.pick>=0 && !mask && !u.drag && !u.note){
    dot(83,184,14,'#097763');text('↖',83,184,18,milk);
    text('☝',96,210+5*Math.sin(motion*6.28),34,ink);
  }
  ctx.restore();
  if(wide && !done) {
    for(let i=0;i<6;i++)dot(540+i*24,405,6,s.moves[i]>=0?ink:"#fffa");
    if(occupied)text(t.remove,600,73,16,ink,364);
    else text('★ '+g.stars,600,73,24);
  }
  for(let i=0;i<6;i++) {
    ctx.save();

    if(wide)ctx.translate(400,-380);else if(stacked)ctx.translate(0,-80);else if(fold===2)ctx.translate(0,160);
    const x=80+(t.rtl?2-i%3:i%3)*120,y=compact?377+Math.floor(i/3)*67:545+Math.floor(i/3)*86,a=level.items[i],m=s.moves[i];
    const half=compact?30:39;
    if(i===u.pick){
      box(x-56,y-half,112,half*2,20,'#00776a');
      box(x-53,y-half+3,106,half*2-6,18,'#ffffdb');
    }
    if(m<0){
      piece(i,x,y,i===u.pick?u.turn:0,0,true);
    }else{
      if(!done){dot(x,y,15,'#fffced88');text('✓',x,y,19,'#186b5c');}
      ctx.restore();ctx.save();boardTransform();
      const turn=m>>4;
      piece(i,44+(m%4+a[turn]/2)*78,145+(((m%16)>>2)+a[1-turn]/2)*78,turn,78);
      if(u.pick<0 && u.hint===m && i===u.conflict)text('×',44+(m%4)*78+18,145+((m%16)>>2)*78+18,24,'#a32c24');
    }
    ctx.restore();
  }
  if(!compact && !stacked && !wide && !done){
    ctx.save();ctx.direction='ltr';
    box(170,479,60,23,11,milk);text((6-s.moves.filter(m=>m<0).length)+' / 6',200,491,14);ctx.restore();
  }
  if(done){
    ctx.save();boardTransform();
    const close=Math.max(0,Math.min(1,(.74-motion)*2.7));
    if(close>0){
      box(40,140,320,322*close,17,level.theme?'#265893':'#c74a24');
      box(47,146,306,310*close,14,level.theme?'#457ac9':'#ed7144');
      if(close>.96){
        box(53,185,294,156,9,milk);
        if(sheets[5])ctx.drawImage(sheets[5],0,level.theme*280+2,560,276,59,191,282,144);
        // Each completed milestone furnishes a permanent spot in this chapter.
        const step=(s.stage-1)%20+1;
        box(54,354,292,54,14,'#fff6dc');
        [1,3,5,10,15,20].forEach((goal,j)=>{
          const x=80+j*48, id=[0,2,9,8,14,15][j];
          if(step>=goal && sheets[2+level.theme])
            ctx.drawImage(sheets[2+level.theme],id%4*180,Math.floor(id/4)*180,180,180,x-22,359,44,44);
          else text(String(goal),x,381,14,ink);
        });
      }
    }
    ctx.restore();
  }
  ctx.save();if(wide)ctx.translate(400,-380);else if(stacked)ctx.translate(0,-80);else if(fold===2)ctx.translate(0,160);
  const buttonY=compact?680:687,buttonH=compact?72:u.tallActions?64:52;
  if(compact)ctx.translate(0,-200);
  if(done) {
    progress(200,compact?608:586);
    key(24,buttonY,352,buttonH,ink);text(s.stage===480?t.again:t.next,200,714,21,milk);
    if(motion)for(let n=0;n<38;n++)box(n*73%396,(n*163+(1-motion)*350)%675,7,9,3,colors[n%6]);
  } else {
    [t.rotate,t.undo,t.hint].forEach((str,i)=>{
      const col=t.rtl?2-i:i;
      key(24+col*120,buttonY,112,buttonH,i===2?'#ffce60':ink);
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
