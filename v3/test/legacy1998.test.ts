import assert from 'node:assert/strict';
import { test } from 'node:test';
import { triangulate1998 } from '../src/triangulation/legacy1998.ts';
import { delaunayDivideAndConquer } from '../src/triangulation/delaunay-divide-conquer.ts';
import { greedyTriangulation } from '../src/triangulation/greedy.ts';
import { compute } from '../src/ui/compute.ts';
import { emptyDoc, generate, type DocState } from '../src/ui/model.ts';
import { rng } from './helpers.ts';

/** Integer points at least `gap` apart, like points placed by hand in the 1998 program. */
function handPoints(n: number, seed: number, gap = 25) {
  const r = rng(seed), out: { x: number; y: number }[] = [];
  while (out.length < n) {
    const p = { x: Math.round(r() * 700), y: -Math.round(r() * 600) };
    if (out.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= gap)) out.push(p);
  }
  return out;
}

test('1998 Delaunay reproduces the triangulation saved in Triang1', () => {
  const pts = [{ x: 266, y: -191 }, { x: 346, y: -466 }, { x: 654, y: -474 }, { x: 734, y: -226 }];
  assert.deepEqual(triangulate1998(pts, [], 'delaunay').edges, [[0, 1], [0, 3], [1, 2], [1, 3], [2, 3]]);
});

test('1998 Greedy (quicksort version) gives the correct greedy triangulation', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const pts = handPoints(60, seed);
    assert.deepEqual(triangulate1998(pts, [], 'greedy').edges, greedyTriangulation(pts).edges.map(([a, b]) => [a, b]));
  }
});

test('1998 Delaunay: correct except where four points are almost cocircular (thesis 2.1.1)', () => {
  const pts = handPoints(40, 9, 40);
  const r = triangulate1998(pts, [], 'delaunay');
  const got = new Set(r.edges.map((e) => e.join('-')));
  const exact = new Set(delaunayDivideAndConquer(pts).edges.map((e) => e.join('-')));
  // Points 3, 19, 6 and 8 are cocircular to within 0.16 units. The 1998 circle test truncates
  // the centre to whole units, accepts both triangles and keeps both diagonals: the extra
  // edge 3–19 crosses the true Delaunay edge – the "edges are crossed" of section 2.1.1.
  assert.deepEqual([...exact].filter((k) => !got.has(k)), []);
  assert.deepEqual([...got].filter((k) => !exact.has(k)), ['3-19']);
  assert.ok(r.reportedRatio !== null && r.reportedRatio >= 1 && r.reportedRatio < 2);
});

test('every 1998 method runs in the app and reports its notes', () => {
  for (const method of ['delaunay-1998', 'greedy-1998', 'cdt-1998', 'greedy-constrained-1998'] as const) {
    const doc: DocState = { ...emptyDoc(method), ...generate('polygon', 20, 4) };
    const r = compute(doc);
    assert.equal(r.error, null, method);
    assert.ok(r.edges.length > 0, method);
    assert.ok(r.notes.some(([k]) => k.startsWith('Spanning ratio (as the 1998')), method);
    assert.ok(r.notes.some(([k]) => k === 'Crossing edges'), method);
  }
});
