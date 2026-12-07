import assert from 'node:assert/strict';
import { test } from 'node:test';
import { earClipping } from '../src/triangulation/ear-clipping.ts';
import { InvalidInputError } from '../src/geometry/points.ts';
import { orient } from '../src/geometry/predicates.ts';
import { edgesConflict } from '../src/geometry/segments.ts';
import type { Point } from '../src/geometry/types.ts';
import { rng } from './helpers.ts';

/** Random star-shaped (hence simple) polygon, counter-clockwise. */
function starPolygon(n: number, seed: number): Point[] {
  const r = rng(seed);
  // One vertex per angular slot keeps the polygon simple even after rounding to integers.
  const slot = (2 * Math.PI) / n;
  const angles = Array.from({ length: n }, (_, k) => (k + 0.1 + 0.8 * r()) * slot);
  return angles.map((t) => {
    const radius = 100 + r() * 900;
    return { x: Math.round(Math.cos(t) * radius), y: Math.round(Math.sin(t) * radius) };
  });
}

function twiceArea(poly: readonly Point[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!, q = poly[(i + 1) % poly.length]!;
    s += p.x * q.y - q.x * p.y;
  }
  return s;
}

function assertPolygonTriangulation(poly: Point[]): void {
  const t = earClipping(poly);
  const n = poly.length - t.duplicates.length;
  assert.equal(t.triangles.length, n - 2);
  // Areas add up exactly (integer coordinates) and every triangle is CCW.
  let sum = 0;
  for (const [a, b, c] of t.triangles) {
    assert.equal(orient(poly[a]!, poly[b]!, poly[c]!), 1);
    sum += twiceArea([poly[a]!, poly[b]!, poly[c]!]);
  }
  assert.equal(sum, Math.abs(twiceArea(poly)));
  // Diagonals never cross polygon edges or each other.
  for (let i = 0; i < t.edges.length; i++) {
    for (let j = i + 1; j < t.edges.length; j++) {
      const [a, b] = t.edges[i]!, [c, d] = t.edges[j]!;
      assert.ok(!edgesConflict(poly, a, b, c, d), `edges ${a}-${b} and ${c}-${d} conflict`);
    }
  }
}

test('random simple polygons, both windings (v1 failed 1,946/2,000 clockwise)', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const poly = starPolygon(5 + (seed % 40), seed);
    assertPolygonTriangulation(poly);
    assertPolygonTriangulation([...poly].reverse());
  }
});

test('polygon with collinear (straight) vertices and a deep notch', () => {
  assertPolygonTriangulation([
    { x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 6, y: 10 },
    { x: 6, y: 1 }, { x: 4, y: 1 }, { x: 4, y: 10 }, { x: 0, y: 10 }, { x: 0, y: 5 },
  ]);
});

test('comb polygon (many reflex vertices)', () => {
  const poly: Point[] = [];
  for (let k = 0; k < 20; k++) poly.push({ x: k * 10, y: 0 }, { x: k * 10 + 5, y: 100 });
  poly.push({ x: 200, y: 0 }, { x: 200, y: -10 }, { x: 0, y: -10 });
  assertPolygonTriangulation(poly.reverse());
});

test('repeated closing vertex is ignored', () => {
  const t = earClipping([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 0 }]);
  assert.deepEqual(t.duplicates, [3]);
  assert.equal(t.triangles.length, 1);
});

test('non-simple and degenerate polygons are rejected (v1 failed silently)', () => {
  const bowtie = [{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 10, y: 0 }, { x: 0, y: 10 }];
  assert.throws(() => earClipping(bowtie), InvalidInputError);
  assert.throws(() => earClipping([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]), InvalidInputError);
  assert.throws(() => earClipping([{ x: 0, y: 0 }, { x: 1, y: 1 }]), InvalidInputError);
});
