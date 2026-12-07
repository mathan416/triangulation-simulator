import assert from 'node:assert/strict';
import { test } from 'node:test';
import { voronoiEdges } from '../src/analysis/voronoi.ts';
import { canonicalEdges, euclidean } from '../src/geometry/points.ts';
import { delaunayDivideAndConquer } from '../src/triangulation/delaunay-divide-conquer.ts';
import { delaunayByFlipping, sweepTriangulation } from '../src/triangulation/edge-flip.ts';
import { greedyTriangulation } from '../src/triangulation/greedy.ts';
import { assertDelaunay, assertTriangulation, grid, randomPoints, regularPolygon } from './helpers.ts';

test('sweep triangulation is a valid triangulation (incl. collinear starts and grids)', () => {
  const cases = [
    randomPoints(200, 1),
    randomPoints(100, 2, 30, true),
    grid(7, 6),
    [...Array.from({ length: 6 }, (_, k) => ({ x: 0, y: k * 10 })), { x: 5, y: 3 }, { x: -5, y: 40 }],
    [...Array.from({ length: 6 }, (_, k) => ({ x: k, y: 0 })), { x: 2, y: -4 }, { x: 9, y: 1 }],
    Array.from({ length: 5 }, (_, k) => ({ x: k, y: 2 * k })),
  ];
  for (const pts of cases) assertTriangulation(pts, sweepTriangulation(pts));
});

test('Lawson flipping reaches the Delaunay triangulation', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const pts = randomPoints(20 + seed * 8, seed);
    const r = delaunayByFlipping(pts);
    assertTriangulation(pts, r);
    assertDelaunay(pts, r);
    assert.deepEqual(r.edges, delaunayDivideAndConquer(pts).edges, `seed ${seed}`);
    assert.ok(r.flips > 0);
  }
});

test('flipping terminates and is Delaunay on cocircular inputs', () => {
  for (const pts of [grid(9, 9), regularPolygon(40), randomPoints(150, 9, 20, true)]) {
    const r = delaunayByFlipping(pts);
    assertTriangulation(pts, r);
    assertDelaunay(pts, r);
  }
});

test('flipping from the greedy triangulation also reaches Delaunay', () => {
  const pts = randomPoints(80, 4);
  const start = greedyTriangulation(pts).triangles;
  const r = delaunayByFlipping(pts, { initial: start });
  assert.deepEqual(r.edges, delaunayDivideAndConquer(pts).edges);
});

test('flip observer replays to the final triangulation', () => {
  const pts = randomPoints(60, 11);
  const edges = new Set<string>();
  const key = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);
  const r = delaunayByFlipping(pts, {
    observer: {
      onStart: (tris) => tris.forEach(([a, b, c]) => [key(a, b), key(b, c), key(c, a)].forEach((k) => edges.add(k))),
      onFlip: ([a, b], [c, d]) => {
        assert.ok(edges.delete(key(a, b)));
        edges.add(key(c, d));
      },
    },
  });
  assert.deepEqual([...edges].sort(), r.edges.map(([a, b]) => `${a},${b}`).sort());
});

test('Voronoi: vertices are equidistant from their sites; one Voronoi edge per Delaunay edge', () => {
  const pts = randomPoints(120, 3);
  const dt = delaunayDivideAndConquer(pts);
  const v = voronoiEdges(pts, dt.triangles);
  assert.equal(v.length, dt.edges.length);
  assert.deepEqual(canonicalEdges(v.map((e) => e.sites)), dt.edges);
  for (const e of v) {
    const [a, b] = e.sites;
    const da = euclidean(e.from, pts[a]!), db = euclidean(e.from, pts[b]!);
    assert.ok(Math.abs(da - db) < 1e-6 * Math.max(1, da), 'from is equidistant from both sites');
    if (e.to) assert.ok(Math.abs(euclidean(e.to, pts[a]!) - euclidean(e.to, pts[b]!)) < 1e-6 * Math.max(1, da));
    else {
      // An unbounded edge moves away from both sites, staying equidistant.
      const far = { x: e.from.x + e.direction!.x * 1e4, y: e.from.y + e.direction!.y * 1e4 };
      assert.ok(euclidean(far, pts[a]!) > da);
      assert.ok(Math.abs(euclidean(far, pts[a]!) - euclidean(far, pts[b]!)) < 1e-6 * euclidean(far, pts[a]!));
    }
  }
});

test('Voronoi of collinear points is a family of parallel bisector lines', () => {
  const pts = Array.from({ length: 4 }, (_, k) => ({ x: k * 10, y: 0 }));
  const dt = delaunayDivideAndConquer(pts);
  const v = voronoiEdges(pts, dt.triangles, dt.edges);
  assert.equal(v.length, 6);
  assert.ok(v.every((e) => e.direction && Math.abs(e.direction.x) < 1e-12));
});

test('divide-and-conquer observer: replaying adds and deletes gives the final edges', () => {
  const pts = randomPoints(300, 21);
  const edges = new Set<string>();
  const key = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);
  let merges = 0;
  const r = delaunayDivideAndConquer(pts, {
    onAddEdge: (a, b) => edges.add(key(a, b)),
    onDeleteEdge: (a, b) => assert.ok(edges.delete(key(a, b))),
    onMergeStart: (l, rt) => {
      merges++;
      assert.ok(Math.max(...l.map((i) => pts[i]!.x)) <= Math.min(...rt.map((i) => pts[i]!.x)), 'halves split by x');
    },
  });
  assert.deepEqual([...edges].sort(), r.edges.map(([a, b]) => `${a},${b}`).sort());
  assert.ok(merges > 50);
});
