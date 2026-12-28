/* 雪线中继 | 程序地图。图层只读规则快照，坐标始终以格心为准。 */
(() => {
  'use strict';
  const W = 2000, H = 1100, CELL = 100, TAU = Math.PI * 2;
  const ink = '#10243b', mint = '#58f0da', amber = '#ffb454';
  const colors = [mint, amber], center = n => (n + .5) * CELL;
  let c, terrain, mapKey;

  function inkPath(fill, stroke, width) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  }
  function path(pts, fill, stroke, width = 2) {
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i+1]);
    if (fill) c.closePath();
    inkPath(fill, stroke, width);
  }
  const line = (pts, stroke, width) => path(pts, null, stroke, width);
  function box(x,y,w,h,fill,r = 0, stroke, width = 2) {
    c.beginPath();
    if (r) c.roundRect(x,y,w,h,r);
    else c.rect(x,y,w,h);
    inkPath(fill,stroke,width);
  }
  function circle(x,y,r,fill,stroke,width = 2) {
    c.beginPath(); c.arc(x,y,r,0,TAU); inkPath(fill,stroke,width);
  }
  function glow(x,y,r,color) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,color+'00');
    circle(x,y,r,g);
  }
  function text(str,x,y,size,fill,align='center') {
    c.fillStyle = fill; c.textAlign = align; c.textBaseline = 'middle';
    c.font = 'bold ' + size + 'px "Microsoft YaHei", system-ui, sans-serif';
    c.fillText(str,x,y);
  }
  function rng(seed) {
    let v = seed;
    return () => ((v = (Math.imul(v,1664525) + 1013904223) >>> 0) / 4294967296);
  }

  // 低多边形雪杉与冰岩。地表细节的种子与游戏天气相互独立。
  function fir(x,y,size) {
    c.save(); c.translate(x,y); c.scale(size,size);
    path([-8,0,32,6,15,-7,-4,-4],'#24436b70');
    box(-3,-10,6,12,'#294560');
    for (let i=0;i<3;i++) {
      const d = -7 - i*12, w = 19 - 4*i;
      path([-w,d,0,d-27,w,d,0,d+4],'#16364a');
      path([-w,d,0,d-27,0,d+2],'#2a6473');
      path([-w-1,d-3,0,d-29,w,d-3,5,d-7,0,d-3,-7,d-6],'#98bfd0');
      path([-w-1,d-3,0,d-29,-1,d-10,-7,d-10],'#e4f6fb');
    }
    c.restore();
  }
  function peak(x,y,w,h,shift) {
    c.save(); c.translate(x,y); c.scale(w,h);
    const a = shift;
    path([-56,30,a,-54,54,31,27,43,-24,42],'#274c72');
    path([-56,30,a,-54,2,-7,-9,9,-23,24],'#90b5cd');
    path([a,-54,2,-7,15,13,44,18],'#487296');
    path([-9,9,2,-6,10,36,-27,43],'#5482a5');
    path([-54,27,-10,5,-20,20,-4,14,1,28,-27,37],'#70a1bc');
    path([15,11,33,26,40,20,52,33,27,31],'#36658e');
    path([-37,2,a,-54,32,-3,17,-7,21,2,7,-10,1,1,-6,-11,-21,-2,-17,-12],'#c0dfeb');
    path([-37,2,a,-54,-6,-11,-21,-2,-17,-12],'#f5feff');
    path([a,-54,11,-15,27,-8],'#81aec7');
    path([-50,22,-26,13,-30,20,-18,18,-34,27],'#c3e1ee');
    c.restore();
  }
  function build(map) {
    const layer = document.createElement('canvas');
    layer.width = W; layer.height = H;
    c = layer.getContext('2d');
    c.lineCap = c.lineJoin = 'round';
    const rand = rng(7497), peaks = [], trees = [];
    const gradient = c.createLinearGradient(0,0,350,H);
    gradient.addColorStop(0,'#719abb');
    gradient.addColorStop(.5,'#c2dfef');
    gradient.addColorStop(1,'#8bb4cf');
    box(0,0,W,H,gradient);

    // 积雪、漂移纹路、微弱等高线。
    for (let k=0;k<28;k++) {
      const y = rand()*H;
      c.beginPath(); c.moveTo(0,y);
      for (let x=0;x<=W;x+=400) {
        const b = Math.cos(k + x/220) * 70;
        c.quadraticCurveTo(x+150,y+b,x+400,y+b*.6);
      }
      inkPath(null,k%3===0?'#6697bc20':'#f6ffff38',k%3===0?24:2);
    }
    for (let k=0;k<2900;k++) {
      const x = rand()*W, y = rand()*H;
      path([x,y,x+2,y-2,x+rand()*18,y-2],k%3?'#e6fcff82':'#5685aa42');
    }
    for (let y=0; y<map.length; y++) for (let x=0; x<map[y].length; x++) {
      const cx = center(x), cy = center(y);
      if (map[y][x] !== '#') continue;
      peaks.push({cx,cy,w:.87+rand()*.2,h:.82+rand()*.35,a:rand()*35-18});
      box(cx-50,cy-50,100,100,'#547ca8',10);
      box(cx-50,cy-50,100,100,'#17395533',8,'#416789',3);
      const count = Math.floor(rand()*3)+1;
      for (let k=0;k<count;k++) {
        trees.push([cx-39+k*24+rand()*12,cy+30+rand()*17,.6+rand()*.65]);
      }
    }
    // 地形投影仅作表现，边缘仍保留格线，避免误读阻挡边界。
    for (const {cx,cy} of peaks) {
      path([cx-41,cy-32,cx+40,cy-45,cx+79,cy+13,cx+57,cy+62,cx-19,cy+55],'#12294532');
    }
    for (const {cx,cy,w,h,a} of peaks) peak(cx,cy,w,h,a);
    trees.sort((a,b)=>a[1]-b[1]).forEach(t=>fir(...t));
    // 中央公路与危险区。封路后绕行的积雪便道覆盖独立的斜纹。
    for (let y=0;y<map.length;y++) for (let x=0;x<map[y].length;x++) {
      if (map[y][x] !== '!') continue;
      const l=x*CELL, t=y*CELL;
      box(l,t,CELL,CELL,'#ff79546a');
      c.save(); c.beginPath(); c.rect(l,t,CELL,CELL); c.clip();
      for (let i=-100;i<=100;i+=25) line([l+i,t+100,l+i+100,t],'#a7483846',7);
      c.restore();
      for (const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]) {
        if (map[y+dy]?.[x+dx] === '!') continue;
        const mx=l+50+dx*48, my=t+50+dy*48;
        line([mx-dy*48,my-dx*48,mx+dy*48,my+dx*48],'#b05347',5);
      }
    }
    for (let x=1;x<=18;x++) {
      const hot = map[5][x]==='!', l = x*100;
      box(l,511,100,78,'#2a445454');
      box(l,514,100,70,hot?'#975353':'#466986');
      box(l,520,100,58,hot?'#85525a':'#4d6e87');
      for (const y of [518,581]) {
        line([l,y,l+100,y],hot?'#ff9472':'#e2edf6',4);
        line([l,y===518?535:565,l+100,y===518?535:565],'#192e4844',7);
      }
      line([l+9,550,l+54,550],'#ecf5f495',4);
      if (x%2===1) line([l+74,540,l+85,550,l+74,560],'#ebf6ffb0',5);
      if (hot) for (let i=9;i<95;i+=24) {
        line([l+i,517,l+i+7,512],'#ffdf97',6);
        line([l+i,583,l+i+7,589],'#ffdf97',6);
      }
    }
    for (let i=1;i<20;i++) line([i*CELL,0,i*CELL,H],'#102f513b',1.9);
    for (let i=1;i<11;i++) line([0,i*CELL,W,i*CELL],'#102f513b',1.9);
    for (let y=1;y<11;y++) for (let x=1;x<20;x++) circle(x*CELL,y*CELL,2.3,'#14335350');
    const shade=c.createRadialGradient(1000,550,350,1000,550,1200);
    shade.addColorStop(0,'#102a4800'); shade.addColorStop(1,'#0518314d');
    box(0,0,W,H,shade);
    return layer;
  }
  function pin(x,y,str,color) {
    const w = Math.max(92, str.length * 27 + 12);
    box(x-w/2,y-20,w,40,ink,12,color,3);
    text(str,x,y+1,26,color);
  }

  function beacon(t,i,pulse) {
    const x = center(t.x), y = center(t.y);
    const tint = t.on ? mint : '#ffdf94';
    c.save(); c.translate(x,y);
    circle(0,0,48,'#10243bc4',ink,5);
    circle(0,0,45,null,'#a9c9dc',3);
    if (t.hold>0) {
      c.beginPath(); c.arc(0,0,48,-Math.PI/2,TAU*(t.hold/30)-Math.PI/2);
      inkPath(null,mint,10);
    }
    if (t.on) circle(0,0,57+pulse*5,null,'#50f7ce99',4);
    box(-28,27,56,7,tint,3);
    line([-20,27,0,-22,20,27],tint,6);
    line([-13,24,8,5,-8,5,12,24],tint,4);
    for (const side of [-1,1]) {
      const a = side===1 ? 0 : Math.PI;
      for (let j=0;j<2;j++) {
        c.beginPath(); c.arc(0,-17,15+j*12,a-.67,a+.67); inkPath(null,tint,4);
      }
    }
    glow(0,-17,18+pulse*8,tint); circle(0,-17,7,'white');
    c.restore();
  }

  function exitMarker() {
    const x=1850, y=550;
    box(x-42,y-47,84,94,'#112c3eee',14,mint,5);
    line([x-18,y+26,x-18,y-25],'#f2ffff',6);
    path([x-15,y-25,x+28,y-12,x-15,y+4],mint);
    pin(x,y-68,'出口','#eafff9');
  }

  // 封路提示与实际障碍分层。若道路被占用，预警持续到车辆驶离。
  function crossings(s,pulse) {
    for (const p of Frost.forecast(s)) {
      const x=center(p.x), y=center(p.y), urgent = p.at-s.tick<=30;
      const color = urgent ? '#ff8b62' : '#ffe5a3';
      box(x-45,y-45,90,90,urgent?'#ff866246':null,12,color,urgent?4+pulse*4:3);
      path([x,y-40,x+25,y+3,x-25,y+3],ink,color,3);
      line([x,y-26,x,y-16],color,5);
      circle(x,y-8,2.6,color);
    }
    for (const p of s.closed) {
      const x=center(p.x), y=center(p.y);
      box(x-48,y-48,96,96,ink,10,'#ff805b',4);
      path([x-46,y+2,x-27,y-34,x-11,y-20,x+17,y-40,x+47,y+12,x+35,y+39,x-42,y+45],'#426783');
      path([x-45,y-3,x-28,y-40,x-8,y-27,x+19,y-42,x+40,y-15,x+5,y-20,x-24,y-5],'#b9e5f5');
      for (const side of [-1,1]) {
        const points=[x-23,y+side*22,x+23,y-side*22];
        line(points,ink,19); line(points,'#ff8965',10);
      }
    }
  }

  function coverage(s,u,selected) {
    const x=center(u.x), y=center(u.y), radius = Frost.RADIUS*CELL;
    const tint = colors[u.id], covered = Math.hypot(u.x-s.truck.x,u.y-s.truck.y)<=Frost.RADIUS;
    circle(x,y,radius,tint+(selected?'2c':'12'),ink+'a0',5);
    c.setLineDash([17,10]); circle(x,y,radius,null,tint,4); c.setLineDash([]);
    if (covered && s.truck.departures) {
      line([x,y,center(s.truck.x),center(s.truck.y)],ink+'be',9);
      line([x,y,center(s.truck.x),center(s.truck.y)],tint,4);
    }
  }
  function route(u,time,isTruck) {
    const d = isTruck ? 0 : (u.id===0?-7:7);
    const tint = isTruck ? '#f6f8ff' : colors[u.id];
    const points = [center(u.x)+d,center(u.y)+d];
    for (const p of u.path) points.push(center(p.x)+d,center(p.y)+d);
    if (points.length>2) {
      line(points, isTruck?'#10243b99':ink+'de',isTruck?8:14);
      c.setLineDash(isTruck?[5,16]:[24,12]);
      c.lineDashOffset = -(time/32)%360;
      line(points,tint,isTruck?4:7);
      c.setLineDash([]); c.lineDashOffset=0;
    }
    if (!isTruck) u.goals.forEach((p,i)=>{
      const x=center(p.x)+d,y=center(p.y)+d;
      circle(x,y,19,ink,tint,4);
      if (u.goals.length>1) text(i+1,x,y+1,22,tint);
      else circle(x,y,8,tint);
    });
  }

  // 时间只用于绘制。暂停、结束、跳帧时立即对齐真实格心。
  const clocks = new WeakMap();
  function position(s,u,time) {
    let clock = clocks.get(u);
    if (!clock || clock.start !== u.movedAt) {
      clock={ start:u.movedAt, time };
      clocks.set(u,clock);
    }
    const q = !time || s.paused || s.result || s.tick-u.movedAt>2 ? 1 :
      Math.max(0, Math.min(1,(time-clock.time)/160));
    const f = 1-(1-q)**2;
    const dx = u.x-u.prev.x, dy=u.y-u.prev.y;
    return {
      x:center(u.prev.x+f*dx), y:center(u.prev.y+f*dy),
      angle:Math.atan2(dy,dx)
    };
  }
  function driveUnit(p,tint,isTruck,scale) {
    const x=p.x, y=p.y;
    c.save(); c.translate(x,y); c.rotate(p.angle); c.scale(scale,scale);
    const h = isTruck?30:27;
    box(-40,-h+5,90,2*h+6,'#10243b6e',14);
    // 履带和双路照明
    for (const side of [-1,1]) {
      const d=side*h;
      box(-39,d-8,77,16,'#0b1a29',5);
      for (let i=-34;i<37;i+=9) box(i,d-5,4,10,'#4f6980',2);
      const ray=c.createLinearGradient(37,0,109,0);
      ray.addColorStop(0,'#fffacfbb'); ray.addColorStop(1,'#fffbce00');
      path([38,d*.6-5,113,d*.65-22,113,d*.65+22,38,d*.6+5],ray);
    }
    box(-42,-h,86,h*2,ink,11);
    box(-38,-h+4,76,h*2-8,tint,7);
    box(4,-h+6,29,h*2-12,'#173e53',7);
    path([11,15,21,-17,30,-15,18,15],'#6eb9c7');
    box(15,-h+5,2,h*2-10,ink);
    if (isTruck) {
      box(-41,-29,46,58,'#f7fcff',4,ink,4);
      for (let j=-34;j<4;j+=8) box(j,-23,3,46,'#bed1e2');
      box(-38,-24,38,8,'#ff7045'); box(-38,16,38,8,'#ff7045');
      path([-28,-11,-11,0,-28,11],'#284960');
    } else {
      box(-32,-17,31,34,'#eaf9ff',5,ink,3);
      box(-29,-4,25,8,ink); box(-20,-13,8,26,ink);
    }
    for (const side of [-1,1]) {
      box(34,side*16-6,8,12,'#fff9c8',3);
      box(-43,side*17-5,5,10,'#ff8148',2);
    }
    c.restore();
  }
  function brackets(x,y,r,color) {
    for (const dx of [-1,1]) for (const dy of [-1,1]) {
      const p=[x+dx*(r-19),y+dy*r,x+dx*r,y+dy*r,x+dx*r,y+dy*(r-19)];
      line(p,ink,11); line(p,color,6);
    }
  }
  function vehicles(s,ui,pulse) {
    const tcp=position(s,s.truck,ui.time), pos=s.units.map(u=>position(s,u,ui.time));
    const shared=pos.map(p=>Math.hypot(p.x-tcp.x,p.y-tcp.y)<70);
    const close=shared.includes(true);
    if (close) tcp.y+=19;
    driveUnit(tcp,'#ffffff',true,close?.72:1.03);
    const value=Math.max(0,s.truck.hp);
    box(tcp.x-45,tcp.y+34,90,13,ink,6);
    box(tcp.x-42,tcp.y+37,84*value/100,7,value>35?mint:'#ff8263',4);
    s.units.forEach((u,i)=>{
      const p=pos[i], selected=ui.selected.includes(i), tint=colors[i];
      const small=shared[i];
      if (small) p.y-=23;
      if (selected && !small) circle(p.x,p.y,56+pulse*6,null,'#ffffff80',4);
      driveUnit(p,tint,false,small?.7:.94);
      if (selected) brackets(p.x,p.y,small?31:46,tint);
      const xx=p.x-(small?30:37), yy=p.y-(small?10:31);
      circle(xx,yy,22,ink,tint,4);
      text(i+1,xx,yy+1,29,tint);
    });
    if (!s.truck.departures && !close) pin(tcp.x,tcp.y-66,'车队','#f7feff');
  }

  function target(s,p,keyboard) {
    if (!p) return;
    const x=center(p.x),y=center(p.y),tint=Frost.blocked(s,p.x,p.y)?'#ff825c':'#ffffff';
    box(x-47,y-47,94,94,tint+'27',9);
    if (keyboard) brackets(x,y,48,tint);
    else box(x-45,y-45,90,90,null,8,tint,5);
  }

  function gust(t) {
    for (let i=0;i<142;i++) {
      const speed=1+(i%7)*.3;
      const x=((i*399.1+t*.11*speed)%(W+38))-38;
      const y=((i*i*977+t*.013*speed)%H)+Math.sin(i+t/550)*7;
      line([x,y,x+speed*7,y+speed],'#f1fbff87',speed);
    }
    box(20,20,236,56,'#0e263fee',14,'#a4c5dc',2);
    text('暴雪东移',98,49,29,'#e4f3fd');
    for (let j=0;j<3;j++) {
      const x=177+j*22;
      line([x,37,x+12,48,x,59],['#4b7e9c','#9cd6ec','#f4fcff'][j],6);
    }
  }

  function draw(canvas,s,ui) {
    if (mapKey!==Frost.MAP) {
      mapKey=Frost.MAP;
      terrain=build(mapKey);
    }
    c=canvas.getContext('2d'); c.save();
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    c.lineCap=c.lineJoin='round';
    c.drawImage(terrain,0,0);
    const t=ui.time, pulse=.5+.5*Math.cos(t*.004);
    s.units.forEach(u=>coverage(s,u,ui.selected.includes(u.id)));
    crossings(s,pulse);
    if (s.truck.departures) route(s.truck,t,true);
    s.units.forEach(u=>route(u,t,false));
    exitMarker();
    s.towers.forEach((a,i)=>{
      beacon(a,i,pulse);
      const name=i===0?'A 北塔':'B 南塔';
      const tag=a.on?' ✓':a.hold?' '+Math.floor(a.hold*100/30)+'%':'';
      pin(center(a.x),center(a.y)+(i===0?-79:79),name+tag,a.on?mint:'#ffdf94');
    });
    gust(t);
    vehicles(s,ui,pulse);
    if (ui.hover && !ui.cursor) target(s,ui.hover,false);
    target(s,ui.cursor,true);
    c.restore();
  }
  window.SnowMap=Object.freeze({draw});
})();

