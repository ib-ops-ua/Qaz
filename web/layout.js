// Compact portrait reserves the full width for controls. Only the board shrinks.
// These transforms are inverted on input so visual margins never select a cell.
function panelTop(wide,compact,fold){return wide?44:fold>=2?4:compact?70:158}
function layout(w,h,dpr=1,low=false,fold=0) {
  // Derive a hinge axis on every resize, keeping the manual preference intact.
  const wide=fold?w>=h:w/h>=1.18;
  const mode=!fold?0:wide?1:h/w<1.64?3:2;
  const compact=!fold && !wide && h/w<1.64;
  const width=wide?800:400, height=wide?500:mode===2?1040:mode===3?720:compact?560:760;
  const scale=Math.min(w/width,h/height);
  const density=Math.min(low?1:2,Math.max(.5,scale*dpr));
  return {mode,wide,compact,width,height,scale,density};
}
function logical(x,y,wide,menu,fold=0,compact=false) {
  const miss=[-1,-1];
  if(fold===3){
    if(menu){
      if(y<70)return [x,y];
      if(y>=620)return [x,y+50];
      for(let row=0;row<7;row++){
        const mid=row<4?104+68*row:410+78*(row-4);
        if(Math.abs(y-mid)<30)return [x,130+82*row];
      }
      return miss;
    }
    if(y>=422)return [x,y+80];
    if(y>=348)return miss;
    if(y>=110)return [200+(x-200)/.61,110+(y-110)/.61];
  }
  if(compact) {
    if(menu)y*=760/560;
    else if(y>=480)y=687+(y-480)*52/72;
    else if(y>=344)y=502+(y-344)/.78;
    else if(y>=110){x=200+(x-200)/.61;y=110+(y-110)/.61}
  }
  if(fold===2) {
    const split=menu?418:502;
    if(y>=split && y<split+160)return miss;
    if(y>=split+160)y-=160;
  }
  if(!wide)return [x,y];
  if(!menu)return x>=400?(y<122?miss:[x-400,y+380]):[x,y];
  if(y<85)return [x<720?x-408:x-394,y];
  if(y>=420)return [x-200,y+254];
  const i=Math.floor((y-85)/82)*4+Math.floor(x/200);
  if(i>=14 || y>=413 || Math.abs(x%200-100)>90 || Math.abs((y-85)%82-41)>36)return miss;
  return [105+190*(i%2),130+82*(i>>1)];
}

// Preserve the v1 numeric locale order. Explicit overrides win on restore.
function languageFor(tag,catalog,fallback=1){
  const parts=tag.toLowerCase().replaceAll('_','-').split('-');
  let code=parts[0];
  if(code==='zh')code=parts.includes('hant')||(!parts.includes('hans')&&parts.some(v=>['tw','hk','mo'].includes(v)))?'zh-hant':'zh-hans';
  if(code==='en')code=parts.includes('gb')||parts.includes('uk')?'en-gb':'en-us';
  if(code==='pt'&&parts.includes('br'))code='pt-br';
  if(code==='pa'&&(parts.includes('arab')||(parts.includes('pk')&&!parts.includes('guru'))))return fallback;
  if(code==='sr'&&parts.includes('latn'))code='sr-latn';
  else if(code==='sr'&&parts.includes('me'))code='cnr';
  code=({no:'nb',iw:'he',in:'id',tl:'fil',pt:'pt-pt'})[code]||code;
  const index=catalog.findIndex(t=>t.id.toLowerCase()===code);
  return index<0?fallback:index;
}
