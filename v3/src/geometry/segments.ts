import { orient, samePoint, strictlyBetween } from './predicates.ts';
import type { Point } from './types.ts';

/** p lies on the closed segment ab (exact). */
export function onSegment(a: Point, b: Point, p: Point): boolean {
  return orient(a, b, p) === 0 && (samePoint(p, a) || samePoint(p, b) || strictlyBetween(a, b, p));
}

/**
 * Do the closed segments ab and cd share any point? (exact, handles all
 * collinear / touching cases that v1's O'Rourke port treated inconsistently)
 */
export function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  const o1 = orient(a, b, c), o2 = orient(a, b, d);
  const o3 = orient(c, d, a), o4 = orient(c, d, b);
  if (o1 * o2 < 0 && o3 * o4 < 0) return true;
  return (
    (o1 === 0 && onSegment(a, b, c)) ||
    (o2 === 0 && onSegment(a, b, d)) ||
    (o3 === 0 && onSegment(c, d, a)) ||
    (o4 === 0 && onSegment(c, d, b))
  );
}

/**
 * Would edges ab and cd be incompatible in a planar straight-line graph?
 * Edges are given by point index so that a shared endpoint is recognised.
 * They conflict if they share any point other than a common endpoint – this
 * includes proper crossings, T-junctions and collinear overlap.
 */
export function edgesConflict(points: readonly Point[], a: number, b: number, c: number, d: number): boolean {
  const pa = points[a]!, pb = points[b]!, pc = points[c]!, pd = points[d]!;
  const sharedCount = Number(a === c || a === d) + Number(b === c || b === d);
  if (sharedCount === 2) return true; // same edge
  if (sharedCount === 1) {
    // Common endpoint s; the other ends u and v. Conflict only if they overlap,
    // i.e. u and v lie on the same ray from s.
    const s = a === c || a === d ? pa : pb;
    const u = s === pa ? pb : pa;
    const v = c === a || c === b ? pd : pc;
    if (orient(s, u, v) !== 0) return false;
    // Collinear: same ray iff u and v are on the same side of s (coordinate compare, exact).
    const sameSide = s.x !== u.x ? (u.x > s.x) === (v.x > s.x) : (u.y > s.y) === (v.y > s.y);
    return sameSide;
  }
  return segmentsIntersect(pa, pb, pc, pd);
}
