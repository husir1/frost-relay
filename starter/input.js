/* 输入和地图层。调试记录按事件编号排列，不是按逻辑步记录的回放数据。 */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const canvas = $("field"), g = canvas.getContext("2d");
  const {MAP, EXIT} = Frost;
  const width = MAP[0].length, height = MAP.length, tile = canvas.width / width;
  const color = ["#085f65", "#954809"];
  const teams = [[0], [1], [0, 1]], names = ["松鸦", "赤狐", "双车"];
  const controls = ["u0", "u1", "group"];
  let state, cursor, selected, append, pausePreview, records;

  function shape(points, fill) {
    g.fillStyle = fill;
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.closePath();
    g.fill();
  }

  // 只用几何形状。格心在 ((x+0.5)*tile, (y+0.5)*tile)。
  function drawTile(x, y, kind) {
    g.save();
    g.translate((x + 0.5) * tile, (y + 0.5) * tile);
    g.fillStyle = {"#":"#b6d0db", ".":"#e8f0f2", "!":"#f8d2ad", "=":"#d9e8d6"}[kind];
    g.fillRect(-40, -40, 80, 80);
    if (kind === "#") {
      const peak = ((x * 7 + y * 13) % 18) - 9;
      shape([[-35, 24], [peak, -29], [35, 24]], "#487389");
      shape([[peak, -29], [peak - 6, 24], [35, 24]], "#7097ab");
      shape([[peak, -29], [(peak + 35) / 2, -3], [peak, -10], [(peak - 35) / 2, -3]], "#f2faf9");
    } else if (kind === "!") {
      g.strokeStyle = "#d89358";
      g.lineWidth = 4;
      g.beginPath();
      for (const i of [-20, 0, 20]) {
        g.moveTo(i - 8, 12); g.lineTo(i + 8, -12);
      }
      g.stroke();
    } else if (kind === "=") {
      g.fillStyle = "#81a388";
      g.fillRect(-40, -13, 80, 3);
      g.fillRect(-40, 10, 80, 3);
    }
    g.strokeStyle = "#3d647334";
    g.lineWidth = 2;
    g.strokeRect(-40, -40, 80, 80);
    g.restore();
  }

  function badge(point, text, fill, active = false, square = false) {
    g.save();
    g.translate((point.x + 0.5) * tile, (point.y + 0.5) * tile);
    g.beginPath();
    if (square) g.rect(-29, -29, 58, 58);
    else g.arc(0, 0, 30, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = "white";
    g.lineWidth = 5;
    g.stroke();
    if (active) {
      g.strokeStyle = fill;
      g.lineWidth = 4;
      g.strokeRect(-37, -37, 74, 74);
    }
    g.fillStyle = "#fff";
    g.font = "bold 39px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, 0, 1);
    g.restore();
  }

  function draw() {
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) drawTile(x, y, MAP[y][x]);
    state.towers.forEach((t, i) => badge(t, i ? "B" : "A", "#754375", false, true));
    badge(state.truck, "车", "#17374a", false, true);
    badge(EXIT, "出", "#417139", false, true);
    state.units.forEach(u => badge(u, String(u.id + 1), color[u.id], teams[selected].includes(u.id)));
    g.strokeStyle = "#172c3c";
    g.lineWidth = 4;
    g.setLineDash([10, 6]);
    g.strokeRect(cursor.x * tile + 4, cursor.y * tile + 4, tile - 8, tile - 8);
    g.setLineDash([]);
    $("coord").textContent = "X " + String(cursor.x).padStart(2, "0") +
      "　Y " + String(cursor.y).padStart(2, "0");
  }

  function syncButtons() {
    controls.forEach((id, i) => $(id).setAttribute("aria-pressed", String(selected === i)));
    $("who").textContent = "已选" + names[selected];
    $("append").setAttribute("aria-pressed", String(append));
    $("append").textContent = append ? "追加开" : "追加关";
    $("pause").textContent = pausePreview ? "模拟恢复" : "模拟暂停";
  }

  function reset() {
    state = Frost.create();
    records = [];
    selected = 0;
    cursor = {x: state.units[0].x, y: state.units[0].y};
    append = false;
    pausePreview = state.paused;
    $("feedback").textContent = "选一台车，再点北塔或南塔。";
    $("raw").textContent = "还没有指令。";
    $("count").textContent = "指令记录 · 0";
    $("recent").replaceChildren();
    syncButtons();
    draw();
  }

  function choose(i) {
    selected = i;
    $("feedback").textContent = "已选" + names[i] + "，请指定目标。";
    syncButtons();
    draw();
  }

  function send(input, label) {
    // 提示“已采集”只说明界面接收了事件。规则实现后，在此区分接受与拒绝。
    Frost.command(state, input);
    records.push(input);
    $("raw").textContent = JSON.stringify(input, null, 2);
    $("feedback").textContent = "已采集 · " + label;
    $("count").textContent = "指令记录 · " + records.length;
    const entry = document.createElement("li");
    entry.textContent = String(records.length).padStart(2, "0") + "　" + label;
    const list = $("recent");
    list.prepend(entry);
    if (list.childElementCount > 3) list.lastElementChild.remove();
    draw();
  }

  function move({x, y}, shift) {
    cursor = {x, y};
    const more = append || Boolean(shift);
    send({type:"move", ids:[...teams[selected]], x, y, append:more},
      names[selected] + (more ? " 追加 " : " 前往 ") + "(" + x + ", " + y + ")");
  }

  function point(p, shift) {
    cursor = p;
    const car = state.units.find(u => u.x === p.x && u.y === p.y);
    if (car) choose(car.id);
    else move(p, shift);
  }

  function mode(kind) {
    send({type:kind, ids:[...teams[selected]]}, names[selected] + (kind === "follow" ? " 跟随" : " 停止"));
  }

  function pause() {
    pausePreview = !pausePreview;
    send({type:"pause", value:pausePreview}, pausePreview ? "暂停" : "恢复");
    syncButtons();
  }

  controls.forEach((id, i) => $(id).onclick = () => choose(i));
  $("a").onclick = e => move(state.towers[0], e.shiftKey);
  $("b").onclick = e => move(state.towers[1], e.shiftKey);
  $("escort").onclick = () => mode("follow");
  $("stop").onclick = () => mode("stop");
  $("append").onclick = () => { append = !append; syncButtons(); };
  $("pause").onclick = pause;
  $("reset").onclick = reset;

  const bound = (v, size) => Math.max(0, Math.min(v, size - 1));
  canvas.onclick = e => {
    const r = canvas.getBoundingClientRect();
    // CSS 缩放后按显示尺寸还原格坐标，最右与最下边缘也落在有效范围内。
    point({
      x:bound(Math.floor((e.clientX - r.left) * width / r.width), width),
      y:bound(Math.floor((e.clientY - r.top) * height / r.height), height)
    }, e.shiftKey);
  };

  const directions = {ArrowLeft:[-1,0], ArrowUp:[0,-1], ArrowRight:[1,0], ArrowDown:[0,1]};
  window.addEventListener("keydown", e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    if (Object.hasOwn(directions, e.key)) {
      e.preventDefault();
      canvas.focus({preventScroll:true});
      const [dx, dy] = directions[e.key];
      cursor = {x:bound(cursor.x + dx, width), y:bound(cursor.y + dy, height)};
      draw();
      return;
    }
    if (e.repeat) return;
    if (e.key === "Enter" && e.target === canvas) point(cursor, e.shiftKey);
    else if (e.key === " " && !e.target.matches("button,summary")) pause();
    else if (/^[123]$/.test(e.key)) choose(Number(e.key) - 1);
    else if (/^[ab]$/i.test(e.key)) move(state.towers[e.key.toLowerCase() === "a" ? 0 : 1], e.shiftKey);
    else if (e.key.toLowerCase() === "f") mode("follow");
    else if (e.key.toLowerCase() === "r") reset();
    else return;
    e.preventDefault();
  });

  // 接入时在此注册独立的帧调度器。起始工程只在输入变化时重绘。
  reset();
})();
