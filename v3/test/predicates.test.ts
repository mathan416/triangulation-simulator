import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareSquaredLengths, inCircle, orient, predicateStats, resetPredicateStats } from '../src/geometry/predicates.ts';

test('orient: basic signs', () => {
  assert.equal(orient({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }), 1);
  assert.equal(orient({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 }), -1);
  assert.equal(orient({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }), 0);
});

test('orient is exact where naive floating point fails (Kettner et al. grid)', () => {
  // orient((12,12), (24,24), c) = 12 (c.y − c.x) exactly, so the true sign is sign(c.y − c.x).
  const a = { x: 12, y: 12 }, b = { x: 24, y: 24 };
  const ulp = 2 ** -53;
  let naiveWrong = 0;
  resetPredicateStats();
  for (let i = 0; i < 256; i++) {
    for (let j = 0; j < 256; j++) {
      const c = { x: 0.5 + i * ulp, y: 0.5 + j * ulp };
      const truth = Math.sign(c.y - c.x);
      assert.equal(orient(a, b, c), truth, `wrong sign at (${i}, ${j})`);
      const naive = Math.sign((a.x - c.x) * (b.y - c.y) - (a.y - c.y) * (b.x - c.x));
      if (naive !== truth) naiveWrong++;
    }
  }
  assert.ok(naiveWrong > 1000, `expected the naive formula to fail often (failed ${naiveWrong} times)`);
  assert.ok(predicateStats.orientExact > 0);
});

test('orient handles huge and tiny magnitudes without overflow or underflow', () => {
  assert.equal(orient({ x: 0, y: 0 }, { x: 1e300, y: 1e300 }, { x: 2e300, y: 2e300 }), 0);
  assert.equal(orient({ x: 0, y: 0 }, { x: 1e300, y: 0 }, { x: 0, y: 1e300 }), 1);
  assert.equal(orient({ x: 0, y: 0 }, { x: 1e-300, y: 0 }, { x: 0, y: 1e-300 }), 1);
  assert.equal(orient({ x: 0, y: 0 }, { x: 5e-324, y: 0 }, { x: 0, y: -5e-324 }), -1);
});

test('inCircle: inside, outside, and exactly cocircular', () => {
  const a = { x: 0, y: 0 }, b = { x: 2, y: 0 }, c = { x: 2, y: 2 };
  assert.equal(inCircle(a, b, c, { x: 1, y: 1 }), 1);
  assert.equal(inCircle(a, b, c, { x: 5, y: 5 }), -1);
  assert.equal(inCircle(a, b, c, { x: 0, y: 2 }), 0); // square corners are cocircular
});

test('inCircle stays exact for large coordinates (v1 overflowed beyond ~1500 units)', () => {
  // v1 bug B3: triangle (0,0),(1500,0),(0,-1100) got circumcentre x = −551 instead of 750.
  const a = { x: 0, y: 0 }, b = { x: 1500, y: 0 }, c = { x: 0, y: -1100 };
  // CCW order is a, c, b. The true centre is (750, −550); (1500, −1100) is on the circle.
  assert.equal(inCircle(a, c, b, { x: 1500, y: -1100 }), 0);
  assert.equal(inCircle(a, c, b, { x: 750, y: -550 }), 1);
  assert.equal(inCircle(a, c, b, { x: -100, y: 100 }), -1);
  // And at a scale v1 could never reach.
  const s = 1e12;
  assert.equal(inCircle({ x: 0, y: 0 }, { x: s, y: 0 }, { x: s, y: s }, { x: 0, y: s }), 0);
});

test('compareSquaredLengths breaks near-ties exactly', () => {
  const o = { x: 0, y: 0 };
  assert.equal(compareSquaredLengths(o, { x: 3, y: 4 }, o, { x: 5, y: 0 }), 0);
  assert.equal(compareSquaredLengths(o, { x: 1, y: 0 }, o, { x: 1 + 2 ** -52, y: 0 }), -1);
  assert.equal(compareSquaredLengths(o, { x: 2, y: 0 }, o, { x: 1, y: 0 }), 1);
});
