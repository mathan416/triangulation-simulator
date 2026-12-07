/**
 * Triangle shape quality. The Delaunay triangulation maximises the smallest
 * angle over all triangulations of a point set (Sibson, Lawson), so the
 * minimum angle is the natural way to compare methods: slivers (tiny angles)
 * hurt interpolation, numerical methods and rendering.
 */

import type { Point, Triangle } from '../geometry/types.ts';

/** Smallest interior angle of triangle t, in degrees (0 for a degenerate triangle). */
export function minAngle(points: readonly Point[], t: Triangle): number {
  let min = Infinity;
  for (let k = 0; k < 3; k++) {
    const a = points[t[k]!]!, b = points[t[(k + 1) % 3]!]!, c = points[t[(k + 2) % 3]!]!;
    const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - a.x, vy = c.y - a.y;
    const ang = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy));
    if (ang < min) min = ang;
  }
  return Number.isFinite(min) ? (min * 180) / Math.PI : 0;
}

export interface QualitySummary {
  /** Smallest angle of every triangle, in the triangles' order. */
  readonly minAngles: Float64Array;
  readonly worst: number;
  readonly mean: number;
  /** Triangles with a smallest angle below 10°. */
  readonly slivers: number;
}

export function triangleQuality(points: readonly Point[], triangles: readonly Triangle[]): QualitySummary {
  const minAngles = new Float64Array(triangles.length);
  let worst = Infinity, sum = 0, slivers = 0;
  triangles.forEach((t, i) => {
    const a = minAngle(points, t);
    minAngles[i] = a;
    if (a < worst) worst = a;
    sum += a;
    if (a < 10) slivers++;
  });
  return { minAngles, worst: triangles.length ? worst : 0, mean: triangles.length ? sum / triangles.length : 0, slivers };
}
