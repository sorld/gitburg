'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const dataset = JSON.parse(byId('dataset').textContent);
  const data = dataset || Gitburg.demo();
  const layout = Gitburg.plan(data);
  const canvas = byId('city'), ctx = canvas.getContext('2d');
  const range = byId('range'), tip = byId('tip');
  const portrait = matchMedia('(max-aspect-ratio: 3/4)').matches;
  const initial = {angle: portrait?1.26:.59, pitch: portrait?.72:.51, zoom: 1, panX: 0, panY: 0};
  const opts = {...initial, filter: -1, highlight: -1, night: false};
  const clamp = (x,lo,hi) => Math.max(lo,Math.min(x,hi));
  const total = data.commits.length;
  let hits, polygons, drag, playing = false, started, startStep, queued = false;
  // Один столбец суммирует изменения видимых путей в своем диапазоне коммитов.
  const bins = Array(Math.min(total,96)).fill(0);
  data.commits.forEach((c,i) => { bins[Math.floor(i*bins.length/total)] += c.length-1; });
  const max = Math.max(1,...bins);
  const bars = bins.map(v=>{
    const bar = document.createElement('i');
    bar.style.height = (4 + 96*v/max) + '%';
    byId('hist').append(bar);
    return bar;
  });
  byId('demo').hidden = !!dataset;
  byId('project').textContent = data.name;
  byId('coverage').textContent = 'Showing the ' + data.files.length + ' most active paths of ' + data.total +
     ' in ' + total + ' commits. Merge commits are excluded. Deleted files keep their buildings.';
  byId('from').textContent = data.commits[0][0];
  byId('to').textContent = data.commits[total - 1][0];
  range.max = total;
  byId('play').disabled = total === 1;
  const dialog = document.querySelector('dialog');
  byId('info').onclick = () => { pause(); dialog.showModal(); };

  function draw() {
    queued = false;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    polygons = Gitburg.draw(ctx, width, height, layout, hits, opts);
  }

  function redraw() {
    if (!queued) requestAnimationFrame(draw);
    queued = true;
  }
  function hide() {
    if (opts.highlight !== -1) redraw();
    tip.hidden = true;
    opts.highlight = -1;
  }
  function seek(step) {
    hide();
    range.value = step;
    hits = Gitburg.counts(data, step);
    byId('buildings').textContent = hits.filter(Boolean).length;
    const progress = total>1 ? (step-1)/(total-1) : 1;
    range.parentElement.style.setProperty('--progress', (progress*100)+'%');
    bars.forEach((b,i)=>b.classList.toggle('after',i>Math.floor((step-1)*bars.length/total)));
    byId('changes').textContent = step;
    byId('step').textContent = step + ' / ' + total;
    byId('current').textContent = data.commits[step-1][0];
    redraw();
  }
  function pause() {
    playing = false;
    byId('play').classList.remove('playing');
    byId('play').setAttribute('aria-label', 'Play history');
  }
  function tick(now) {
    if (!playing) return;
    const next = Math.min(total, startStep + Math.floor((now-started) * Math.max(total/18000, 0.006)));
    if (next !== Number(range.value)) seek(next);
    if (next >= total) pause();
    else requestAnimationFrame(tick);
  }
  byId('play').onclick = () => {
    if (playing) return pause();
    playing = true;
    byId('play').classList.add('playing');
    byId('play').setAttribute('aria-label','Pause history');
    startStep = Number(range.value) >= total ? 1 : Number(range.value);
    started = performance.now();
    seek(startStep);
    requestAnimationFrame(tick);
  };
  range.oninput = () => { pause(); seek(Number(range.value)); };

  const labels = [];
  function filter(group) {
    opts.filter = group;
    labels.forEach((b, i) => b.setAttribute('aria-pressed', String(group === i)));
    redraw();
  }
  Gitburg.palette.forEach(([name, color], i) => {
    if (!data.files.some(p => Gitburg.type(p) === i)) return;
    const button = document.createElement('button');
    labels[i] = button;
    button.textContent = name;
    button.style.setProperty('--swatch', color);
    button.onclick = () => filter(opts.filter === i ? -1 : i);
    byId('legend').append(button);
  });
  function zoom(factor,x=.5,y=.5) {
    hide();
    const next = clamp(opts.zoom*factor,.6,3.8);
    const k = next/opts.zoom;
    opts.panX = clamp((x-.5)*(1-k)+opts.panX*k,-next*.49,next*.49);
    opts.panY = clamp((y-.5)*(1-k)+opts.panY*k,-next*.49,next*.49);
    opts.zoom = next;
    redraw();
  }
  byId('night').onclick = () => {
    opts.night = !opts.night;
    document.documentElement.classList.toggle('dark',opts.night);
    byId('night').setAttribute('aria-pressed',String(opts.night));
    hide(); redraw();
  };
  canvas.addEventListener('wheel',e=>{
    if (e.ctrlKey) return;
    e.preventDefault();
    zoom(Math.exp(-clamp(e.deltaY,-150,150)*.002),e.offsetX/canvas.clientWidth,e.offsetY/canvas.clientHeight);
  }, {passive:false});
  byId('plus').onclick = () => zoom(1.19);
  byId('minus').onclick = () => zoom(1/1.19);
  byId('reset').onclick = () => {
    Object.assign(opts, initial);
    hide(); filter(-1);
  };
  canvas.onkeydown = e => {
    if (e.key === '+' || e.key === '=') return zoom(1.19);
    if (e.key === '-') return zoom(1/1.19);
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
    e.preventDefault(); hide();
    if(e.key==='ArrowUp'||e.key==='ArrowDown') opts.pitch=clamp(opts.pitch + (e.key==='ArrowUp'?.05:-.05),.28,.8);
    else opts.angle += e.key === 'ArrowLeft' ? -0.13 : 0.13;
    redraw();
  };
  function inspect(e) {
    if (playing || !polygons) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    const id = Gitburg.hitTest(polygons, x, y);
    if (id < 0) return hide();
    if (id !== opts.highlight) redraw();
    opts.highlight = id;
    byId('file').textContent = data.files[id];
    byId('edits').textContent = hits[id] + ' commits · ' + Gitburg.palette[Gitburg.type(data.files[id])][0];
    tip.hidden = false;
    tip.style.left = Math.max(4, Math.min(x+15, rect.width-tip.offsetWidth-8)) + 'px';
    tip.style.top = Math.max(4, y-tip.offsetHeight-12) + 'px';
  }
  canvas.onpointerdown = e => {
    if (!e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {x:e.clientX, y:e.clientY, pan:e.shiftKey, ...opts};
    hide();
  };
  canvas.onpointermove = e => {
    if (!e.isPrimary) return;
    if (!drag) return inspect(e);
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if (drag.pan) {
      opts.panX=clamp(drag.panX+dx/canvas.clientWidth,-opts.zoom*.49,opts.zoom*.49);
      opts.panY=clamp(drag.panY+dy/canvas.clientHeight,-opts.zoom*.49,opts.zoom*.49);
    } else {
      opts.angle = drag.angle + dx*.007;
      opts.pitch = clamp(drag.pitch + dy*.0024,.28,.8);
    }
    redraw();
  };
  canvas.onpointerup = e => {
    if (!drag || !e.isPrimary) return;
    if (Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4) inspect(e);
    drag = null;
  };
  canvas.onpointercancel = () => { drag = null; hide(); };
  canvas.onpointerleave = e => { if (!drag && e.pointerType === 'mouse') hide(); };

  byId('save').onclick = () => {
    const out = document.createElement('canvas');
    out.width = 1920; out.height = 1200;
    Gitburg.draw(out.getContext('2d'), out.width, out.height, layout, hits, {...opts, highlight: -1});
    out.toBlob(blob => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'gitburg-' + range.value + '.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    });
  };
  window.addEventListener('resize', () => { hide(); redraw(); });
  filter(-1);
  seek(total);
})();
