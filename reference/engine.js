/* 雪线中继 · 单一逻辑时钟。浏览器与 Node 测试共用这一份实现。 */
(function (scope, make) {
  'use strict';
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else scope.Frost = api;
})(typeof window === 'object' ? window : null, function () {
  'use strict';
  const MAP = Object.freeze([
    "###...#######...####",
    "##...#...###..#....#",
    "#........#......##..",
    "...#.#..#####.#.....",
    "....##..!!!!!!!..#..",
    ".=====!!!!!!!!!!!==.",
    "....##..!!!!!!!..#..",
    "#..#.#..##.##.#.....",
    ".........#.....###..",
    "##...#......#.....##",
    "####...#####..######"
  ]);
  const W = MAP[0].length, H = MAP.length, LIMIT = 750, SEED = 73, RADIUS = 2.5;
  const EXIT = {x:18, y:5};
  const DIR = [[1,0],[0,-1],[0,1],[-1,0]];
  const pos = p => ({x:p.x, y:p.y});
  const index = p => p.x + W * p.y;
  const same = (p,q) => p.x === q.x && p.y === q.y;
  const distance2 = (p,q) => (p.x-q.x)**2 + (p.y-q.y)**2;
  const valid = (x,y) => Number.isInteger(x) && Number.isInteger(y) && x>=0 && y>=0 && x<W && y<H;
  const mover = (x,y) => ({x,y,prev:{x,y},movedAt:-100,path:[]});
  function create() {
    return {
      tick:0, paused:true, result:null, seed:SEED, closed:[], orders:[], events:[],
      units:[4,6].map((y,id) => ({...mover(2,y), id, wait:0, follow:false, goals:[]})),
      towers:[2,8].map(y => ({x:7,y,hold:0,on:false})),
      truck:{...mover(1,5), hp:100, departures:0, start:null}
    };
  }
  // 种子固定。每一段风口对封锁时刻施加一个可复算的小偏移。
  function forecast(s) {
    return [[10,5,142],[13,5,182],[15,6,212]].map(([x,y,t],i) =>
      ({x,y,at:t+(s.seed+3*i)%5})).filter(p=>!s.closed.some(q=>same(p,q)));
  }
  function blocked(s,x,y) {
    return !valid(x,y) || MAP[y][x]==='#' || s.closed.some(p=>p.x===x && p.y===y);
  }
  function log(s,text) { s.events.push({tick:s.tick,text}); }
  function weather(s) {
    for (const cell of forecast(s)) {
      if (cell.at > s.tick || same(s.truck,cell) || s.units.some(u=>same(u,cell))) continue;
      s.closed.push(pos(cell));
      log(s,'雪崩封锁 '+cell.x+' / '+cell.y+'，更新行进路线');
    }
  }
  // 四邻接等权图。按东、北、南、西入队，按格编号反推，起点不列入路径。
  function route(s,from,to,avoid=null) {
    if (!from || !to || blocked(s,from.x,from.y) || blocked(s,to.x,to.y) ||
        same(from,to) || (avoid && same(to,avoid))) return [];
    const prev = new Int16Array(W*H).fill(-1);
    const todo = new Int16Array(W*H);
    const start = index(from), target = index(to);
    let head=0, tail=1;
    todo[0]=start; prev[start]=start;
    while (head<tail) {
      const k=todo[head++], x=k%W, y=Math.floor(k/W);
      for (const [dx,dy] of DIR) {
        const nx=x+dx, ny=y+dy, n=ny*W+nx;
        if (blocked(s,nx,ny) || prev[n]!==-1 || (avoid && nx===avoid.x && ny===avoid.y)) continue;
        prev[n]=k;
        if (n===target) {
          const path=[];
          for (let j=n; j!==start; j=prev[j]) path.push({x:j%W,y:Math.floor(j/W)});
          return path.reverse();
        }
        todo[tail++]=n;
      }
    }
    return [];
  }
  function guardCount(s) {
    return s.units.filter(u=>distance2(u,s.truck)<=RADIUS*RADIUS).length;
  }
  function neighbors(p) { return DIR.map(([dx,dy])=>({x:p.x+dx,y:p.y+dy})); }
  // 护卫优先占据运输车两侧，不可达时取可达的近邻。
  function flank(s,u,used) {
    const n=neighbors(s.truck);
    for (const k of (u.id===0 ? [1,3,0,2] : [2,0,3,1])) {
      const p=n[k];
      const other=s.units[1-u.id];
      if (blocked(s,p.x,p.y) || used.has(index(p)) ||
          (same(other,p) && !other.follow && !other.goals.length)) continue;
      if (same(u,p) || route(s,u,p).length) return p;
    }
    return null;
  }
  function planUnit(s,u,avoid=null) {
    let from=u;
    const out=[];
    for (const p of u.goals) {
      if (same(from,p)) continue;
      const segment=route(s,from,p,from===u?avoid:null);
      if (!segment.length) break;
      out.push(...segment); from=p;
    }
    return out;
  }
  function plan(s) {
    const used=new Set();
    for (const u of s.units) {
      if (u.follow) {
        const target=flank(s,u,used);
        if (target) used.add(index(target));
        u.goals=target ? [target] : [];
      }
      while (u.goals.length && same(u,u.goals[0])) u.goals.shift();
      const other=s.units[1-u.id];
      // 只避开长期停留的车辆，避免每转一个弯就忘记整条绕行路线。
      const parked=!other.follow && other.goals.length===0;
      u.path=parked ? planUnit(s,u,other) : [];
      if (!u.path.length) u.path=planUnit(s,u);
      if (!u.goals.length) u.wait=0;
    }
    s.truck.path = route(s,s.truck,EXIT);
  }
  function command(s,c) {
    if (s.result || !c) return false;
    if (c.type==='pause' && typeof c.value==='boolean') { s.paused=c.value; return true; }
    if (!['move','follow','stop'].includes(c.type) || !Array.isArray(c.ids) ||
        !c.ids.length || c.ids.some(n=>n!==0 && n!==1)) return false;
    const ids=[...new Set(c.ids)].sort();
    const entry={tick:s.tick,type:c.type,ids};
    const targets=[];
    if (c.type==='move') {
      if (blocked(s,c.x,c.y)) return false;
      Object.assign(entry,pos(c),{append:!!c.append});
      targets.push(pos(c));
      if (ids.length===2) {
        const u=s.units[1], from=c.append && u.goals.length ? u.goals[u.goals.length-1] : u;
        const choices=neighbors(c).filter(p=>!blocked(s,p.x,p.y)).sort((a,b)=>distance2(from,a)-distance2(from,b));
        const second=choices.find(p=>same(from,p)||route(s,from,p).length);
        if (!second) return false;
        targets.push(second);
      }
    }
    for (const [i,id] of ids.entries()) {
      const u=s.units[id];
      if (!entry.append || u.follow) u.goals=[];
      if (c.type==='move') u.goals.push(targets[i]);
      u.follow=c.type==='follow';
      u.wait=0;
    }
    s.orders.push(entry);
    plan(s); return true;
  }
  function advance(s,u,dest) {
    u.prev=pos(u); u.movedAt=s.tick; Object.assign(u,pos(dest));
  }
  // 从同一快照提出方案，再统一裁决，禁止两车同格及相向对穿。
  function movePair(s) {
    const [a,b]=s.units;
    let p=a.path[0], q=b.path[0];
    const priority=a.wait>=b.wait ? 0 : 1;
    if (p && q && same(p,q)) {
      if (priority===0) q=null; else p=null;
    }
    if (p && q && same(p,b) && same(q,a)) {
      // 对向相遇：让行方寻找另一条通路，单行绝境中不允许互换。
      if (priority===0) q=planUnit(s,b,a)[0]; else p=planUnit(s,a,b)[0];
      if (p && q && same(p,b) && same(q,a)) p=q=null;
    }
    if (p && same(p,b) && !q) p=planUnit(s,a,b)[0];
    if (q && same(q,a) && !p) q=planUnit(s,b,a)[0];
    for (const u of s.units) {
      const next=u.id===0?p:q;
      if (next) { advance(s,u,next); u.wait=0; }
      else if (u.goals.length) u.wait++;
    }
  }
  function capture(s) {
    for (const [i,t] of s.towers.entries()) {
      if (t.on) continue;
      const old=t.hold;
      t.hold=s.units.some(u=>same(t,u)) ? old+1 : 0;
      if (!t.hold && old) log(s,(i?'南':'北')+'塔驻留中断');
      if (t.hold===30) { t.on=true; log(s,(i?'南':'北')+'塔锁定'); }
    }
    const truck=s.truck;
    if (!truck.departures && s.towers.every(t=>t.on)) {
      truck.start=s.tick; truck.departures++; log(s,'双塔联通，车队出发');
    }
  }
  function finish(s,result,message) {
    s.result=result; s.paused=true; log(s,message);
  }
  function transport(s) {
    const t=s.truck;
    if (!t.departures) return;
    const age=s.tick-t.start;
    if (!age) return;
    if (age%12===0 && t.path.length) advance(s,t,t.path[0]);
    if (same(t,EXIT)) { finish(s,'win','全队通过东哨'); return; }
    if (age%10===0) {
      const cover=guardCount(s), danger=MAP[t.y][t.x]==='!';
      const damage=(danger?[11,4,0]:[2,0,0])[cover];
      const before=t.hp;
      t.hp=Math.max(0,t.hp-damage);
      if (before>=50 && t.hp<50) log(s,'车队耐久告急，立即增援');
      if (!t.hp) finish(s,'lost','运输车队损毁');
    }
  }
  function step(s) {
    if (s.paused || s.result) return s;
    s.tick++;
    const count=s.closed.length;
    weather(s);
    if (s.closed.length!==count) plan(s);
    if (s.tick%4===0) movePair(s);
    capture(s);
    const old=s.truck.movedAt;
    transport(s);
    if (s.tick%4===0 || old!==s.truck.movedAt) plan(s);
    if (!s.result && s.tick>=LIMIT) finish(s,'timeout','山口全面封闭');
    return s;
  }
  function trace(s) {
    return {tick:s.tick,seed:s.seed,units:s.units.map(u=>({id:u.id,...pos(u),wait:u.wait,follow:u.follow,
      guarding:distance2(u,s.truck)<=RADIUS*RADIUS})),towers:s.towers.map(t=>t.hold),
      truck:{...pos(s.truck),hp:s.truck.hp,departures:s.truck.departures},guards:guardCount(s),
      radius:RADIUS,closed:s.closed.map(pos),result:s.result};
  }
  // 同一时刻的输入按原始顺序读取。终局后不再推进时间。
  function play(orders,endTick=LIMIT) {
    const s=create();
    s.paused=false;
    let i=0;
    while (!s.result) {
      while (i<orders.length && orders[i].tick===s.tick) command(s,orders[i++]);
      if (s.tick>=endTick || s.tick>=LIMIT) break;
      step(s);
    }
    return s;
  }
  return Object.freeze({create,command,step,route,forecast,blocked,guardCount,trace,play,MAP,SEED,LIMIT,RADIUS});
});
