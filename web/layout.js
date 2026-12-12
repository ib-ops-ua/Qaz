// Fit in the safe rectangle. Landscape retains board coordinates and moves
// the tray from y=502 to y=122. Menus use four columns in landscape.
function layout(w,h,dpr=1,low=false,fold=0) {
  const wide=fold===1 || (!fold && w/h>=1.18), width=wide?800:400, height=wide?500:fold===2?1040:760;
  const scale=Math.min(w/width,h/height);
  const density=Math.min(low?1:2,Math.max(.5,scale*dpr));
  return {wide,width,height,scale,density};
}
function logical(x,y,wide,menu,fold=0) {
  if(fold===2) {
    const split=menu?418:502;
    if(y>=split && y<split+160)return [-1,88];
    if(y>=split+160)y-=160;
  }
  if(!wide)return [x,y];
  if(!menu)return x>=400?[x-400,Math.max(501,y+380)]:[x,y];
  if(y<85)return [0,0];
  if(y>=420)return [x/2,710];
  const i=Math.floor((y-85)/82)*4+Math.floor(x/200);
  return i<14 && y<413?[105+190*(i%2),130+82*(i>>1)]:[0,88];
}
