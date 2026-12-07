import { compareXY, orient } from './predicates.ts';
import type { Point } from './types.ts';

/**
 * Convex hull by Andrew's monotone chain, exact.
 * Returns point indices in counter-clockwise order. Points lying on hull edges are
 * included when `includeCollinear` is true (needed for counting: a triangulation of
 * n points with h points on the hull boundary has 2n − h − 2 triangles and
 * 3n − h − 3 edges).
 * Input must not contain duplicates.
 */
export function convexHull(points: readonly Point[], indices?: readonly number[], includeCollinear = false): number[] {
  const idx = [...(indices ?? points.map((_, i) => i))].sort((i, j) => compareXY(points[i]!, points[j]!));
  if (idx.length <= 2) return idx;
  const keep = (o: number) => (includeCollinear ? o < 0 : o <= 0);

  const lower: number[] = [];
  for (const i of idx) {
    while (lower.length >= 2 && keep(orient(points[lower.at(-2)!]!, points[lower.at(-1)!]!, points[i]!))) lower.pop();
    lower.push(i);
  }
  const upper: number[] = [];
  for (let k = idx.length - 1; k >= 0; k--) {
    const i = idx[k]!;
    while (upper.length >= 2 && keep(orient(points[upper.at(-2)!]!, points[upper.at(-1)!]!, points[i]!))) upper.pop();
    upper.push(i);
  }
  if (lower.length === idx.length && includeCollinear) {
    // Every point is collinear: lower already lists them all in order.
    return lower;
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}
