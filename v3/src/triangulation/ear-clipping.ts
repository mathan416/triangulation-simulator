/**
 * Polygon triangulation by ear clipping ("Otectomy" in v1).
 *
 * The input is a simple polygon given as its vertices in order, either winding.
 * Repeatedly find an ear – a convex vertex v whose triangle (prev, v, next)
 * contains no other remaining vertex – cut it off, and continue.
 *
 * v1 bugs fixed here:
 *  - v1 assumed counter-clockwise input (its polygon-area helper was never
 *    called); clockwise polygons produced diagonals outside the polygon.
 *    Winding is now detected exactly and handled.
 *  - v1 kept using the original vertex count after clipping, and stopped
 *    silently when no ear was found. Here non-simple input is rejected up
 *    front, and failure to find an ear is reported as an error.
 *
 * O(n²) for the simplicity check and typically O(n²) for clipping.
 */

import { canonicalTriangles, edgesOfTriangles, InvalidInputError, assertFinitePoints } from '../geometry/points.ts';
import { orient, samePoint } from '../geometry/predicates.ts';
import { edgesConflict } from '../geometry/segments.ts';
import type { Point, Triangle, Triangulation } from '../geometry/types.ts';

export interface EarClippingObserver {
  onClip?(ear: Triangle): void;
}

export function earClipping(polygon: readonly Point[], observer?: EarClippingObserver): Triangulation {
  assertFinitePoints(polygon);

  // Drop consecutive repeated vertices (including last == first).
  const duplicates: number[] = [];
  const verts: number[] = [];
  polygon.forEach((p, i) => {
    const prev = verts.length ? polygon[verts.at(-1)!]! : undefined;
    if (prev && samePoint(prev, p)) duplicates.push(i);
    else verts.push(i);
  });
  while (verts.length > 1 && samePoint(polygon[verts[0]!]!, polygon[verts.at(-1)!]!)) duplicates.push(verts.pop()!);

  const n = verts.length;
  if (n < 3) throw new InvalidInputError(`a polygon needs at least 3 distinct vertices (got ${n})`);
  assertSimple(polygon, verts);

  // Exact winding: at the lowest (then leftmost) vertex the polygon is strictly convex.
  let low = 0;
  for (let k = 1; k < n; k++) {
    const p = polygon[verts[k]!]!, q = polygon[verts[low]!]!;
    if (p.y < q.y || (p.y === q.y && p.x < q.x)) low = k;
  }
  const at = (k: number) => polygon[verts[(k + n) % n]!]!;
  if (orient(at(low - 1), at(low), at(low + 1)) < 0) verts.reverse();

  // Doubly linked ring over positions in `verts`.
  const prev = verts.map((_, k) => (k - 1 + n) % n);
  const next = verts.map((_, k) => (k + 1) % n);
  const P = (k: number) => polygon[verts[k]!]!;

  const isEar = (v: number): boolean => {
    const u = prev[v]!, w = next[v]!;
    const a = P(u), b = P(v), c = P(w);
    if (orient(a, b, c) <= 0) return false; // reflex or straight
    for (let r = next[w]!; r !== u; r = next[r]!) {
      const p = P(r);
      if (orient(a, b, p) >= 0 && orient(b, c, p) >= 0 && orient(c, a, p) >= 0) return false;
    }
    return true;
  };

  const triangles: Triangle[] = [];
  let remaining = n;
  let v = 0;
  let misses = 0;
  while (remaining > 3) {
    if (isEar(v)) {
      const u = prev[v]!, w = next[v]!;
      const ear: Triangle = [verts[u]!, verts[v]!, verts[w]!];
      triangles.push(ear);
      observer?.onClip?.(ear);
      next[u] = w;
      prev[w] = u;
      remaining--;
      v = u; // the neighbours are the vertices whose ear status may have changed
      misses = 0;
    } else {
      v = next[v]!;
      if (++misses > remaining) throw new Error('ear clipping found no ear; the polygon is degenerate');
    }
  }
  const last: Triangle = [verts[prev[v]!]!, verts[v]!, verts[next[v]!]!];
  triangles.push(last);
  observer?.onClip?.(last);

  const canon = canonicalTriangles(triangles);
  return { edges: edgesOfTriangles(canon), triangles: canon, duplicates };
}

/** Reject self-intersecting, self-touching or zero-area polygons. */
function assertSimple(polygon: readonly Point[], verts: readonly number[]): void {
  const n = verts.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = verts[i]!, b = verts[(i + 1) % n]!;
      const c = verts[j]!, d = verts[(j + 1) % n]!;
      if (edgesConflict(polygon, a, b, c, d)) {
        throw new InvalidInputError(`polygon is not simple: edge ${i} meets edge ${j}`);
      }
    }
  }
  if (n === 3 && orient(polygon[verts[0]!]!, polygon[verts[1]!]!, polygon[verts[2]!]!) === 0) {
    throw new InvalidInputError('polygon has zero area');
  }
}
