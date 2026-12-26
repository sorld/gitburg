'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const dataset = JSON.parse(byId('dataset').textContent);
  const data = dataset || Gitburg.demo();
  const layout = Gitburg.plan(data);
  const canvas = byId('city'), ctx = canvas.getContext('2d');
  const range = byId('range'), tip = byId('tip');
  const opts = {angle: 0.66, zoom: 1, filter: -1, highlight: -1};
  const total = data.commits.length;
  let hits, polygons, drag, playing = false, started, startStep, queued = false;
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
    byId('changes').textContent = step;
    byId('step').textContent = step + ' / ' + total;
    byId('current').textContent = data.commits[step-1][0];
    redraw();
  }
  function pause() {
    playing = false;
    byId('play').textContent = '▶';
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
    byId('play').textContent = 'Ⅱ';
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
  function zoom(factor) {
    hide();
    opts.zoom = Math.max(0.55, Math.min(2.8, opts.zoom * factor));
    redraw();
  }
  byId('plus').onclick = () => zoom(1.19);
  byId('minus').onclick = () => zoom(1/1.19);
  byId('reset').onclick = () => {
    opts.angle = 0.66; opts.zoom = 1;
    hide(); filter(-1);
  };
  canvas.onkeydown = e => {
    if (e.key === '+' || e.key === '=') return zoom(1.19);
    if (e.key === '-') return zoom(1/1.19);
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault(); hide();
    opts.angle += e.key === 'ArrowLeft' ? -0.13 : 0.13;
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
    drag = {x:e.clientX, angle:opts.angle};
    hide();
  };
  canvas.onpointermove = e => {
    if (!e.isPrimary) return;
    if (!drag) return inspect(e);
    opts.angle = drag.angle + (e.clientX-drag.x) * 0.009;
    redraw();
  };
  canvas.onpointerup = e => {
    if (!drag || !e.isPrimary) return;
    if (Math.abs(e.clientX-drag.x)<4) inspect(e);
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
