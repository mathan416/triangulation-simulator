import assert from 'node:assert/strict';
import { test } from 'node:test';
import { euclidean } from '../src/geometry/points.ts';
import { edgesConflict } from '../src/geometry/segments.ts';
import { greedyTriangulation } from '../src/triangulation/greedy.ts';
import { delaunayDivideAndConquer } from '../src/triangulation/delaunay-divide-conquer.ts';
import type { Point } from '../src/geometry/types.ts';
import { assertTriangulation, grid, randomPoints } from './helpers.ts';

/**
 * The defining property of the greedy triangulation: every pair NOT in it is
 * blocked by a kept edge that is no longer than it.
 */
function assertGreedyProperty(points: Point[], edges: readonly (readonly [number, number])[]): void {
  const kept = new Set(edges.map(([a, b]) => `${a},${b}`));
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      if (kept.has(`${i},${j}`)) continue;
      const len = euclidean(points[i]!, points[j]!);
      const blocker = edges.find(
        ([a, b]) => euclidean(points[a]!, points[b]!) <= len && edgesConflict(points, i, j, a, b),
      );
      assert.ok(blocker, `pair ${i}-${j} is not blocked by any shorter kept edge`);
    }
  }
}

test('greedy produces a triangulation with the greedy property', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const pts = randomPoints(10 + seed * 5, seed);
    const t = greedyTriangulation(pts);
    assertTriangulation(pts, t);
    assertGreedyProperty(pts, t.edges);
  }
});

test('greedy differs from Delaunay where it should', () => {
  // Convex kite: diagonal 0–1 (length 10) is shortest, but the angles opposite it sum to
  // more than 180°, so Delaunay uses the long diagonal 2–3 (length 21) instead.
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 1 }, { x: 5, y: -20 }];
  const g = greedyTriangulation(pts);
  const d = delaunayDivideAndConquer(pts);
  assertTriangulation(pts, g);
  assertGreedyProperty(pts, g.edges);
  assert.deepEqual(g.edges, [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3]]);
  assert.deepEqual(d.edges, [[0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]);
});

test('greedy: collinear points, grids and duplicates', () => {
  for (const pts of [
    Array.from({ length: 6 }, (_, k) => ({ x: k, y: 2 * k })),
    grid(5, 4),
    [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 10 }],
  ]) {
    const t = greedyTriangulation(pts);
    assertTriangulation(pts, t);
  }
});

test('greedy never emits an edge twice (v1 stored every edge twice)', () => {
  const pts = randomPoints(60, 99);
  const t = greedyTriangulation(pts);
  const keys = t.edges.map(([a, b]) => `${a},${b}`);
  assert.equal(new Set(keys).size, keys.length);
});
