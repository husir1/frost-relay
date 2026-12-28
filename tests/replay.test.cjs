'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../reference/engine.js');
const orders=require('./orders.json');
const xy=p=>[p.x,p.y];
const holds=s=>s.towers.map(t=>t.hold);
const advance=(s,n)=>{for (let i=0;i<n;i++) F.step(s); return s;};
const run=(name,t=F.LIMIT)=>F.play(orders[name],t);
const move=(ids,x,y,append=false)=>({type:'move',ids,x,y,append});

test('T01 暂停时接收两条独立指令，但世界停止',()=>{
  const s=F.create();
  for (const c of orders.convoy.slice(0,2)) assert.ok(F.command(s,c));
  const before=structuredClone(s), sky=F.forecast(s);
  advance(s,120);
  assert.deepEqual(s,before);
  assert.deepEqual(F.forecast(s),sky);
  assert.equal(s.orders.length,2);
  assert.equal(s.tick,0);
  assert.deepEqual(s.units.map(u=>u.path.length),[7,7]);
  assert.ok(F.command(s,{type:'pause',value:false}));
  advance(s,4);
  assert.deepEqual(s.units.map(xy),[[2,3],[2,7]]);
  console.log('T01 frozen 120, resumed',s.tick,s.units.map(xy));
});

test('T02 狭口互斥，等待较久者优先，同等等待按编号',()=>{
  const s=run('ridge',7), other=structuredClone(s);
  other.units[1].wait=2;
  F.step(s); F.step(other);
  assert.deepEqual(s.units.map(xy),[[3,5],[3,6]]);
  assert.deepEqual(s.units.map(u=>u.wait),[0,1]);
  assert.deepEqual(other.units.map(xy),[[3,4],[3,5]]);
  advance(s,4);
  assert.deepEqual(s.units.map(xy),[[4,5],[3,5]]);
  advance(s,8);
  assert.deepEqual(s.units.map(xy),[[6,5],[5,5]]);
  assert.deepEqual(F.trace(s),F.trace(F.play([...orders.ridge].reverse(),20)));
  console.log('T02 tick 20',s.units.map(xy));
});

test('T03 仅一塔不发车，迟到一拍与撤离对照，解锁一次',()=>{
  const s=run('relay',60), b=run('interrupt',60);
  assert.equal(s.seed,b.seed);
  assert.deepEqual(holds(s),[30,29]);
  assert.deepEqual(holds(b),[30,0]);
  assert.equal(s.truck.departures,0);
  assert.deepEqual(xy(s.truck),[1,5]);
  F.step(s);
  assert.deepEqual(holds(s),[30,30]);
  assert.equal(s.truck.start,61);
  assert.equal(s.truck.departures,1);
  advance(s,120); advance(b,121);
  assert.equal(s.tick,181);
  assert.deepEqual([s.truck.departures,b.truck.departures],[1,0]);
  assert.deepEqual(xy(s.truck),[10,4]); assert.deepEqual(xy(b.truck),[1,5]);
  assert.equal(s.events.filter(e=>e.text.includes('车队出发')).length,1);
  F.command(b,move([1],7,8));
  advance(b,32);
  assert.equal(b.truck.departures,1);
  assert.equal(b.truck.start,213);
  console.log('T03 tick 60/61/181 departures 0/1/1; interrupted at 60, still 0 at 181, new start',b.truck.start);
});

test('T04 临时封路后重规划，目标被封安全等待，再次下令可离开',()=>{
  const s=run('snowfall',144), e=run('cutoff',144);
  assert.ok(s.units[0].path.some(p=>p.x===10&&p.y===5));
  assert.equal(s.units[0].path.length,10);
  F.step(s);
  assert.ok(F.blocked(s,10,5));
  assert.equal(s.units[0].path.length,12);
  assert.ok(s.units[0].path.every(p=>!F.blocked(s,p.x,p.y)));
  advance(s,84);
  assert.deepEqual(xy(s.units[0]),[16,5]);
  const p=xy(e.units[0]);
  advance(e,84); assert.deepEqual(xy(e.units[0]),p);
  assert.equal(e.units[0].path.length,0);
  assert.ok(e.units[0].wait>0);
  assert.ok(F.command(e,move([0],6,5)));
  advance(e,8);assert.deepEqual(xy(e.units[0]),[6,5]);
  console.log('T04 reroute 10 -> 12, reached',xy(s.units[0]),'cutoff waited at',p);
});

test('T05 到达、撤防与耗尽时间，所有终局均冻结',()=>{
  for (const [name,result,tick,hp] of [
    ['convoy','win',285,92],['withdraw','lost',207,0],['idle','timeout',750,100]
  ]) {
    const s=run(name);
    assert.deepEqual([s.result,s.tick,s.truck.hp],[result,tick,hp]);
    if (result==='win') assert.deepEqual(xy(s.truck),[18,5]);
    const before=structuredClone(s);
    assert.equal(F.command(s,move([0],7,2)),false);
    assert.equal(F.command(s,{type:'pause',value:false}),false);
    advance(s,120);
    assert.deepEqual(s,before);
    console.log('T05',name,s.result,s.tick,s.truck.hp);
  }
});

test('T06 编队目标不重叠，追加保持顺序，停车撤销，非法输入原子拒绝',()=>{
  const s=F.create();
  assert.ok(F.command(s,move([1,0,1],7,2)));
  const a=s.units.map(u=>xy(u.goals[0]));
  // 对赤狐起点 (2,6) 而言，北塔西邻的距离平方 32，南邻为 34。
  assert.deepEqual(a,[[7,2],[6,2]]);
  assert.ok(F.command(s,move([0,1],7,8,true)));
  assert.deepEqual(s.units.map(u=>u.goals.map(xy)),[[[7,2],[7,8]],[[6,2],[7,7]]]);
  const before=structuredClone(s);
  for (const cmd of [move([0],0,0),move([0],1.5,2),move([1,2],7,2),move([],7,2),move([1],-1,2)])
    assert.equal(F.command(s,cmd),false);
  assert.deepEqual(s,before);
  s.paused=false; advance(s,100);
  assert.deepEqual(s.units.map(xy),[[7,8],[7,7]]);
  assert.ok(F.command(s,{type:'follow',ids:[0,1]}));
  assert.ok(F.command(s,{type:'stop',ids:[0,1]}));
  advance(s,12);
  assert.deepEqual(s.units.map(xy),[[7,8],[7,7]]);
  assert.ok(s.units.every(u=>!u.follow&&!u.goals.length&&!u.path.length));
});

test('T07 分队预置和双车跟随有不同代价，护送半径按欧氏距离',()=>{
  const flank=run('advance'), group=run('convoy');
  assert.equal(flank.result,'win');
  assert.equal(flank.truck.hp,60);
  assert.equal(group.truck.hp,92);
  assert.deepEqual(xy(flank.units[0]),[13,4]);
  const s=F.create();
  Object.assign(s.truck,{x:8,y:5});
  Object.assign(s.units[0],{x:6,y:4});
  Object.assign(s.units[1],{x:6,y:7});
  assert.equal(F.guardCount(s),1);
  assert.equal(F.RADIUS,2.5);
  console.log('T07 same seed',flank.seed,'advance HP',flank.truck.hp,'convoy HP',group.truck.hp);
});

test('T08 从真实命令流逐步还原，渲染节奏不改变结果',()=>{
  const original=run('convoy');
  assert.deepEqual(F.trace(original).units.map(u=>u.id),[0,1]);
  const tape=JSON.parse(JSON.stringify(original.orders));
  const snapshots=[];
  for (const batch of [1,3,7]) {
    const s=F.create();s.paused=false;
    let j=0;const track=[];
    while (!s.result) {
      for(let n=0;n<batch&&!s.result;n++) {
        while (tape[j]?.tick===s.tick) F.command(s,tape[j++]);
        track.push(F.trace(s));
        F.step(s);
      }
    }
    track.push(F.trace(s));snapshots.push(track);
  }
  assert.deepEqual(snapshots[0],snapshots[1]);assert.deepEqual(snapshots[0],snapshots[2]);
  for (const n of [0,29,57,58,145,182,183,216,284,285])
    assert.deepEqual(F.trace(F.play(tape,n)),snapshots[0][n]);
  console.log('T08 equal traces',snapshots[0].length,'states x 3 schedules');
});

test('T09 九份脚本逐步检查障碍、重叠、相向穿越、步长与血量',()=>{
  let total=0;
  for (const tape of Object.values(orders)) {
    const s=F.create();s.paused=false;
    let i=0;
    while (!s.result) {
      while(tape[i]?.tick===s.tick) F.command(s,tape[i++]);
      const movers=[...s.units,s.truck], prev=movers.map(xy);
      F.step(s); total++;
      assert.notDeepEqual(xy(s.units[0]),xy(s.units[1]));
      assert.ok(!(s.units[0].x===prev[1][0] && s.units[0].y===prev[1][1] &&
                  s.units[1].x===prev[0][0] && s.units[1].y===prev[0][1]));
      for(const [k,m] of movers.entries()) {
        assert.ok(!F.blocked(s,m.x,m.y));
        assert.ok(Math.abs(m.x-prev[k][0])+Math.abs(m.y-prev[k][1])<=1);
      }
      assert.ok(s.truck.hp>=0 && s.truck.hp<=100);
      assert.ok(s.tick<=F.LIMIT);
      if (!s.truck.departures) assert.deepEqual(xy(s.truck),[1,5]);
    }
  }
  console.log('T09 checked ticks',total);
});

test('T10 停在预警格不被掩埋，离开后下一步封路',()=>{
  const s=F.play([moveWithTime()],145);
  function moveWithTime(){return {tick:0,...move([0],10,5)};}
  assert.deepEqual(xy(s.units[0]),[10,5]);
  assert.equal(F.blocked(s,10,5),false);
  assert.ok(F.command(s,move([0],9,5)));
  advance(s,3); assert.equal(F.blocked(s,10,5),false);
  F.step(s); assert.equal(F.blocked(s,10,5),true);
  assert.equal(F.command(s,move([0],10,5)),false);
});

test('T11 狭口对向相遇不会互换，改令后疏通',()=>{
  // 让先取得通行权的松鸦走到深处，赤狐停在入口，以实走路线构造对向请求。
  const s=F.play([{tick:0,...move([0],5,5)},{tick:0,...move([1],4,5)}],24);
  assert.deepEqual(s.units.map(xy),[[5,5],[4,5]]);
  F.command(s,move([0],4,5)); F.command(s,move([1],5,5));
  advance(s,8); assert.deepEqual(s.units.map(xy),[[5,5],[4,5]]);
  assert.deepEqual(s.units.map(u=>u.wait),[2,2]);
  F.command(s,move([1],3,5)); advance(s,4);
  assert.deepEqual(s.units.map(xy),[[4,5],[3,5]]);
});
