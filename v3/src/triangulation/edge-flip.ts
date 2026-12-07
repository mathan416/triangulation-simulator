/**
 * Delaunay triangulation by edge flipping (Lawson, 1977).
 *
 * Start from any triangulation and repeatedly flip an "illegal" edge – one whose
 * opposite vertex lies strictly inside the circumcircle of the triangle on the
 * other side – until none remain. Every flip strictly improves the triangulation
 * (it lifts the surface on the paraboloid z = x² + y²), so the process ends, and a
 * triangulation with no illegal edge is Delaunay. At most O(n²) flips.
 *
 * The starting triangulation here is a left-to-right sweep, which produces many
 * long, thin triangles – a good showcase for what flipping repairs.
 * Constrained edges, if given, are never flipped, so the result is the constrained
 * Delaunay triangulation of the start triangulation's edges plus constraints
 * (only when the start triangulation already contains the constraints).
 */

import { canonicalTriangles, edgesOfTriangles, preparePoints } from '../geometry/points.ts';
import { compareXY, inCircle, orient } from '../geometry/predicates.ts';
import type { Edge, Point, Triangle, Triangulation } from '../geometry/types.ts';
import { collinearResult } from './delaunay-bowyer-watson.ts';
import { TriMesh } from './mesh.ts';

export interface SweepObserver {
  /** A point has been added, creating these triangles. */
  onSweepStep?(point: number, created: readonly Triangle[]): void;
}

/**
 * Sweep triangulation: insert points in (x, y) order, joining each to every
 * convex-hull edge it can see. Valid but generally far from Delaunay. O(n·h).
 */
export function sweepTriangulation(points: readonly Point[], observer?: SweepObserver): Triangulation {
  const { unique, duplicates } = preparePoints(points);
  const ids = [...unique].sort((i, j) => compareXY(points[i]!, points[j]!));
  const P = (i: number) => points[i]!;
  const n = ids.length;
  if (n < 3) return collinearResult(points, ids, duplicates);

  // Leading collinear run p0..p(k−1), then the first point off that line.
  let k = 2;
  while (k < n && orient(P(ids[0]!), P(ids[1]!), P(ids[k]!)) === 0) k++;
  if (k === n) return collinearResult(points, ids, duplicates);

  const apexPoint = ids[k]!;
  const left = orient(P(ids[0]!), P(ids[1]!), P(apexPoint)) > 0;
  const triangles: Triangle[] = [];
  const first: Triangle[] = [];
  for (let i = 0; i + 1 < k; i++) {
    const t: Triangle = left ? [ids[i]!, ids[i + 1]!, apexPoint] : [ids[i + 1]!, ids[i]!, apexPoint];
    first.push(t);
  }
  triangles.push(...first);
  observer?.onSweepStep?.(apexPoint, first);

  // Hull as a counter-clockwise cycle.
  const run = ids.slice(0, k);
  let hull: number[] = left ? [...run, apexPoint] : [run[0]!, apexPoint, ...run.slice(1).reverse()];

  for (let m = k + 1; m < n; m++) {
    const p = ids[m]!;
    const h = hull.length;
    const visible = (i: number) => orient(P(hull[i]!), P(hull[(i + 1) % h]!), P(p)) < 0;
    // Find the start of the (contiguous, non-empty) run of visible edges.
    let s = 0;
    while (!(visible(s) && !visible((s - 1 + h) % h))) s++;
    const rotated = hull.slice(s).concat(hull.slice(0, s));
    let e = 0;
    const created: Triangle[] = [];
    while (visible((s + e) % h)) {
      const u = rotated[e]!, v = rotated[e + 1]!;
      created.push([v, u, p]);
      e++;
    }
    triangles.push(...created);
    observer?.onSweepStep?.(p, created);
    hull = [rotated[0]!, p, ...rotated.slice(e)];
  }

  const canon = canonicalTriangles(triangles);
  return { edges: edgesOfTriangles(canon), triangles: canon, duplicates };
}

export interface FlipObserver extends SweepObserver {
  /** Called once with the starting triangulation. */
  onStart?(triangles: readonly Triangle[]): void;
  /** Edge `removed` was illegal and was flipped to `added`; the two triangles before and after. */
  onFlip?(removed: Edge, added: Edge, before: readonly Triangle[], after: readonly Triangle[]): void;
}

export interface FlipResult extends Triangulation {
  readonly flips: number;
}

/**
 * Lawson's flip algorithm. Starts from `initial` triangles if given (must be a
 * triangulation of the same points, CCW), otherwise from the sweep triangulation.
 */
export function delaunayByFlipping(
  points: readonly Point[],
  options: { initial?: readonly Triangle[]; fixed?: readonly Edge[]; observer?: FlipObserver } = {},
): FlipResult {
  const { observer } = options;
  const { duplicates } = preparePoints(points);
  const start = options.initial ?? sweepTriangulation(points, observer).triangles;
  if (!start.length) return { ...sweepTriangulation(points), flips: 0 };
  observer?.onStart?.(start);

  const mesh = new TriMesh(points.length);
  for (const [a, b, c] of start) mesh.add(a, b, c);
  const fixed = new Set((options.fixed ?? []).flatMap(([a, b]) => [mesh.key(a, b), mesh.key(b, a)]));
  const P = (i: number) => points[i]!;

  const stack: Edge[] = edgesOfTriangles(start).map((e) => e);
  let flips = 0;
  while (stack.length) {
    const [a, b] = stack.pop()!;
    if (fixed.has(mesh.key(a, b))) continue;
    const c = mesh.apexOf(a, b), d = mesh.apexOf(b, a);
    if (c === undefined || d === undefined) continue; // hull edge, or no longer an edge
    if (inCircle(P(a), P(b), P(c), P(d)) <= 0) continue; // legal
    mesh.flip(a, b);
    flips++;
    observer?.onFlip?.([a, b], [c, d], [[a, b, c], [b, a, d]], [[a, d, c], [d, b, c]]);
    stack.push([a, d], [d, b], [b, c], [c, a]);
  }

  const triangles = canonicalTriangles(mesh.triangles());
  return { edges: edgesOfTriangles(triangles), triangles, duplicates, flips };
}
