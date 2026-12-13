// Offline preview controller. Geometry comes from Godot's exported legal moves.
// Storing indexes alone prevents a saved profile from replacing the puzzle.
function createGame(levels, storage, tone, lang=0) {
  const empty = () => Array(6).fill(-1);
  let state = {catalog:21,auto:true,stage:1, moves:empty(), lang, rev:0};
  const ui = {page:-1,pick:-1, turn:0, hint:-1, note:'', drag:null, sound:true};
  const history = [];
  const pages=Math.ceil(strings.length/14);
  // Old indices refer to the original geometry even if they happen to
  // fit the new board. Keep the old stage until the player advances.
  const original=new Map();
  function puzzle(s){
    if(s.catalog===21)return levels[s.stage-1];
    if(!original.has(s.stage)){
      const items=legacyItems[s.stage-1];
      const families={11:[0,1,2,3],21:[4,5,6,7],22:[8,9],31:[10,11],41:[12,13],32:[14,15]},counts={};
      const sprites=items.map(([w,h])=>{
        const k=10*Math.max(w,h)+Math.min(w,h),pool=families[k];
        counts[k]=(counts[k]||0)+1;
        return pool[(s.stage+counts[k]-2)%pool.length];
      });
      original.set(s.stage,{stage:s.stage,theme:levels[s.stage-1].theme,items,sprites,tables:items.map(a=>masks[a.slice(0,3)])});
    }
    return original.get(s.stage);
  }
  function occupancy(s) {
    if (s.catalog!==21 && !legacyItems[s.stage-1])return -1;
    if (!Number.isInteger(s.stage) || !levels[s.stage-1] ||
        !Array.isArray(s.moves) || s.moves.length!==6) return -1;
    let used=0;
    for (const [i,m] of s.moves.entries()) {
      if (m===-1) continue;
      const mask=puzzle(s).tables[i][m];
      if (!Number.isInteger(m) || !mask || (mask & used)) return -1;
      used |= mask;
    }
    return used;
  }
  // Compare the exact saved generation, including ties from an older tab.
  function newest(){
    let best=null;
    for(let i=0;i<2;i++){
      const raw=storage.getItem('picnic-v1-'+i);
      if(!raw)continue;
      let s;
      try {s=JSON.parse(raw)} catch {continue}
      if(s && Number.isSafeInteger(s.rev) && s.rev>(best?.s.rev||0) &&
         (s.garden===undefined||validGarden(s.garden)) && Number.isInteger(s.lang) &&
         s.lang>=0 && s.lang<strings.length && (s.catalog===undefined||s.catalog===21) &&
         occupancy(s)>=0)best={s,raw};
    }
    return best;
  }
  function restoreUndo(s){
    const prev=s.undo;
    history.length=0;
    if(!Array.isArray(prev)||occupancy(s)===65535)return;
    const bits=occupancy({...s,moves:prev});
    const changes=prev.filter((m,i)=>m!==s.moves[i]);
    if(bits>=0&&bits<65535&&changes.length===1&&prev.every((m,i)=>m===s.moves[i]||m===-1||s.moves[i]===-1))
      history.push(prev.slice());
  }
  let base=null,pending=0,epoch=0;
  try{
    const record=newest();
    if(record){state=record.s;base=record.raw;restoreUndo(state)}
  }catch{ui.note='error'}
  // Old profiles cannot distinguish a prior manual selection. Respect it.
  state.auto=state.auto===true;
  if(state.auto)state.lang=lang;
  function syncLanguage(index){
    lang=index;
    if(state.auto && state.lang!==index){
      cancel();
      state.lang=index;
      if(ui.page>=0)ui.page=Math.floor(index/14);
    }
  }
  state.garden??=newGarden();
  const g=state.garden;
  ui.sound=g.sound;ui.panel='';
  function refresh(day=today()){
    reconcile();
    if(!visit(g,day))return false;
    cancel();ui.page=-1;ui.panel='tree';ui.intro=true;
    save();return true;
  }
  const level=()=>puzzle(state);
  const won=()=>occupancy(state)===65535;
  // A remote move invalidates any drag that started on the previous board.
  function adopt(record){
    cancel();clear();
    const s=record.s;
    Object.assign(g,s.garden||newGarden());
    Object.assign(state,s,{catalog:s.catalog,auto:s.auto===true,lang:s.auto===true?lang:s.lang,garden:g,undo:s.undo});
    ui.sound=g.sound;
    if(ui.page>=0)ui.page=Math.floor(state.lang/14);
    recent=-1;ui.until=0;ui.twist=-1;
    restoreUndo(state);base=record.raw;
  }
  function reconcile(){
    if(pending)return false;
    try{
      const record=newest();
      if(record && record.raw!==base && record.s.rev>=(base?JSON.parse(base).rev:0)){
        adopt(record);return true;
      }
    }catch{ui.note='error'}
    return false;
  }
  function save(){
    const ticket=epoch,rev=state.rev+1;
    state.undo=!won()&&history.length?history[history.length-1].slice():undefined;
    const raw=JSON.stringify({...state,rev});
    state.rev=rev;
    const commit=()=>{
      if(ticket!==epoch)return;
      const latest=newest();
      if(latest && latest.raw!==base && latest.s.rev>=(base?JSON.parse(base).rev:0)){
        // Never replay a stale board on top of another tab's progress.
        epoch++;adopt(latest);ui.note='error';return;
      }
      storage.setItem('picnic-v1-'+(rev%2),raw);
      base=raw;
    };
    const failed=()=>{epoch++;ui.note='error'};
    if(storage.serialize){
      pending++;
      storage.serialize(commit).catch(failed).finally(()=>{
        pending--;if(!pending){reconcile();storage.repaint()}
      });
    }else{
      try{commit()}catch{failed()}
    }
  }
  function clear() {
    Object.assign(ui,{pick:-1,turn:0,hint:-1,drag:null,note:''});
  }
  function place(i,m) {
    const moves=state.moves.slice();
    moves[i]=m;
    if (occupancy({...state,moves})<0) { ui.note='bad'; return; }
    history.push(state.moves);
    state.moves=moves;
    recent=m<0?-1:i; protectedUntil=performance.now()+350;
    clear();
    if(won())g.stars+=5;
    save();
    if (ui.sound) tone(won()?880:m<0?330:590);
  }
  // First empty cell is the anchor. A tap on a packed item returns it to the tray.
  function cell(x,y) {
    return x>=44 && x<356 && y>=145 && y<457 ?
      Math.floor((x-44)/78)+4*Math.floor((y-145)/78) : -1;
  }
  // Resolve only painted targets. Pressing a gap, heading or empty tray is inert.
  let press=null,recent=-1,protectedUntil=0,closeUntil=0;
  function target(x,y){
    const inside=(l,t,w,h)=>x>=l&&x<l+w&&y>=t&&y<t+h;
    if(ui.panel){
      if(inside(332,8,56,55))return 'back';
      if(ui.panel==='settings'){
        if(inside(36,90,328,72))return 'locale';
        if(inside(36,186,152,80))return 'sound';
        if(inside(212,186,152,80))return 'fold';
      }else{
        if(ui.panel==='tree'){
          if(inside(26,330,214,58))return 'resume';
          if(inside(252,330,122,58))return 'switch';
        }else if(inside(26,330,348,58))return 'switch';
        if(ui.panel==='bolts')for(let i=0;i<6;i++)
          if(Math.hypot(x-100-i%3*100,y-152-Math.floor(i/3)*98)<41)return 'bolt'+i;
      }
      return '';
    }
    if(ui.page>=0){
      if(inside(12,8,294,48))return 'device';
      if(inside(336,20,48,50))return 'close';
      if(inside(16,683,110,54))return 'prev';
      if(inside(274,683,110,54))return 'next';
      for(let i=0;i<14 && ui.page*14+i<strings.length;i++)if(inside(15+190*(i%2),94+82*(i>>1),180,72))return 'lang'+i;
      return '';
    }
    if(inside(315,7,78,50))return performance.now()<closeUntil?'':'settings';
    if(inside(7,7,85,50))return 'tree';
    if(won())return inside(24,687,352,ui.tallActions?64:52)?'advance':'';
    const c=cell(x,y);
    if(c>=0)return 'cell'+c;
    for(let i=0;i<6;i++)if(state.moves[i]<0&&inside(24+120*(i%3),505+86*Math.floor(i/3),112,77))return 'tray'+i;
    for(let i=0;i<3;i++)if(inside(24+120*i,687,112,ui.tallActions?64:52))return ['rotate','undo','hint'][i];
    return '';
  }
  // Hit every square of an active placement hint. Removal advice has
  // no selected piece and must never be converted into a new placement.
  function destination(c){
    if(c>=0 && ui.pick>=0 && ui.hint>=0 && (ui.hint>>4)===ui.turn &&
        (level().tables[ui.pick][ui.hint]&(1<<c)))return ui.hint;
    return c+16*ui.turn;
  }
  function down(x,y){
    if(reconcile() && !ui.panel && ui.page<0 && y>=100)return;
    const key=target(x,y);
    press={key,before:{...ui},x,y};
    if(key.startsWith('tray')){
      const i=Number(key.slice(4));
      if(ui.pick!==i)clear();
      ui.pick=i;ui.drag={x,y};
    }
  }
  function cancel(){
    if(press)Object.assign(ui,press.before);
    press=null;ui.drag=null;
  }
  function move(x,y){
    if(!press)return;
    if(ui.drag)ui.drag={x,y};
    else if(Math.hypot(x-press.x,y-press.y)>16)cancel();
  }
  // Commit taps on release only. Only tray drags may end on a different target.
  function up(x,y){
    if(reconcile())return;
    if(!press)return;
    const {key}=press, c=cell(x,y);
    if(ui.drag&&c>=0){
      press=null;ui.drag=null;ui.note='';
      place(ui.pick,destination(c));return;
    }
    if(!key||key!==target(x,y)||Math.hypot(x-press.x,y-press.y)>16)return cancel();
    const deselect=key.startsWith('tray') && press.before.pick===ui.pick;
    press=null;ui.drag=null;
    if(deselect)clear();
    if(key==='back'||key==='resume'){ui.panel='';ui.intro=false;return key}
    if(key==='tree'||key==='settings'){ui.panel=key;return}
    if(key==='switch'){ui.panel=ui.panel==='tree'?'bolts':'tree';ui.intro=false;return}
    if(key.startsWith('bolt')){
      const i=Number(key.slice(4));
      if(turnBolt(g,i)){ui.twist=i;ui.twistAt=performance.now();save();if(ui.sound)tone(480+g.bolts*75)}
      return;
    }
    if(key==='fold'){ui.panel='';return 'fold'}
    const wasMenu=ui.page>=0;
    if(key==='close'){ui.page=-1;closeUntil=performance.now()+350}
    if(key==='prev'||key==='next')ui.page=(ui.page+(key==='next'?1:pages-1))%pages;
    if(key==='device'){state.auto=true;state.lang=lang;ui.page=-1;save()}
    if(key.startsWith('lang')){state.auto=false;state.lang=ui.page*14+Number(key.slice(4));ui.page=-1;save()}
    if(wasMenu)return;
    if(key==='locale'){ui.panel='';ui.page=Math.floor(state.lang/14);return}
    if(key==='sound'){g.sound=ui.sound=!ui.sound;save();if(ui.sound)tone(550);return}
    if(key==='advance'){
      state.catalog=21;state.stage=state.stage%levels.length+1;
      state.moves=empty();history.length=0;recent=-1;clear();save();
    }
    if(c>=0){
      const old=state.moves.findIndex((m,i)=>m>=0&&(level().tables[i][m]&(1<<c)));
      if(old>=0){
        if(old===recent&&performance.now()<protectedUntil)return;
        if(ui.pick>=0){ui.note='bad';return}
        place(old,-1);
      }else if(ui.pick>=0)place(ui.pick,destination(c));
    }
    if(key==='rotate'&&ui.pick>=0){ui.turn=1-ui.turn;ui.note='';ui.hint=-1}
    if(key==='undo'&&history.length){state.moves=history.pop();recent=-1;clear();save()}
    if(key==='hint'){
      const advice=suggest(level(),state.moves);
      clear();
      if(advice.plan){
        ui.pick=state.moves.indexOf(-1);
        ui.hint=advice.plan[ui.pick];ui.turn=ui.hint>>4;
      }else if(advice.remove!==undefined){
        recent=-1;ui.note='blocked';ui.conflict=advice.remove;ui.hint=state.moves[ui.conflict];
      }
    }
  }
  return {state,ui,reconcile,refresh,syncLanguage,device:()=>lang,level,won,destination,down,up,cell,cancel,move};
}
