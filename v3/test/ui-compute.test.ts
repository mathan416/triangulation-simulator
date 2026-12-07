import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { animationSupport, compute, MAX_FRAMES, recordAnimation, recordFrames } from '../src/ui/compute.ts';
import { parseDocument, toJson } from '../src/ui/io.ts';
import { addConstraint, addPoint, deletePoint, emptyDoc, generate, History, METHODS, type DocState } from '../src/ui/model.ts';

const sample = (method: DocState['method']): DocState => ({ ...emptyDoc(method), ...generate('polygon', 30, 7), insideOnly: true });

test('every method computes without error on a polygon document', () => {
  for (const { id } of METHODS) {
    const r = compute(sample(id));
    assert.equal(r.error, null, `${id}: ${r.error}`);
    if (id !== 'none') assert.ok(r.triangles.length > 0, id);
  }
});

test('animations end in the same state as the computed result', () => {
  for (const id of ['delaunay-bw', 'delaunay-dc', 'delaunay-flip', 'greedy', 'greedy-constrained', 'cdt', 'ear-clipping', 'delaunay-1998', 'greedy-1998', 'cdt-1998', 'greedy-constrained-1998'] as const) {
    const doc = sample(id);
    const frames = recordFrames(doc);
    assert.ok(frames.length > 2, id);
    const last = frames.at(-1)!;
    const edges = last.edges.slice(0, last.edgeCount ?? last.edges.length).map(([a, b]) => (a < b ? `${a},${b}` : `${b},${a}`));
    const expected = compute(doc).edges.map(([a, b]) => `${a},${b}`);
    // Ear clipping frames also draw the polygon ring; every result edge must be present.
    for (const e of expected) assert.ok(edges.includes(e), `${id}: final frame lacks edge ${e}`);
    if (id !== 'ear-clipping' && !id.endsWith('-1998')) assert.equal(new Set(edges).size, expected.length, id);
  }
});

test('errors are reported, not thrown (crossing constraints, non-simple polygon)', () => {
  let doc = emptyDoc('cdt');
  for (const p of [{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 10, y: 0 }, { x: 0, y: 10 }]) doc = addPoint(doc, p);
  doc = addConstraint(addConstraint(doc, 0, 1), 2, 3);
  assert.match(compute(doc).error ?? '', /cross/);
  assert.match(compute({ ...doc, method: 'ear-clipping' }).error ?? '', /sides cross/);
});

test('deleting a point renumbers constraints', () => {
  let doc = emptyDoc('cdt');
  for (let k = 0; k < 5; k++) doc = addPoint(doc, { x: k * 10, y: (k % 2) * 10 });
  doc = addConstraint(addConstraint(doc, 0, 1), 3, 4);
  doc = deletePoint(doc, 1);
  assert.deepEqual(doc.constraints, [[2, 3]]);
});

test('history: undo / redo / coalesce', () => {
  const h = new History(emptyDoc());
  h.push(addPoint(h.current, { x: 1, y: 1 }));
  h.push({ ...h.current, points: [{ x: 2, y: 2 }] }, false);
  h.push({ ...h.current, points: [{ x: 3, y: 3 }] }, true);
  assert.ok(h.undo());
  assert.deepEqual(h.current.points, [{ x: 1, y: 1 }]);
  assert.ok(h.redo());
  assert.deepEqual(h.current.points, [{ x: 3, y: 3 }]);
});

test('JSON round trip and v1 import', () => {
  const doc = sample('cdt');
  assert.deepEqual(parseDocument(new TextEncoder().encode(toJson(doc))).doc, doc);
  const v1 = parseDocument(readFileSync(new URL('../../v1/Triang1', import.meta.url)));
  assert.equal(v1.doc.points.length, 4);
  assert.match(v1.note, /1998 document \(March build\)/);
});

test('an empty "inside only" result is explained rather than silently blank', () => {
  let doc: DocState = { ...emptyDoc('cdt'), insideOnly: true };
  for (const p of [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]) doc = addPoint(doc, p);
  doc = addConstraint(addConstraint(doc, 0, 1), 1, 2); // open polyline
  const r = compute(doc);
  assert.equal(r.triangles.length, 0);
  assert.match(r.warning ?? '', /no constraint loop is closed/);
  const closed = addConstraint(addConstraint(doc, 2, 3), 3, 0);
  assert.equal(compute(closed).warning, null);
  assert.equal(compute(closed).triangles.length, 2);
});

test('terrain heights follow the points through edits and survive a save', async () => {
  const { applyTerrain, movePoint, removeTerrain } = await import('../src/ui/model.ts');
  const { terrainFunction } = await import('../src/analysis/terrain.ts');
  let doc: DocState = { ...emptyDoc('delaunay-dc'), ...generate('terrain', 30, 4) };
  doc = applyTerrain(doc, 'hills', 77);
  const f = terrainFunction('hills', 77);
  const onGround = (d: DocState) => d.points.every((p, i) => Math.abs(d.heights![i]! - f(p.x, p.y)) < 1e-9);
  assert.ok(onGround(doc));
  doc = addPoint(doc, { x: 500, y: 400 });
  doc = movePoint(doc, 3, { x: 123, y: 456 });
  doc = deletePoint(doc, 0);
  assert.equal(doc.heights!.length, doc.points.length);
  assert.ok(onGround(doc));
  const r = compute(doc);
  assert.ok(r.notes.some(([k]) => k === 'Height error (RMS)'));
  assert.deepEqual(parseDocument(new TextEncoder().encode(toJson(doc))).doc, doc);
  // 3D distances: every edge weight is at least its 2D length.
  const flat = compute(doc).graph, hilly = compute(doc, { use3D: true }).graph;
  hilly.adjacency.forEach((adj, v) => adj.forEach(([, w], k) => assert.ok(w >= flat.adjacency[v]![k]![1] - 1e-12)));
  assert.equal(removeTerrain(doc).heights, null);
});

test('every shading mode produces a legend and no errors', async () => {
  const { computeShading, SHADE_MODES } = await import('../src/ui/shading.ts');
  const { applyTerrain } = await import('../src/ui/model.ts');
  const doc = applyTerrain({ ...emptyDoc('cdt'), ...generate('polygon', 25, 3) }, 'volcano', 5);
  const result = compute(doc);
  for (const { id } of SHADE_MODES) {
    const s = computeShading({ mode: id, doc, result, source: 0, compareWith: 'greedy', use3D: false });
    if (id === 'none') assert.equal(s.legend, null);
    else assert.ok(s.legend?.title, id);
    if (s.triangleFill) assert.equal(s.triangleFill.length, result.triangles.length, id);
  }
});

test('animation is available for every method, whatever the size', () => {
  for (const { id } of METHODS) {
    const doc: DocState = { ...emptyDoc(id), ...generate('uniform', 50, 2) };
    if (id === 'none') assert.match(animationSupport(doc) ?? '', /Choose a triangulation method/);
    else assert.equal(animationSupport(doc), null, id);
  }
  assert.match(animationSupport({ ...emptyDoc('delaunay-dc'), ...generate('uniform', 2, 1) }) ?? '', /at least 3/);
});

test('large inputs are animated in at most MAX_FRAMES frames, ending at the result', () => {
  const cases: [DocState['method'], DocState][] = [
    ['delaunay-dc', { ...emptyDoc('delaunay-dc'), ...generate('uniform', 2000, 5) }],
    ['delaunay-bw', { ...emptyDoc('delaunay-bw'), ...generate('uniform', 2000, 6) }],
    ['delaunay-flip', { ...emptyDoc('delaunay-flip'), ...generate('uniform', 2000, 7) }],
    ['cdt', { ...emptyDoc('cdt'), ...generate('polygon', 800, 8), insideOnly: true }],
    ['ear-clipping', { ...emptyDoc('ear-clipping'), ...generate('polygon', 1500, 9) }],
    ['greedy', { ...emptyDoc('greedy'), ...generate('uniform', 400, 10) }],
    ['cdt-1998', { ...emptyDoc('cdt-1998'), ...generate('polygon', 120, 11) }],
    ['greedy-1998', { ...emptyDoc('greedy-1998'), ...generate('uniform', 120, 12) }],
  ];
  for (const [id, doc] of cases) {
    const rec = recordAnimation(doc);
    assert.ok(rec.frames.length >= 2 && rec.frames.length <= MAX_FRAMES + 2, `${id}: ${rec.frames.length} frames`);
    if (rec.steps > MAX_FRAMES) assert.ok(rec.stride > 1 && rec.steps > rec.frames.length, `${id}: expected thinning for ${rec.steps} steps`);
    else assert.equal(rec.stride, 1, `${id}: ${rec.steps} steps fit without thinning`);
    // The final frame shows the finished triangulation.
    const last = rec.frames.at(-1)!;
    const got = new Set(last.edges.slice(0, last.edgeCount ?? last.edges.length).map(([a, b]) => (a < b ? `${a},${b}` : `${b},${a}`)));
    for (const [a, b] of compute(doc).edges) assert.ok(got.has(`${a},${b}`), `${id}: final frame lacks ${a}-${b}`);
  }
});

test('generated polygons are always simple, at any size', async () => {
  const { earClipping } = await import('../src/triangulation/ear-clipping.ts');
  for (const n of [3, 10, 150, 151, 500, 1500, 3000]) {
    for (const seed of [1, 2, 3]) {
      const { points } = generate('polygon', n, seed);
      assert.doesNotThrow(() => earClipping(points), `${n} vertices, seed ${seed}`);
    }
  }
});

test('shading has something to fill everywhere for modern methods; 1998 holes are reported', async () => {
  const { computeShading } = await import('../src/ui/shading.ts');
  for (const kind of ['uniform', 'grid', 'circle'] as const) {
    const g = generate(kind, 60, 4);
    for (const id of ['delaunay-dc', 'delaunay-bw', 'delaunay-flip', 'greedy', 'cdt'] as const) {
      const r = compute({ ...emptyDoc(id), ...g, constraints: [] });
      assert.equal(r.gaps, null, id);
      const s = computeShading({ mode: 'quality', doc: { ...emptyDoc(id), ...g }, result: r, source: null, compareWith: 'greedy', use3D: false });
      assert.equal(s.triangleFill?.length, r.triangles.length, id);
      assert.ok(s.triangleFill!.every((c) => c !== null), `${id} on ${kind}: every triangle gets a colour`);
    }
  }
  // The grid is all ties: the 1998 Delaunay keeps crossing diagonals and loses edges in its clean-up.
  const g = generate('grid', 80, 1);
  const doc = { ...emptyDoc('delaunay-1998'), ...g };
  const r = compute(doc);
  assert.ok(r.gaps !== null && r.gaps > 0 && r.gaps < 0.3, `gaps ${r.gaps}`);
  assert.ok(r.notes.some(([k]) => k === 'Area with no triangle'));
  const s = computeShading({ mode: 'quality', doc, result: r, source: null, compareWith: 'greedy', use3D: false });
  assert.match(s.legend?.note ?? '', /Blank areas: the 1998 program left no triangle there/);
  // On ordinary random points almost all of the hull is covered.
  const u = compute({ ...emptyDoc('delaunay-1998'), ...generate('uniform', 80, 2) });
  assert.ok((u.gaps ?? 0) < 0.01, `uniform gaps ${u.gaps}`);
});

test('"spanning ratio from a point" and "difference" shade every triangle', async () => {
  const { computeShading } = await import('../src/ui/shading.ts');
  const doc = { ...emptyDoc('delaunay-dc'), ...generate('uniform', 50, 3) };
  const result = compute(doc);
  for (const mode of ['stretch-from', 'difference'] as const) {
    const s = computeShading({ mode, doc, result, source: null, compareWith: 'greedy', use3D: false });
    assert.equal(s.triangleFill?.length, result.triangles.length, mode);
    assert.ok(s.triangleFill!.every((c) => c !== null), mode);
  }
  const s = computeShading({ mode: 'stretch-from', doc, result, source: null, compareWith: 'greedy', use3D: false });
  assert.match(s.legend?.note ?? '', /starting from the middle point/);
});
