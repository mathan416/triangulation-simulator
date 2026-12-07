/**
 * Delaunay triangulation by Bowyer–Watson incremental insertion.
 *
 * Each new point p deletes every triangle whose circumcircle strictly contains p
 * (the "cavity"), then connects p to the cavity's boundary.
 *
 * Instead of the usual large "super-triangle" (which can silently lose hull edges
 * when its vertices are not far enough away), the unbounded outside is covered by
 * ghost triangles (u, v, GHOST) – one per convex-hull edge. A ghost's
 * "circumcircle" is the open half-plane beyond its hull edge plus the open edge
 * itself, which makes hull growth exact as well.
 *
 * Complexity: O(n²) worst case (the conflict search scans all triangles); this
 * implementation favours clarity. Use the divide-and-conquer version for large inputs.
 */

import { preparePoints, canonicalTriangles, edgesOfTriangles, canonicalEdges } from '../geometry/points.ts';
import { compareXY, inCircle, orient, strictlyBetween } from '../geometry/predicates.ts';
import type { Point, Triangle, Triangulation } from '../geometry/types.ts';

const GHOST = -1;

/** Triangle (a, b, c) counter-clockwise; ghost triangles have c === GHOST and hull edge a→b with the outside on its left. */
type Tri = [number, number, number];

export interface BowyerWatsonObserver {
  /** Called once with the first triangle (the three seed points), before any insertion. */
  onSeed?(triangle: Triangle): void;
  /** Called after each insertion with the point, the deleted cavity and the triangles created (ghosts included, GHOST = -1). */
  onInsert?(point: number, cavity: readonly Triangle[], created: readonly Triangle[]): void;
}

export function delaunayBowyerWatson(points: readonly Point[], observer?: BowyerWatsonObserver): Triangulation {
  const { unique: ids, duplicates } = preparePoints(points);
  const P = (k: number) => points[ids[k]!]!;
  const n = ids.length;

  if (n < 3) {
    return { edges: n === 2 ? canonicalEdges([[ids[0]!, ids[1]!]]) : [], triangles: [], duplicates };
  }

  // Seed: the first two points plus the first point not collinear with them.
  let third = -1;
  for (let k = 2; k < n && third < 0; k++) if (orient(P(0), P(1), P(k)) !== 0) third = k;
  if (third < 0) return collinearResult(points, ids, duplicates);

  const seed: Tri = orient(P(0), P(1), P(third)) > 0 ? [0, 1, third] : [0, third, 1];
  let tris: Tri[] = [seed, ...realEdges(seed).map(([x, y]): Tri => [y, x, GHOST])];
  observer?.onSeed?.(mapTri(seed, ids));

  const inConflict = (t: Tri, p: Point): boolean => {
    if (t[2] === GHOST) {
      const a = P(t[0]), b = P(t[1]);
      const o = orient(a, b, p);
      return o > 0 || (o === 0 && strictlyBetween(a, b, p));
    }
    return inCircle(P(t[0]), P(t[1]), P(t[2]), p) > 0;
  };

  for (let k = 0; k < n; k++) {
    if (k === seed[0] || k === seed[1] || k === seed[2]) continue;
    const p = P(k);

    const cavity: Tri[] = [];
    const kept: Tri[] = [];
    for (const t of tris) (inConflict(t, p) ? cavity : kept).push(t);

    // Boundary of the cavity: directed edges whose reverse is not in the cavity.
    const directed = new Set<string>();
    for (const t of cavity) for (const [x, y] of directedEdges(t)) directed.add(`${x},${y}`);

    const created: Tri[] = [];
    for (const t of cavity) {
      for (const [x, y] of directedEdges(t)) {
        if (directed.has(`${y},${x}`)) continue;
        let nt: Tri;
        if (x === GHOST) nt = [y, k, GHOST];
        else if (y === GHOST) nt = [k, x, GHOST];
        else {
          nt = [x, y, k];
          if (orient(P(x), P(y), p) <= 0) {
            throw new Error(`Bowyer–Watson invariant violated inserting point ${ids[k]}: cavity is not star-shaped`);
          }
        }
        created.push(nt);
      }
    }
    tris = kept.concat(created);
    observer?.onInsert?.(ids[k]!, cavity.map((t) => mapTri(t, ids)), created.map((t) => mapTri(t, ids)));
  }

  const triangles = canonicalTriangles(tris.filter((t) => t[2] !== GHOST).map((t) => mapTri(t, ids)));
  return { edges: edgesOfTriangles(triangles), triangles, duplicates };
}

function realEdges([a, b, c]: Tri): [number, number][] {
  return [[a, b], [b, c], [c, a]];
}

function directedEdges(t: Tri): [number, number][] {
  return realEdges(t);
}

function mapTri(t: Tri, ids: readonly number[]): Triangle {
  const m = (v: number) => (v === GHOST ? GHOST : ids[v]!);
  return [m(t[0]), m(t[1]), m(t[2])];
}

/** All points collinear: the Delaunay triangulation is the path through them in order. */
export function collinearResult(points: readonly Point[], ids: readonly number[], duplicates: number[]): Triangulation {
  const sorted = [...ids].sort((i, j) => compareXY(points[i]!, points[j]!));
  const edges = canonicalEdges(sorted.slice(1).map((v, k): [number, number] => [sorted[k]!, v]));
  return { edges, triangles: [], duplicates };
}
