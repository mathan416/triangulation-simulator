/**
 * Exact geometric predicates.
 *
 * Every triangulation decision in v2 goes through `orient` and `inCircle`. Each is
 * evaluated first in floating point with a Shewchuk-style error bound; if the
 * floating-point result is too close to zero to trust, it is recomputed exactly
 * with BigInt arithmetic. Every finite double is a dyadic rational m·2^e, so scaling
 * all inputs by a common power of two turns them into integers without changing the
 * sign of either determinant (both are homogeneous in the coordinates).
 *
 * This replaces v1's CCircle::Circumcircle, which used 32-bit integer products
 * (overflowing at ~1500 units), integer-divided centres and a strict float test.
 *
 * Coordinate convention: mathematical, y axis up. "CCW" means counter-clockwise
 * in that frame. (A y-down canvas mirrors this; the UI flips y.)
 */

import type { Point } from './types.ts';

const EPSILON = 2 ** -53;
const ORIENT_ERRBOUND = (3 + 16 * EPSILON) * EPSILON;
const INCIRCLE_ERRBOUND = (10 + 96 * EPSILON) * EPSILON;
/** Below this the error bounds' no-underflow assumption may fail; go exact instead. */
const UNDERFLOW_GUARD = 1e-280;

export type Sign = -1 | 0 | 1;

/** Statistics, handy for the thesis write-up / UI ("how often was exact arithmetic needed?"). */
export const predicateStats = { orient: 0, orientExact: 0, inCircle: 0, inCircleExact: 0 };

export function resetPredicateStats(): void {
  predicateStats.orient = 0;
  predicateStats.orientExact = 0;
  predicateStats.inCircle = 0;
  predicateStats.inCircleExact = 0;
}

/**
 * Orientation of the triple (a, b, c).
 *  +1  c lies to the left of the directed line a→b (a, b, c counter-clockwise)
 *  -1  c lies to the right (clockwise)
 *   0  exactly collinear
 */
export function orient(a: Point, b: Point, c: Point): Sign {
  predicateStats.orient++;
  const detLeft = (a.x - c.x) * (b.y - c.y);
  const detRight = (a.y - c.y) * (b.x - c.x);
  const det = detLeft - detRight;
  const bound = ORIENT_ERRBOUND * (Math.abs(detLeft) + Math.abs(detRight));
  if (bound >= UNDERFLOW_GUARD) {
    if (det > bound) return 1;
    if (-det > bound) return -1;
  }
  if (samePoint(a, b) || samePoint(b, c) || samePoint(a, c)) return 0;
  // Fast exact zero: a difference of two doubles is zero iff they are equal, so if a
  // factor of each product is an exact zero the determinant is exactly zero.
  if ((a.x === c.x || b.y === c.y) && (a.y === c.y || b.x === c.x)) return 0;
  predicateStats.orientExact++;
  return orientExact(a, b, c);
}

/**
 * In-circle test for d against the circle through a, b, c.
 * Requires a, b, c to be counter-clockwise (orient(a,b,c) > 0).
 *  +1  d strictly inside
 *  -1  d strictly outside
 *   0  d exactly on the circle (a, b, c, d cocircular)
 */
export function inCircle(a: Point, b: Point, c: Point, d: Point): Sign {
  predicateStats.inCircle++;
  const adx = a.x - d.x, ady = a.y - d.y;
  const bdx = b.x - d.x, bdy = b.y - d.y;
  const cdx = c.x - d.x, cdy = c.y - d.y;

  const bdxcdy = bdx * cdy, cdxbdy = cdx * bdy;
  const cdxady = cdx * ady, adxcdy = adx * cdy;
  const adxbdy = adx * bdy, bdxady = bdx * ady;
  const alift = adx * adx + ady * ady;
  const blift = bdx * bdx + bdy * bdy;
  const clift = cdx * cdx + cdy * cdy;

  const det = alift * (bdxcdy - cdxbdy) + blift * (cdxady - adxcdy) + clift * (adxbdy - bdxady);
  const permanent =
    (Math.abs(bdxcdy) + Math.abs(cdxbdy)) * alift +
    (Math.abs(cdxady) + Math.abs(adxcdy)) * blift +
    (Math.abs(adxbdy) + Math.abs(bdxady)) * clift;
  const bound = INCIRCLE_ERRBOUND * permanent;
  if (bound >= UNDERFLOW_GUARD) {
    if (det > bound) return 1;
    if (-det > bound) return -1;
  }
  if (samePoint(d, a) || samePoint(d, b) || samePoint(d, c)) return 0;
  predicateStats.inCircleExact++;
  return inCircleExact(a, b, c, d);
}

// ---------------------------------------------------------------------------
// Exact fallbacks
// ---------------------------------------------------------------------------

const f64 = new Float64Array(1);
const u64 = new BigUint64Array(f64.buffer);
const MANTISSA_MASK = (1n << 52n) - 1n;

/** Decompose a finite double into an integer mantissa and binary exponent: x = m · 2^e. */
function decompose(x: number): [bigint, number] {
  if (x === 0) return [0n, 0];
  f64[0] = x;
  const bits = u64[0]!;
  const negative = bits >> 63n === 1n;
  const biased = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & MANTISSA_MASK;
  const mantissa = biased === 0 ? fraction : fraction | (1n << 52n);
  const exponent = (biased === 0 ? 1 : biased) - 1075;
  return [negative ? -mantissa : mantissa, exponent];
}

/** Scale all values by a common power of two so that every one becomes an exact BigInt. */
function toCommonIntegers<T extends number[]>(values: [...T]): { [K in keyof T]: bigint } {
  return toCommonIntegersImpl(values) as { [K in keyof T]: bigint };
}

function toCommonIntegersImpl(values: number[]): bigint[] {
  const parts = values.map(decompose);
  let minExp = Infinity;
  for (const [m, e] of parts) if (m !== 0n && e < minExp) minExp = e;
  if (minExp === Infinity) return values.map(() => 0n);
  return parts.map(([m, e]) => (m === 0n ? 0n : m << BigInt(e - minExp)));
}

function signOf(v: bigint): Sign {
  return v > 0n ? 1 : v < 0n ? -1 : 0;
}

function orientExact(a: Point, b: Point, c: Point): Sign {
  const [ax, ay, bx, by, cx, cy] = toCommonIntegers([a.x, a.y, b.x, b.y, c.x, c.y]);
  return signOf((ax - cx) * (by - cy) - (ay - cy) * (bx - cx));
}

function inCircleExact(a: Point, b: Point, c: Point, d: Point): Sign {
  const [ax, ay, bx, by, cx, cy, dx, dy] = toCommonIntegers([a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y]);
  const adx = ax - dx, ady = ay - dy;
  const bdx = bx - dx, bdy = by - dy;
  const cdx = cx - dx, cdy = cy - dy;
  const alift = adx * adx + ady * ady;
  const blift = bdx * bdx + bdy * bdy;
  const clift = cdx * cdx + cdy * cdy;
  return signOf(
    alift * (bdx * cdy - cdx * bdy) + blift * (cdx * ady - adx * cdy) + clift * (adx * bdy - bdx * ady),
  );
}

// ---------------------------------------------------------------------------
// Small exact helpers built on comparisons (no arithmetic, therefore exact)
// ---------------------------------------------------------------------------

/** Lexicographic comparison by x, then y. */
export function compareXY(a: Point, b: Point): number {
  return a.x !== b.x ? (a.x < b.x ? -1 : 1) : a.y !== b.y ? (a.y < b.y ? -1 : 1) : 0;
}

export function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

/**
 * For p known to be collinear with a and b: is p strictly between them?
 * Exact, because it only compares coordinates.
 */
export function strictlyBetween(a: Point, b: Point, p: Point): boolean {
  if (a.x !== b.x) return (a.x < p.x && p.x < b.x) || (b.x < p.x && p.x < a.x);
  return (a.y < p.y && p.y < b.y) || (b.y < p.y && p.y < a.y);
}

/**
 * Compare |ab|² with |cd|² exactly: negative, zero or positive.
 * Used to order Greedy candidates deterministically even for (near-)equal lengths.
 */
export function compareSquaredLengths(a: Point, b: Point, c: Point, d: Point): number {
  const l1 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const l2 = (c.x - d.x) ** 2 + (c.y - d.y) ** 2;
  // Each squared length carries a relative error below 4ε; outside that band the order is certain.
  if (Number.isFinite(l1) && Number.isFinite(l2) && Math.abs(l1 - l2) > 8 * EPSILON * Math.max(l1, l2) && Math.max(l1, l2) >= UNDERFLOW_GUARD) {
    return l1 < l2 ? -1 : 1;
  }
  const [ax, ay, bx, by, cx, cy, dx, dy] = toCommonIntegers([a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y]);
  const e1 = (ax - bx) ** 2n + (ay - by) ** 2n;
  const e2 = (cx - dx) ** 2n + (cy - dy) ** 2n;
  return e1 < e2 ? -1 : e1 > e2 ? 1 : 0;
}
