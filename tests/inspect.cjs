// 例：node tests/inspect.cjs relay 60 61 181，省略步号则逐步输出 JSON 行。
'use strict';
const F=require('../reference/engine.js');
const tapes=require('./orders.json');
const [name='convoy',...selected]=process.argv.slice(2);
if (!Object.hasOwn(tapes,name) || selected.some(n=>!/^\d+$/.test(n)||Number(n)>F.LIMIT)) {
  console.error('输入脚本名和可选的步号 0–750。可用脚本：'+Object.keys(tapes).join(' / '));
  process.exit(2);
}
const orders=tapes[name], frames=new Set(selected.map(Number));
const s=F.create();
s.paused=false;
let i=0;
for (;;) {
  while (i<orders.length && orders[i].tick===s.tick) F.command(s,orders[i++]);
  if (!frames.size || frames.has(s.tick)) console.log(JSON.stringify(F.trace(s)));
  if (s.result) break;
  F.step(s);
}
