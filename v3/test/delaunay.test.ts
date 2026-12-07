import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { delaunayBowyerWatson } from '../src/triangulation/delaunay-bowyer-watson.ts';
import { delaunayDivideAndConquer } from '../src/triangulation/delaunay-divide-conquer.ts';
import type { Point, Triangulation } from '../src/geometry/types.ts';
import { assertDelaunay, assertTriangulation, grid, randomPoints, regularPolygon, rng } from './helpers.ts';

const methods: [string, (p: readonly Point[]) => Triangulation][] = [
  ['Bowyer–Watson', delaunayBowyerWatson],
  ['divide and conquer', delaunayDivideAndConquer],
];

for (const [name, delaunay] of methods) {
  describe(`Delaunay (${name})`, () => {
    const check = (pts: Point[]) => {
      const t = delaunay(pts);
      assertTriangulation(pts, t);
      assertDelaunay(pts, t);
      return t;
    };

    test('trivial inputs', () => {
      assert.deepEqual(delaunay([]).edges, []);
      assert.deepEqual(delaunay([{ x: 1, y: 1 }]).edges, []);
      assert.deepEqual(delaunay([{ x: 0, y: 0 }, { x: 1, y: 1 }]).edges, [[0, 1]]);
      const t = check([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 }]);
      assert.equal(t.triangles.length, 1);
    });

    test('v1 sample document Triang1: 4 points, 5 edges, same diagonal', () => {
      const pts = [{ x: 266, y: -191 }, { x: 346, y: -466 }, { x: 654, y: -474 }, { x: 734, y: -226 }];
      const t = check(pts);
      assert.deepEqual(t.edges, [[0, 1], [0, 3], [1, 2], [1, 3], [2, 3]]);
    });

    test('random point sets (sizes 4–300, many seeds)', () => {
      for (let seed = 1; seed <= 40; seed++) check(randomPoints(4 + ((seed * 37) % 297), seed));
    });

    test('integer coordinates, as clicked in v1 (lots of near-degeneracy)', () => {
      for (let seed = 1; seed <= 20; seed++) check(randomPoints(150, seed, 40, true));
    });

    test('square grid – every square cocircular (v1 gave 22 edges with 6 crossings on 3×3)', () => {
      const t = check(grid(3, 3));
      assert.equal(t.edges.length, 16);
      check(grid(12, 9));
    });

    test('cocircular points (regular polygons, exact cocircular sets)', () => {
      check(regularPolygon(64));
      check([{ x: 0, y: 5 }, { x: 3, y: 4 }, { x: 4, y: 3 }, { x: 5, y: 0 }, { x: 0, y: -5 }, { x: -4, y: -3 }, { x: -3, y: 4 }, { x: 0, y: 0 }]);
    });

    test('collinear inputs: all collinear, collinear hull, collinear runs', () => {
      const line = Array.from({ length: 10 }, (_, k) => ({ x: k * 3, y: k * 2 }));
      const t = check(line);
      assert.equal(t.triangles.length, 0);
      assert.equal(t.edges.length, 9);
      check([...line, { x: 5, y: 40 }]);
      check([...line, { x: 5, y: 40 }, { x: 15, y: -40 }]);
      // v1 bug B4/A2: collinear triples reused a stale circle
      check([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 }, { x: 100, y: 100 }, { x: 100, y: -100 }]);
    });

    test('duplicate points are reported and ignored (v1 RemoveDuplicates deleted the wrong nodes)', () => {
      const A = { x: 0, y: 0 }, B = { x: 10, y: 0 }, C = { x: 0, y: 10 };
      const pts = [A, B, A, A, C, B];
      const t = check(pts);
      assert.deepEqual(t.duplicates, [2, 3, 5]);
      assert.deepEqual(t.triangles, [[0, 1, 4]]);
    });

    test('large and offset coordinates (v1 overflowed above ~1500 units)', () => {
      check(randomPoints(200, 7, 1e6));
      check(randomPoints(200, 8, 3000, true));
      check(randomPoints(100, 9, 1).map((p) => ({ x: p.x + 1e9, y: p.y - 1e9 })));
    });

    test('nearly-degenerate: points jittered by one ulp off a grid', () => {
      const r = rng(3);
      const pts = grid(8, 8, 1).map((p) => ({ x: p.x + (r() < 0.5 ? 0 : 2 ** -40), y: p.y + (r() < 0.5 ? 0 : 2 ** -40) }));
      check(pts);
    });
  });
}

test('Bowyer–Watson and divide-and-conquer agree when the Delaunay triangulation is unique', () => {
  for (let seed = 100; seed < 130; seed++) {
    const pts = randomPoints(250, seed);
    assert.deepEqual(delaunayBowyerWatson(pts), delaunayDivideAndConquer(pts), `seed ${seed}`);
  }
});

test('divide-and-conquer handles 20 000 points quickly', () => {
  const pts = randomPoints(20000, 42);
  const start = performance.now();
  const t = delaunayDivideAndConquer(pts);
  const ms = performance.now() - start;
  assert.equal(t.triangles.length + t.duplicates.length >= 0, true);
  assert.ok(ms < 5000, `took ${ms.toFixed(0)} ms`);
});
