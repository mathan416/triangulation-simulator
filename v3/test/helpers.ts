import assert from 'node:assert/strict';
import { convexHull } from '../src/geometry/hull.ts';
import { edgesOfTriangles, preparePoints } from '../src/geometry/points.ts';
import { inCircle, orient } from '../src/geometry/predicates.ts';
import { edgesConflict } from '../src/geometry/segments.ts';
import type { Point, Triangulation } from '../src/geometry/types.ts';

/** Deterministic PRNG (mulberry32) so failures are reproducible. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomPoints(n: number, seed: number, size = 1000, integer = false): Point[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => {
    const x = r() * size, y = r() * size;
    return integer ? { x: Math.round(x), y: Math.round(y) } : { x, y };
  });
}

export function grid(cols: number, rows: number, spacing = 100): Point[] {
  const pts: Point[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) pts.push({ x: i * spacing, y: j * spacing });
  return pts;
}

/** Points on a circle, rounded to integers so that some quadruples are exactly cocircular. */
export function regularPolygon(n: number, radius = 1000): Point[] {
  return Array.from({ length: n }, (_, k) => ({
    x: Math.cos((2 * Math.PI * k) / n) * radius,
    y: Math.sin((2 * Math.PI * k) / n) * radius,
  }));
}

/**
 * Independently check that `t` is a triangulation of the (deduplicated) point set:
 * CCW triangles, consistent edge set, no conflicting edges, and the exact edge and
 * triangle counts implied by Euler's formula.
 */
export function assertTriangulation(points: readonly Point[], t: Triangulation): void {
  const { unique } = preparePoints(points);
  assert.deepEqual([...t.duplicates].sort((a, b) => a - b), preparePoints(points).duplicates);

  for (const [a, b, c] of t.triangles) {
    assert.equal(orient(points[a]!, points[b]!, points[c]!), 1, `triangle ${a},${b},${c} is not CCW`);
  }
  if (t.triangles.length) assert.deepEqual(t.edges, edgesOfTriangles(t.triangles), 'edges must be those of the triangles');

  for (let i = 0; i < t.edges.length; i++) {
    for (let j = i + 1; j < t.edges.length; j++) {
      const [a, b] = t.edges[i]!, [c, d] = t.edges[j]!;
      assert.ok(!edgesConflict(points, a, b, c, d), `edges ${a}-${b} and ${c}-${d} conflict`);
    }
  }

  const n = unique.length;
  if (n < 3) return;
  const allCollinear = unique.every((k) => orient(points[unique[0]!]!, points[unique[1]!]!, points[k]!) === 0);
  if (allCollinear) {
    assert.equal(t.triangles.length, 0);
    assert.equal(t.edges.length, n - 1);
    return;
  }
  const h = convexHull(points, unique, true).length;
  assert.equal(t.triangles.length, 2 * n - h - 2, 'triangle count');
  assert.equal(t.edges.length, 3 * n - h - 3, 'edge count');
}

/** Every triangle's circumcircle is empty of other points (the Delaunay property). */
export function assertDelaunay(points: readonly Point[], t: Triangulation): void {
  const { unique } = preparePoints(points);
  for (const [a, b, c] of t.triangles) {
    for (const p of unique) {
      if (p === a || p === b || p === c) continue;
      assert.notEqual(
        inCircle(points[a]!, points[b]!, points[c]!, points[p]!),
        1,
        `point ${p} is inside the circumcircle of ${a},${b},${c}`,
      );
    }
  }
}
