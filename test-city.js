'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const city = require('./city');

test('Stable demo and one lot per path', () => {
  const d = city.demo();
  assert.deepEqual(d, city.demo());
  const grid = city.plan(d);
  assert.equal(new Set(grid.lots.map(l => l.id)).size, d.files.length);
  assert.equal(new Set(grid.lots.map(l => [l.x,l.y].join(','))).size, grid.lots.length);
});

test('Playback can rewind past a commit with no paths', () => {
  const d = {files:['a', 'b', 'c'], commits:[['d',1],['d'],['d',1,2]]};
  assert.deepEqual(city.counts(d,3), [0,2,1]);
  assert.deepEqual(city.counts(d,2), [0,1,0]);
  assert.deepEqual(city.counts(d,0), [0,0,0]);
});

test('Picking respects the visible face at a crossing', () => {
  const surface = [[0,0],[4,0],[4,4],[0,4]];
  const shapes = [0,1].map(id => ({id, surfaces:[surface]}));
  assert.equal(city.hitTest(shapes,2,3),1);
  assert.equal(city.hitTest(shapes,7,9),-1);
});

test('Camera fit keeps buildings visible even in a tiny repository', () => {
  const ctx = new Proxy({}, {get: () => () => ({addColorStop(){}})});
  for (const n of [1,2,6,9,10,106,196]) {
    const data = {files:Array(n).fill('a.md'), commits:[['d', ...Array(n).keys()]]};
    const layout = city.plan(data), hits = city.counts(data,1);
    for (const angle of [0,1,2.4,4.7,6]) {
      const polygons = city.draw(ctx,360,470,layout,hits,{angle});
      assert.equal(polygons.length,n);
      assert.ok(polygons.every(p => p.surfaces.every(face =>
        face.every(([x,y]) => x>=0 && x<=360 && y>=0 && y<=470))));
    }
  }
});

test('Piers and parks never take a file, even near a square boundary', () => {
  for (let n=1;n<=196;n++) {
    const data={files:Array(n).fill('a.md'),commits:[['d', ...Array(n).keys()]]};
    const layout=city.plan(data);
    assert.equal(layout.lots.length,n);
    assert.equal(layout.lots.filter(c=>c.pier).length,0);
    assert.equal(layout.cells.filter(c=>c.pier).length,layout.bridges.length*2);
    assert.deepEqual(layout.lots.map(c=>c.id).sort((a,b)=>a-b), [...Array(n).keys()]);
    assert.ok(layout.heightOf(1)<layout.heightOf(2));
  }
});

test('Time of day changes only the colors, leaving the same picking geometry', () => {
  const d=city.demo(), layout=city.plan(d), hits=city.counts(d,97);
  const ctx=new Proxy({}, {get: () => () => ({addColorStop(){}})});
  const draw=night=>city.draw(ctx,900,520,layout,hits,{angle:3.58,pitch:.7,night});
  assert.deepEqual(draw(true),draw(false));
});
