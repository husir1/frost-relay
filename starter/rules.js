/* 此文件既可用作离线页面的普通脚本，也可由 Node.js 的 require 导入。
 * 题目给出场景数据和函数边界，核心逻辑留给解题者。
 */
(function () {
  "use strict";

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
  const SEED = 73, LIMIT = 750, RADIUS = 2.5;
  const EXIT = Object.freeze({x: 18, y: 5});
  const STORM = Object.freeze([
    {at: 145, x: 10, y: 5},
    {at: 183, x: 13, y: 5},
    {at: 216, x: 15, y: 6}
  ].map(point => Object.freeze(point)));

  function create() {
    return {
      seed: SEED, tick: 0, paused: true, result: null,
      units: [
        {id: 0, x: 2, y: 4, wait: 0, follow: false, goals: [], path: []},
        {id: 1, x: 2, y: 6, wait: 0, follow: false, goals: [], path: []}
      ],
      towers: [
        {x: 7, y: 2, on: false, hold: 0},
        {x: 7, y: 8, on: false, hold: 0}
      ],
      truck: {x: 1, y: 5, hp: 100, departures: 0, path: []},
      closed: [], events: [], orders: []
    };
  }

  function command(state, input) {
    // TODO R01 编队分配、目标校验、追加或覆盖路径、停止与跟随、记录逻辑步。
    // 约定返回布尔值。未实现时由 input.js 独立显示原始输入。
    return false;
  }

  function route(state, from, to) {
    // TODO R02、R04 返回不含起点的合法格序列。约定无路时返回空数组。
    return [];
  }

  function step(state) {
    // TODO R01–R05 实现一次逻辑步。先约定状态变更顺序，再补各子系统。
    // 这里不读取系统时间或键盘。调用方负责确定一帧中需要推进几步。
  }

  function trace(state) {
    // TODO R05 生成独立的可序列化状态快照，供断言和逐步检查使用。
    return null;
  }

  function play(orders, endTick) {
    // TODO R05 从相同初始场景按步重放，不修改原操作记录。
    return null;
  }

  const api = {MAP, SEED, LIMIT, RADIUS, STORM, EXIT, create, command, route, step, trace, play};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else window.Frost = api;
})();
