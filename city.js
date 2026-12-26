'use strict';

// Одна модель для интерактивного вида и экспорта. Координаты в клетках квартала.
const Gitburg = (() => {
  const palette = [
    ['JS / TS', '#6ce5fc', 'js jsx ts tsx vue svelte mjs'],
    ['Python', '#fdbe78', 'py ipynb'],
    ['Styles', '#b397ff', 'html css scss less svg'],
    ['Native', '#fb829c', 'c cpp h rs go java kt cs'],
    ['Other', '#76efc3', '']
  ];
  function type(path) {
    const ext = path.split('.').pop().toLowerCase();
    const found = palette.findIndex(([, , types]) => types.split(' ').includes(ext));
    return found < 0 ? 4 : found;
  }

  function random(seed) {
    let n = seed >>> 0;
    return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  }

  function demo() {
    // Полностью вымышленная история проекта. Ни одного обращения к GitHub.
    const roll = random(5321);
    const groups = ['routes', 'world', 'physics', 'ui', 'tools', 'editor', 'audio', 'assets', 'input', 'scene', 'app', 'api'];
    const modules = ['index', 'events', 'config', 'shared', 'parser', 'render', 'data', 'map', 'preview', 'state', 'export', 'format'];
    const suffixes = ['ts', 'js', 'py', 'css', 'tsx', 'go', 'rs', 'json', 'py', 'svg'];
    const files = groups.flatMap(g => modules.map(m => g + '/' + m + '.' + suffixes[Math.floor(roll() * suffixes.length)]));
    const commits = Array.from({length: 864}, (_, i) => {
      const date = new Date(Date.UTC(2025, 0, 1 + Math.floor(i * 365 / 864)));
      const ids = new Set([i % files.length]);
      for (let j = 0; j < 5; j++) {
        const id = Math.floor(Math.pow(roll(), 2.15) * files.length);
        ids.add(id);
      }
      return [date.toISOString().slice(0, 10), ...ids];
    });
    return {name: 'atlas-engine', files, total: files.length, commits};
  }

  // Самые изменяемые файлы тяготеют к центру. Позиции не скачут при перемотке.
  function plan(data) {
    const n = Math.ceil(Math.sqrt(data.files.length));
    const rng = random(748);
    const coord = i => i - (n - 1) / 2 + (Math.floor(i / 3) - Math.floor((n - 1) / 3) / 2) * 0.39;
    const lots = [];
    for (let x = 0; x < n; x++) {
      for (let y = 0; y < n; y++) {
        const u = coord(x), v = coord(y);
        lots.push({x: u, y: v, dist: Math.hypot(u, v) + rng() * n * 0.46});
      }
    }
    lots.sort((a, b) => a.dist - b.dist);
    const hits = counts(data, data.commits.length);
    const order = data.files.map((_, i) => i).sort((a, b) => hits[b] - hits[a]);
    order.forEach((id, i) => Object.assign(lots[i], {id, group: type(data.files[id]), full: hits[id]}));
    return {n, coord, lots, length: 1.22 + coord(n - 1) - coord(0), peak: hits[order[0]]};
  }

  function counts(data, step) {
    const result = Array(data.files.length).fill(0);
    for (let i = 0; i < step; i++) {
      const entry = data.commits[i];
      for (let j = 1; j < entry.length; j++) result[entry[j]]++;
    }
    return result;
  }

  function tint(hex, power) {
    const c = parseInt(hex.slice(1), 16);
    const parts = [c >> 16, (c >> 8) & 255, c & 255];
    return 'rgb(' + parts.map(v => Math.min(255, Math.round(v * power))) + ')';
  }

  function draw(ctx, width, height, layout, hits, opts = {}) {
    const angle = opts.angle ?? 0.66;
    const co = Math.cos(angle), si = Math.sin(angle);
    const pitch = 0.48;
    const {length, n} = layout;
    const half = length / 2;
    const maxH = Math.max(1.05, length * 0.38);
    // Фиксируем границы по полной истории, чтобы при воспроизведении не прыгал масштаб.
    const buildingHeight = amount => Math.min(maxH, 0.12 + (maxH - 0.12) * Math.pow(amount / layout.peak, 0.84));
    const topLimit = Math.min(-half * 1.415 * pitch, ...layout.lots.filter(l => l.full).map(l =>
      (l.x * si + l.y * co - 0.58) * pitch - buildingHeight(l.full) -
      (n > 2 && l.full > layout.peak * 0.42 ? 0.39 : 0)));
    const bottom = half * 1.415 * pitch + 0.24;
    const scale = Math.min(width * 0.92 / (length * 1.415), height * 0.90 / (bottom-topLimit)) * (opts.zoom || 1);
    const project = (x, y, z = 0) => [
      width * 0.5 + scale * (x * co - y * si),
      height * 0.5 + scale * ((x * si + y * co) * pitch - z - (topLimit+bottom)/2)
    ];
    const bg = ctx.createRadialGradient(width / 2, height * 0.45, 0, width / 2, height * 0.5, width * 0.62);
    bg.addColorStop(0, '#11283b');
    bg.addColorStop(0.75, '#07101d');
    bg.addColorStop(1, '#060c15');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    function path(points, color, stroke, weight = 1) {
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      if (color) { ctx.closePath(); ctx.fillStyle = color; ctx.fill(); }
      if (stroke) { ctx.lineWidth = weight; ctx.strokeStyle = stroke; ctx.stroke(); }
    }
    function square(x, y, z, s) {
      return [project(x-s, y-s, z), project(x+s, y-s, z),
              project(x+s, y+s, z), project(x-s, y+s, z)];
    }
    function dot([x, y], r, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const grid = Math.max(1, length / 14), edge = grid * 34;
    for (let i = -34; i <= 34; i++) {
      const t = i * grid;
      path([project(-edge,t),project(edge,t)], null, '#82b8e30c');
      path([project(t,-edge),project(t,edge)], null, '#82b8e30c');
    }
    for (let j = 9; j >= 0; j--) {
      path(square(0, 0, -j * 0.025, half), j ? '#102235' : '#172d40',
           j === 0 ? '#3d617a' : j === 7 ? '#44c6e6' : '#0a192b');
    }
    // Широкие проспекты между блоками из трех рядов.
    for (let i = 3; i < n; i += 3) {
      const k = (layout.coord(i) + layout.coord(i - 1)) / 2;
      for (const swap of [true, false]) {
        const road = t => swap ? project(t,k) : project(k,t);
        path([road(-half),road(half)], null, '#0b1524', scale * 0.16);
        ctx.setLineDash([scale * 0.11, scale * 0.16]);
        path([road(-half),road(half)], null, '#65869b', Math.max(0.6, scale * 0.015));
        ctx.setLineDash([]);
      }
    }
    const ordered = [...layout.lots].sort((a, b) => (a.x-b.x)*si + (a.y-b.y)*co);
    const polygons = [];
    for (const lot of ordered) {
      const {x, y, id, group} = lot;
      const amount = hits[id] || 0;
      const highlighted = id !== undefined && id === opts.highlight;
      const dim = opts.filter >= 0 && group !== opts.filter;
      const rng = random((id + 1) * 829);
      path(square(x,y,0.008,0.455), '#213849', '#334e62', 0.7);
      if (!amount) {
        dot(project(x,y,0.02), scale * 0.065, '#4d8394');
        continue;
      }
      const color = dim ? '#546780' : palette[group][1];
      const h = buildingHeight(amount);
      const size = 0.29 + rng() * 0.105;
      const base = square(x,y,0.025,size);
      const top = square(x,y,h,size);
      const sides = [co >= 0 ? 1 : 3, si >= 0 ? 2 : 0];
      const surfaces = [top];
      // Видимые грани выбираются по положению камеры. Окна лежат в плоскости стены.
      for (const i of sides) {
        const j = (i+1) % 4;
        const face = [base[i],base[j],top[j],top[i]];
        surfaces.push(face);
        const ratio = top[j][0] > top[i][0] ? 0.18 : 0.32;
        path(face, tint(color, ratio + (i === sides[0] ? 0 : 0.11)), '#091c30', 0.9);
        const at = (u, v) => [top[i][0] + (top[j][0] - top[i][0]) * u,
                              top[i][1] + (top[j][1] - top[i][1]) * u + v * scale];
        const rows = Math.min(38, Math.floor(h / 0.124));
        for (let k = 1; k < rows; k++) {
          const v = k * h / rows;
          const bands = id % 4 === 1 ? 1 : 4;
          for (let w = 0; w < bands; w++) {
            const lit = rng() > (bands === 1 ? 0.31 : 0.51);
            path([at((w+0.12)/bands, v), at((w+0.8)/bands, v)], null,
                 lit ? tint(color, rng()*0.43 + 0.61) : '#0c2032', Math.max(0.7,scale * 0.042));
          }
        }
        path([top[i], top[j]], null, color, 1.2);
        if (highlighted) path(face, '#ffffff35', 'white', 1.6);
      }
      path(top, tint(color, highlighted ? 1.4 : 0.87), highlighted ? '#fff' : color, 1);
      path(square(x,y,h+0.007,size*0.68), tint(color,0.43), tint(color,0.68), 0.8);
      path(square(x,y,h+0.03,size*0.44), tint(color,0.79));
      if (amount > layout.peak * 0.42 && n > 2) {
        const end = project(x,y,h+0.39);
        path([project(x,y,h),end], null, '#d7eaff', 1.3);
        ctx.shadowBlur = 8; ctx.shadowColor = color;
        dot(end, 2.1, '#ffeee2'); ctx.shadowBlur = 0;
      }
      polygons.push({surfaces, id});
    }
    return polygons;
  }

  function hitTest(polygons, x, y) {
    function inside(points) {
      let odd = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [u,v] = points[i], [a,b] = points[j];
        if ((v > y) !== (b > y) && x < (a-u) * (y-v) / (b-v) + u) odd = !odd;
      }
      return odd;
    }
    for (let i = polygons.length - 1; i >= 0; i--) {
      if (polygons[i].surfaces.some(inside)) return polygons[i].id;
    }
    return -1;
  }
  return {demo, plan, counts, draw, hitTest, palette, type};
})();
if (typeof module !== 'undefined') module.exports = Gitburg;
