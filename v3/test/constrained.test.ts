import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CrossingConstraintsError } from '../src/geometry/constraints.ts';
import { inCircle } from '../src/geometry/predicates.ts';
import { edgesConflict } from '../src/geometry/segments.ts';
import type { Edge, Point, Triangle } from '../src/geometry/types.ts';
import { constrainedDelaunay } from '../src/triangulation/constrained-delaunay.ts';
import { delaunayDivideAndConquer } from '../src/triangulation/delaunay-divide-conquer.ts';
import { earClipping } from '../src/triangulation/ear-clipping.ts';
import { greedyTriangulation } from '../src/triangulation/greedy.ts';
import { assertTriangulation, grid, randomPoints, rng } from './helpers.ts';

/** Random set of non-crossing constraints among the points. */
function randomConstraints(points: Point[], count: number, seed: number): Edge[] {
  const r = rng(seed);
  const out: Edge[] = [];
  for (let tries = 0; out.length < count && tries < count * 50; tries++) {
    const a = Math.floor(r() * points.length), b = Math.floor(r() * points.length);
    if (a === b) continue;
    if (out.some(([c, d]) => edgesConflict(points, a, b, c, d))) continue;
    // Avoid constraints passing through other points (tested separately).
    out.push(a < b ? [a, b] : [b, a]);
  }
  return out;
}

const key = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);

/** A triangulation is the CDT iff every unconstrained interior edge is locally Delaunay. */
function assertConstrainedDelaunay(points: Point[], triangles: readonly Triangle[], constrained: readonly Edge[]): void {
  const fixed = new Set(constrained.map(([a, b]) => key(a, b)));
  const apex = new Map<string, number>();
  for (const [a, b, c] of triangles) {
    apex.set(`${a},${b}`, c);
    apex.set(`${b},${c}`, a);
    apex.set(`${c},${a}`, b);
  }
  for (const [a, b, c] of triangles) {
    for (const [x, y, z] of [[a, b, c], [b, c, a], [c, a, b]] as const) {
      if (fixed.has(key(x, y))) continue;
      const w = apex.get(`${y},${x}`);
      if (w === undefined) continue;
      assert.notEqual(inCircle(points[x]!, points[y]!, points[z]!, points[w]!), 1, `edge ${x}-${y} is not locally Delaunay`);
    }
  }
}

function polygonArea2(poly: readonly Point[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!, q = poly[(i + 1) % poly.length]!;
    s += p.x * q.y - q.x * p.y;
  }
  return s;
}

function trianglesArea2(points: readonly Point[], tris: readonly Triangle[]): number {
  return tris.reduce((s, [a, b, c]) => s + polygonArea2([points[a]!, points[b]!, points[c]!]), 0);
}

test('CDT with no constraints equals the Delaunay triangulation', () => {
  const pts = randomPoints(200, 5);
  const cdt = constrainedDelaunay(pts, []);
  assert.deepEqual(cdt.triangles, delaunayDivideAndConquer(pts).triangles);
});

test('CDT on random points with random constraints', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const pts = randomPoints(30 + seed * 4, seed);
    const cons = randomConstraints(pts, 5 + (seed % 15), seed + 1000);
    const t = constrainedDelaunay(pts, cons);
    assertTriangulation(pts, t);
    const edgeSet = new Set(t.edges.map(([a, b]) => key(a, b)));
    for (const [a, b] of cons) assert.ok(edgeSet.has(key(a, b)), `constraint ${a}-${b} missing (seed ${seed})`);
    assertConstrainedDelaunay(pts, t.triangles, t.constrainedEdges);
  }
});

test('CDT on integer grids (cocircular everywhere) with long constraints', () => {
  const pts = grid(10, 10, 10);
  // Diagonals avoiding grid points: (0,0)-(30,10) passes through no other grid point.
  const at = (x: number, y: number) => pts.findIndex((p) => p.x === x && p.y === y);
  const cons: Edge[] = [[at(0, 0), at(30, 10)], [at(90, 0), at(80, 30)], [at(0, 90), at(70, 60)], [at(10, 20), at(80, 50)]];
  const t = constrainedDelaunay(pts, cons);
  assertTriangulation(pts, t);
  assertConstrainedDelaunay(pts, t.triangles, t.constrainedEdges);
});

test('constraints through other points are split there', () => {
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 30, y: 0 }, { x: 15, y: 10 }, { x: 15, y: -10 }];
  const t = constrainedDelaunay(pts, [[0, 3]]);
  assert.deepEqual(t.constrainedEdges, [[0, 1], [1, 2], [2, 3]]);
  assertTriangulation(pts, t);
});

test('crossing constraints are rejected (v1 silently produced crossings)', () => {
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 10, y: 0 }, { x: 0, y: 10 }];
  assert.throws(() => constrainedDelaunay(pts, [[0, 1], [2, 3]]), CrossingConstraintsError);
  assert.throws(() => greedyTriangulation(pts, { constraints: [[0, 1], [2, 3]] }), CrossingConstraintsError);
});

test('insideOnly triangulates a polygon, matching ear clipping in area', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const r = rng(seed);
    const n = 6 + (seed % 30);
    const poly = Array.from({ length: n }, (_, k) => {
      const t = ((k + 0.1 + 0.8 * r()) * 2 * Math.PI) / n, rad = 100 + r() * 900;
      return { x: Math.round(Math.cos(t) * rad), y: Math.round(Math.sin(t) * rad) };
    });
    const ring: Edge[] = poly.map((_, k) => [k, (k + 1) % n]);
    const cdt = constrainedDelaunay(poly, ring, { insideOnly: true });
    assert.equal(cdt.triangles.length, n - 2, `seed ${seed}`);
    assert.equal(trianglesArea2(poly, cdt.triangles), Math.abs(polygonArea2(poly)));
    assert.equal(trianglesArea2(poly, earClipping(poly).triangles), Math.abs(polygonArea2(poly)));
  }
});

test('insideOnly with a hole and an interior point', () => {
  const outer = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
  const hole = [{ x: 30, y: 30 }, { x: 70, y: 30 }, { x: 70, y: 70 }, { x: 30, y: 70 }];
  const pts = [...outer, ...hole, { x: 15, y: 50 }];
  const cons: Edge[] = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4]];
  const t = constrainedDelaunay(pts, cons, { insideOnly: true });
  assert.equal(trianglesArea2(pts, t.triangles), 2 * (100 * 100 - 40 * 40));
  for (const [a, b, c] of t.triangles) {
    const cx = (pts[a]!.x + pts[b]!.x + pts[c]!.x) / 3, cy = (pts[a]!.y + pts[b]!.y + pts[c]!.y) / 3;
    assert.ok(!(cx > 30 && cx < 70 && cy > 30 && cy < 70), 'no triangle inside the hole');
  }
});

test('constrained greedy keeps every constraint and is a triangulation', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const pts = randomPoints(40, seed);
    const cons = randomConstraints(pts, 8, seed + 77);
    const t = greedyTriangulation(pts, { constraints: cons });
    assertTriangulation(pts, t);
    const edgeSet = new Set(t.edges.map(([a, b]) => key(a, b)));
    for (const [a, b] of cons) assert.ok(edgeSet.has(key(a, b)));
  }
});

test('collinear point set with constraints', () => {
  const pts = Array.from({ length: 5 }, (_, k) => ({ x: k, y: k }));
  const t = constrainedDelaunay(pts, [[0, 4]]);
  assert.equal(t.triangles.length, 0);
  assert.equal(t.constrainedEdges.length, 4);
});
