/**
 * Constrained Delaunay triangulation (CDT).
 *
 * Every constrained edge appears in the result, and every other edge is as
 * Delaunay as the constraints allow: no triangle's circumcircle contains a point
 * that is visible from inside the triangle (visibility being blocked by constraints).
 *
 * Method:
 *  1. Delaunay triangulation of the points (divide and conquer).
 *  2. For each constraint ab not already an edge, walk from a to b collecting
 *     the triangles the segment crosses, delete them, and retriangulate the two
 *     resulting pseudo-polygons (one on each side of ab) with Anglada's
 *     recursive algorithm, which yields exactly the CDT of each cavity.
 *  3. Optionally remove the triangles outside the regions enclosed by the
 *     constraints (even–odd rule, so polygons with holes work).
 *
 * This replaces v1's "Constricted Delaunay", which deleted crossed edges and
 * re-ran unconstrained Delaunay on each side, producing crossings.
 *
 * Cost: O(n log n) for step 1, plus O(k²) per constraint that crosses k edges.
 */

import { prepareConstraints } from '../geometry/constraints.ts';
import { canonicalTriangles, edgesOfTriangles, preparePoints } from '../geometry/points.ts';
import { inCircle, orient } from '../geometry/predicates.ts';
import type { Edge, Point, Triangle, Triangulation } from '../geometry/types.ts';
import { delaunayDivideAndConquer } from './delaunay-divide-conquer.ts';

export interface ConstrainedTriangulation extends Triangulation {
  /** The constraints as they appear in the result (split at points they pass through). */
  readonly constrainedEdges: Edge[];
}

export interface CdtOptions {
  /**
   * Keep only triangles enclosed by the constraints (even–odd rule): with a
   * closed polygon as constraints this triangulates the polygon's interior,
   * and nested loops become holes.
   */
  readonly insideOnly?: boolean;
}

export interface CdtObserver {
  /** Called after each constraint insertion with the cavity removed and the triangles that replaced it. */
  onInsertConstraint?(edge: Edge, removed: readonly Triangle[], added: readonly Triangle[]): void;
}

export function constrainedDelaunay(
  points: readonly Point[],
  constraints: readonly (readonly [number, number])[],
  options: CdtOptions = {},
  observer?: CdtObserver,
): ConstrainedTriangulation {
  const segments = prepareConstraints(points, constraints); // validates, splits, rejects crossings
  const base = delaunayDivideAndConquer(points);
  const { duplicates } = preparePoints(points);

  if (base.triangles.length === 0) {
    // Collinear (or < 3 distinct) points: the path is the only triangulation; constraints are subpaths.
    return { ...base, constrainedEdges: segments, triangles: [] };
  }

  const mesh = new TriMesh(points.length);
  for (const t of base.triangles) mesh.add(t[0], t[1], t[2]);
  const isConstraint = new Set<number>();
  const markConstraint = (a: number, b: number) => {
    isConstraint.add(mesh.key(a, b));
    isConstraint.add(mesh.key(b, a));
  };

  for (const [a, b] of segments) {
    if (mesh.hasEdge(a, b)) {
      markConstraint(a, b);
      observer?.onInsertConstraint?.([a, b], [], []);
      continue;
    }
    const { removed, left, right } = carveCavity(points, mesh, a, b, isConstraint);
    const added: Triangle[] = [];
    const emit = (x: number, y: number, z: number) => {
      const t: Triangle = orient(points[x]!, points[y]!, points[z]!) > 0 ? [x, y, z] : [x, z, y];
      mesh.add(t[0], t[1], t[2]);
      added.push(t);
    };
    retriangulate(points, left, a, b, emit);
    retriangulate(points, right, a, b, emit);
    markConstraint(a, b);
    observer?.onInsertConstraint?.([a, b], removed, added);
  }

  let triangles = mesh.triangles();
  if (options.insideOnly) triangles = keepEnclosed(mesh, triangles, isConstraint);
  triangles = canonicalTriangles(triangles);

  return { edges: edgesOfTriangles(triangles), triangles, duplicates, constrainedEdges: segments };
}

// ---------------------------------------------------------------------------
// Triangle mesh keyed by directed edges: apex(a, b) = c  for each CCW triangle (a, b, c).
// ---------------------------------------------------------------------------

class TriMesh {
  private readonly apex = new Map<number, number>();
  private readonly around = new Map<number, Set<number>>();
  private readonly n: number;
  constructor(n: number) {
    this.n = n;
  }

  key(a: number, b: number): number {
    return a * this.n + b;
  }
  apexOf(a: number, b: number): number | undefined {
    return this.apex.get(this.key(a, b));
  }
  hasEdge(a: number, b: number): boolean {
    return this.apex.has(this.key(a, b)) || this.apex.has(this.key(b, a));
  }
  neighbours(a: number): Iterable<number> {
    return this.around.get(a) ?? [];
  }
  add(a: number, b: number, c: number): void {
    this.apex.set(this.key(a, b), c);
    this.apex.set(this.key(b, c), a);
    this.apex.set(this.key(c, a), b);
    for (const [x, y] of [[a, b], [b, c], [c, a]] as const) {
      (this.around.get(x) ?? this.around.set(x, new Set()).get(x)!).add(y);
      (this.around.get(y) ?? this.around.set(y, new Set()).get(y)!).add(x);
    }
  }
  remove(a: number, b: number, c: number): void {
    this.apex.delete(this.key(a, b));
    this.apex.delete(this.key(b, c));
    this.apex.delete(this.key(c, a));
    for (const [x, y] of [[a, b], [b, c], [c, a]] as const) {
      if (!this.hasEdge(x, y)) {
        this.around.get(x)?.delete(y);
        this.around.get(y)?.delete(x);
      }
    }
  }
  triangles(): Triangle[] {
    const out: Triangle[] = [];
    for (const [k, c] of this.apex) {
      const a = Math.floor(k / this.n), b = k % this.n;
      if (a < b && a < c) out.push([a, b, c]);
    }
    return out;
  }
}

/**
 * Remove every triangle crossed by segment ab. Returns the removed triangles and
 * the two chains of cavity vertices, in order from a to b, left and right of ab.
 */
function carveCavity(
  points: readonly Point[],
  mesh: TriMesh,
  a: number,
  b: number,
  isConstraint: Set<number>,
): { removed: Triangle[]; left: number[]; right: number[] } {
  const P = (i: number) => points[i]!;
  // Find the triangle (a, r, l) at a whose wedge contains the direction of b.
  let r = -1, l = -1;
  for (const u of mesh.neighbours(a)) {
    const v = mesh.apexOf(a, u);
    if (v === undefined) continue;
    if (orient(P(a), P(b), P(u)) < 0 && orient(P(a), P(b), P(v)) > 0) {
      r = u;
      l = v;
      break;
    }
  }
  if (r < 0) throw new Error(`CDT: no triangle at ${a} faces ${b}`);

  const removed: Triangle[] = [[a, r, l]];
  mesh.remove(a, r, l);
  const left = [l], right = [r];
  for (;;) {
    if (isConstraint.has(mesh.key(l, r))) throw new Error(`CDT: constraint ${a}–${b} crosses constraint ${l}–${r}`);
    const w = mesh.apexOf(l, r);
    if (w === undefined) throw new Error(`CDT: walk from ${a} to ${b} left the triangulation`);
    removed.push([l, r, w]);
    mesh.remove(l, r, w);
    if (w === b) break;
    const o = orient(P(a), P(b), P(w));
    if (o > 0) {
      left.push(w);
      l = w;
    } else if (o < 0) {
      right.push(w);
      r = w;
    } else {
      throw new Error(`CDT: point ${w} lies on constraint ${a}–${b} (constraints should be pre-split)`);
    }
  }
  return { removed, left, right };
}

/**
 * Anglada's algorithm: triangulate the pseudo-polygon with base edge ab and
 * boundary chain `chain` (all on one side of ab), producing its CDT.
 */
function retriangulate(
  points: readonly Point[],
  chain: readonly number[],
  a: number,
  b: number,
  emit: (x: number, y: number, z: number) => void,
): void {
  if (chain.length === 0) return;
  const P = (i: number) => points[i]!;
  let best = 0;
  for (let k = 1; k < chain.length; k++) {
    const c = chain[best]!;
    const ccw = orient(P(a), P(b), P(c)) > 0;
    const inside = ccw ? inCircle(P(a), P(b), P(c), P(chain[k]!)) : inCircle(P(b), P(a), P(c), P(chain[k]!));
    if (inside > 0) best = k;
  }
  const c = chain[best]!;
  retriangulate(points, chain.slice(0, best), a, c, emit);
  retriangulate(points, chain.slice(best + 1), c, b, emit);
  emit(a, b, c);
}

/**
 * Even–odd rule: the depth of a triangle is the fewest constraints crossed on any
 * route to it from outside the convex hull (a 0-1 breadth-first search); triangles
 * at odd depth are enclosed. Polygons give their interior, nested loops give holes.
 */
function keepEnclosed(mesh: TriMesh, triangles: Triangle[], isConstraint: Set<number>): Triangle[] {
  const canon = (a: number, b: number, c: number): Triangle =>
    a < b && a < c ? [a, b, c] : b < a && b < c ? [b, c, a] : [c, a, b];
  const id = (t: Triangle) => `${t[0]},${t[1]},${t[2]}`;
  const sides = (t: Triangle) => [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]] as const;

  const depth = new Map<string, number>();
  const deque: [Triangle, number][] = [];
  const relax = (t: Triangle, d: number, front: boolean) => {
    const k = id(t);
    if ((depth.get(k) ?? Infinity) <= d) return;
    depth.set(k, d);
    if (front) deque.unshift([t, d]);
    else deque.push([t, d]);
  };
  for (const t0 of triangles) {
    const t = canon(...t0);
    for (const [x, y] of sides(t)) {
      if (mesh.apexOf(y, x) === undefined) relax(t, isConstraint.has(mesh.key(x, y)) ? 1 : 0, false);
    }
  }
  deque.sort((p, q) => p[1] - q[1]);
  while (deque.length) {
    const [t, d] = deque.shift()!;
    if (depth.get(id(t)) !== d) continue; // stale
    for (const [x, y] of sides(t)) {
      const w = mesh.apexOf(y, x);
      if (w === undefined) continue;
      const crossing = isConstraint.has(mesh.key(x, y));
      relax(canon(y, x, w), d + (crossing ? 1 : 0), !crossing);
    }
  }
  return triangles.filter((t) => depth.get(id(canon(...t)))! % 2 === 1);
}
