/* 雪线中继 · 展示、输入与回放。所有任务状态都由 engine.js 推进。 */
(() => {
  'use strict';
  const F=window.Frost;
  const $=id=>document.getElementById(id);
  const field=$('field');
  const names=['松鸦','赤狐'];
  const ends={
    win:['抵达东哨','全员撤离','MISSION COMPLETE'],
    lost:['车队损毁','危区需要近距离掩护','CONVOY LOST'],
    timeout:['山口封闭','未能在 75 秒内撤离','TIME EXPIRED']
  };
  const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  const pad=(v,n=2)=>String(v).padStart(n,'0');
  const coords=p=>'('+p.x+', '+p.y+')';
  const clamp=(v,max)=>Math.min(max,Math.max(0,v));
  const same=(a,b)=>a.x===b.x && a.y===b.y;
  const txt=(id,value)=>{
    const tag=$(id);
    if(tag.textContent!==String(value)) tag.textContent=value;
  };
  const pressed=(id,yes)=>$(id).setAttribute('aria-pressed',String(yes));
  const paused=(s,value)=>F.command(s,{type:'pause',value});
  const guard=(s,u)=>Math.hypot(u.x-s.truck.x,u.y-s.truck.y)<=F.RADIUS;
  const labels=['北塔','南塔'];
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let live=F.create(), tape=null, playing=false;
  let selected=[0],cursor=null,hover=null,append=false;
  let info='',notedAt=-1,last=0,accum=0,renderedAt=0;
  let dirty=true;
  const view=()=>tape || live;
  const inCommand=()=>!live.result && !tape;
  // 只返回正在显示的世界，便于离线核验和记录每步结果。
  window.mission=view;
  function notify(message) {
    info=message;
    notedAt=live.tick;
  }
  function invalidate() {
    dirty=true;
    hud();
  }
  function reset() {
    live=F.create(); tape=null; playing=false;
    selected=[0]; append=false; cursor=hover=null;
    accum=0; last=performance.now();
    notify('先给松鸦指派北塔，再选赤狐前往南塔。');
    invalidate();
  }
  function select(index) {
    if(!inCommand()) return;
    selected=index===2?[0,1]:[index];
    cursor=null;
    notify((index===2?'双车编队':names[index])+'已选中，点地图或调度台下令。');
    invalidate();
  }
  function order(type,p,shift) {
    if(!inCommand()) return;
    const cmd={type,ids:selected.slice()};
    const team=selected.length===2?'双车':names[selected[0]];
    if(type==='move') Object.assign(cmd,{x:p.x,y:p.y,append:!!(shift||append)});
    const ok=F.command(live,cmd);
    if(!ok) notify('该处不可通行，请重新选择路点。');
    else if(type==='move'){
      const i=live.towers.findIndex(t=>same(t,p));
      const place=i<0?coords(p):labels[i];
      notify(team+(cmd.append?'追加路点 ':'前往 ')+place+(selected.length===2?'，赤狐停在邻格。':'。'));
    } else {
      append=false;
      notify(team+(type==='follow'?'开始跟随，靠近车队可减少损伤。':'解除指令，原地待命。'));
    }
    invalidate();
  }
  function addMode() {
    if(!inCommand()) return;
    append=!append;
    notify(append?'连续添加路点，再点「追加中」可关闭。':'追加已关闭，新指令将替换原路径。');
    invalidate();
  }
  function toggle() {
    if(tape) return playToggle();
    if(live.result) return;
    paused(live,!live.paused);
    accum=0; last=performance.now();
    notify(live.paused?'已暂停，布令后继续行动。':'行动中，可随时暂停布令。');
    invalidate();
  }
  function choose(p,shift) {
    if(!inCommand()) return;
    const id=live.units.findIndex(u=>same(u,p));
    if(id>=0 && !shift && !append) select(id);
    else order('move',p,shift);
  }
  function fromPointer(event) {
    const r=field.getBoundingClientRect();
    return {x:clamp(Math.floor((event.clientX-r.left)*F.MAP[0].length/r.width),F.MAP[0].length-1),
            y:clamp(Math.floor((event.clientY-r.top)*F.MAP.length/r.height),F.MAP.length-1)};
  }
  field.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch') return;
    const p=fromPointer(e);
    if(!hover || !same(hover,p)) {
      hover=p;
      dirty=true;
      txt('coordinates',coords(p));
    }
  });
  field.addEventListener('pointerleave',()=>{
    hover=null;dirty=true;
    txt('coordinates',cursor?coords(cursor):'20 × 11');
  });
  field.addEventListener('click',e=>{
    cursor=null;
    choose(fromPointer(e),e.shiftKey);
  });
  $('u0').onclick=()=>select(0);
  $('u1').onclick=()=>select(1);
  $('group').onclick=()=>select(2);
  $('north').onclick=e=>order('move',live.towers[0],e.shiftKey);
  $('south').onclick=e=>order('move',live.towers[1],e.shiftKey);
  $('append').onclick=addMode;
  $('stop').onclick=()=>order('stop');
  $('escort').onclick=()=>order('follow');
  $('pause').onclick=toggle;
  $('again').onclick=$('reset').onclick=reset;

  // 正向回放逐步推进。拖动或后退时，从本局指令带重建目标步，不改动原终局。
  function seek(to) {
    if(!live.result) return;
    playing=false;
    const t=clamp(Math.round(to),live.tick);
    tape=F.play(live.orders,t);
    cursor=hover=null;
    accum=0; last=performance.now();
    invalidate();
  }
  function playToggle() {
    if(!tape) return;
    if(tape.tick===live.tick) seek(0);
    playing=!playing;
    accum=0; last=performance.now();
    invalidate();
  }
  function back() {
    playing=false; tape=null;
    hover=cursor=null;
    invalidate();
  }
  $('replay').onclick=()=>seek(0);
  $('seek').oninput=e=>seek(Number(e.currentTarget.value));
  $('prev').onclick=()=>seek(tape.tick-1);
  $('next').onclick=()=>seek(tape.tick+1);
  $('play').onclick=playToggle;
  $('back').onclick=back;
  $('help').onclick=()=>{
    if(tape) playing=false;
    else if(!live.result && !live.paused) toggle();
    $('guide').showModal();
    invalidate();
  };
  $('dismiss').onclick=()=>$('guide').close();
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey || e.metaKey || e.altKey || $('guide').open) return;
    const key=e.key.length===1 ? e.key.toLowerCase() : e.key;
    if(key===' '){
      e.preventDefault();
      if(!e.repeat) toggle();
      return;
    }
    if(key==='r'){
      if(!e.repeat) reset();
      return;
    }
    if(tape) {
      if(key==='Escape') back();
      else if(key==='ArrowLeft' || key==='ArrowRight') {
        e.preventDefault();
        seek(tape.tick+(key==='ArrowRight'?1:-1));
      }
      return;
    }
    if(!inCommand()) return;
    if(Object.hasOwn(arrows,key)) {
      e.preventDefault();
      const [dx,dy]=arrows[key],p=cursor || live.units[selected[0]];
      cursor={x:clamp(p.x+dx,F.MAP[0].length-1),y:clamp(p.y+dy,F.MAP.length-1)};
      hover=null;
      field.focus({preventScroll:true});
      invalidate();
      return;
    }
    if(e.repeat) return;
    if(key==='Enter' && cursor && document.activeElement===field){
      e.preventDefault();
      choose(cursor,e.shiftKey);
    } else if(['1','2','3'].includes(key)) select(Number(key)-1);
    else if(key==='a' || key==='b') order('move',live.towers[key==='a'?0:1],e.shiftKey);
    else if(key==='f') order('follow');
    else if(key==='x') order('stop');
    else if(key==='Escape') {
      cursor=hover=null; append=false; invalidate();
    }
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) {
      if(tape) playing=false;
      else if(!live.paused && !live.result) toggle();
      invalidate();
    }
    last=performance.now();accum=0;
  });

  function status(s,u) {
    if(u.follow) return guard(s,u)?'跟随 · 掩护':'正在接应';
    if(u.wait>0) return '等待通行';
    if(u.goals.length) {
      const target=u.goals[0],i=s.towers.findIndex(t=>same(t,target));
      return (i<0?coords(target):'前往'+labels[i])+(u.goals.length>1?' +'+(u.goals.length-1):'');
    }
    const t=s.towers.find(t=>same(t,u));
    if(t && !t.on) return '正在驻留';
    return s.truck.departures && guard(s,u)?'就位 · 掩护':'待命 '+coords(u);
  }
  function hud() {
    const s=view(),truck=s.truck;
    const remaining=Math.ceil((F.LIMIT-s.tick)/10);
    const on=s.towers.filter(t=>t.on).length;
    const closed=F.forecast(s)[0];
    txt('timer',pad(Math.floor(remaining/60))+':'+pad(remaining%60));
    $('timer').style.color=remaining<=10?'#ff9081':'';
    txt('hp',truck.hp);
    $('life').style.width=truck.hp+'%';
    $('integrity').style.setProperty('--hp',truck.hp<30?'#ff9081':truck.hp<65?'var(--amber)':'var(--blue)');
    txt('guards',F.guardCount(s));
    txt('step','T+'+pad(s.tick,3));
    txt('coordinates',cursor||hover?coords(cursor||hover):'20 × 11');
    txt('weather',!closed?'沿线三处已封锁':(closed.at>s.tick?((closed.at-s.tick)/10).toFixed(1)+' 秒后封锁 ':'待车辆离开后封锁 ')+coords(closed));
    txt('phase',tape?'回放':s.result?'行动结束':s.paused?(s.tick?'已暂停':'待部署'):'行动中');
    let goal='分头点亮双塔',hint='选车后点北塔或南塔，连续驻留 3 秒。';
    if(s.result){
      goal=ends[s.result][0];hint=ends[s.result][1]+' · 用时 '+(s.tick/10).toFixed(1)+' 秒';
    } else if(truck.departures){
      goal='护送车队向东';
      hint=s.units.every(u=>u.follow)?'紧跟白色车队，危区内双车掩护可免伤。':'选「双车编队」再点「跟随车队」，或按 3 和 F。';
    } else if(on===1) {
      goal='点亮'+labels[s.towers[0].on?1:0];hint='已上线的塔无需留守，可让一车提前接应。';
    } else if(s.units.every(u=>u.goals.length || s.towers.some(t=>same(t,u)))) {
      hint=s.paused?'开始行动后保持驻留，等双塔上线再护送。':'驻留时请勿离塔，离开会清空进度。';
    }
    txt('goal',goal);
    txt('hint',hint);
    $('orders').hidden=!!tape;
    $('review').hidden=!tape;
    $('ending').hidden=!!tape || !live.result;
    field.style.cursor=inCommand()?'crosshair':'default';
    const event=s.events.at(-1);
    const logged=event?'T+'+pad(event.tick,3)+'  '+event.text:'';
    if(tape) {
      const snap=F.trace(s);
      for(const u of snap.units) txt('loc'+u.id,coords(u)+(u.guarding?' · 掩护':' · 圈外'));
      txt('truck',coords(truck)+' · 出发 '+truck.departures+' 次');
      txt('holds','北 '+snap.towers[0]+'/30   南 '+snap.towers[1]+'/30');
      txt('radius',F.RADIUS+' 格');
      txt('position','第 '+s.tick+' / '+live.tick+' 步');
      $('seek').max=live.tick;
      $('seek').value=s.tick;
      $('prev').disabled=s.tick===0;
      $('next').disabled=s.tick===live.tick;
      txt('play',playing?'暂停':s.tick===live.tick?'重播':'播放');
      txt('guidance','左右键逐步查看 · 空格播放 · Esc 返回');
      txt('log',logged || '正在回放本局指令');
      return;
    }
    if(live.result){
      const [title,reason,label]=ends[live.result];
      txt('endingLabel',label);
      txt('result',title);
      txt('reason',reason+' · '+(s.tick/10).toFixed(1)+' 秒 · 生命 '+truck.hp);
    }
    for(const b of $('orders').querySelectorAll('button')) b.disabled=!!live.result && b.id!=='reset';
    for(let i=0;i<2;i++) {
      const t=s.towers[i];
      txt('s'+i,status(s,s.units[i]));
      pressed('u'+i,selected.includes(i));
      txt('t'+i,t.on?'已上线':t.hold?(t.hold/10).toFixed(1)+' / 3 秒':'驻留 3 秒');
      $(i?'south':'north').classList.toggle('online',t.on);
      $('bar'+i).style.width=(100*t.hold/30)+'%';
    }
    pressed('group',selected.length===2);
    pressed('append',append);
    $('append').querySelector('span').textContent=append?'追加中':'追加路径';
    txt('towers',on+' / 2 已上线');
    $('pause').classList.toggle('running',!s.paused);
    $('pause').querySelector('span').textContent=s.result?'行动结束':!s.paused?'暂停行动':s.tick?'继续行动':'开始行动';
    $('pause').querySelector('use').setAttribute('href',s.paused?'#go':'#hold');
    txt('guidance','点地图布令 · 按 Shift 追加 · 空格暂停');
    txt('log',s.result || (event && event.tick>notedAt)?logged:info);
  }
  function update(now) {
    const elapsed=Math.min(500,Math.max(0,now-last));
    last=now;
    const active=tape?playing:!live.paused && !live.result;
    if(active) {
      accum+=elapsed;
      if(accum>=100) {
        while(accum>=100) {
          accum-=100;
          if(tape) {
            F.step(tape);
            let i=tape.orders.length;
            while(i<live.orders.length && live.orders[i].tick===tape.tick) F.command(tape,live.orders[i++]);
            if(tape.result || tape.tick>=live.tick){playing=false;break;}
          } else {
            F.step(live);
            if(live.result){cursor=hover=null;break;}
          }
        }
        invalidate();
      }
    }
    // 逻辑按 100 ms 前进。静止时降低风雪刷新率，让布令和拖动回放即时响应。
    if(dirty || (!reduceMotion.matches && now-renderedAt>=(active?30:75))) {
      const freeze=reduceMotion.matches || (tape && !playing);
      window.SnowMap.draw(field,view(),{selected:tape?[]:selected,cursor,hover,time:freeze?0:now});
      renderedAt=now; dirty=false;
    }
    requestAnimationFrame(update);
  }
  reset();
  requestAnimationFrame(update);
})();
