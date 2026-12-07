import { canonicalTriangles } from '../geometry/points.ts';
import { orient } from '../geometry/predicates.ts';
import type { Edge, Point, Triangle } from '../geometry/types.ts';

/**
 * Exact angular comparison of direction vectors from a common origin o,
 * counter-clockwise starting from the positive x axis.
 */
function compareAround(o: Point, p: Point, q: Point): number {
  const half = (r: Point) => (r.y > o.y || (r.y === o.y && r.x > o.x) ? 0 : 1);
  const hp = half(p), hq = half(q);
  if (hp !== hq) return hp - hq;
  return -orient(o, p, q); // p before q if q is counter-clockwise of p
}

/**
 * Bounded faces of a planar straight-line graph whose boundary has exactly
 * `size` vertices and positive orientation. With size = 3 this recovers the
 * triangles of a triangulation given only its edges.
 */
export function facesOfPlanarGraph(points: readonly Point[], edges: readonly Edge[], size: number): Triangle[] {
  const nbrs = new Map<number, number[]>();
  for (const [a, b] of edges) {
    (nbrs.get(a) ?? nbrs.set(a, []).get(a)!).push(b);
    (nbrs.get(b) ?? nbrs.set(b, []).get(b)!).push(a);
  }
  for (const [v, list] of nbrs) list.sort((p, q) => compareAround(points[v]!, points[p]!, points[q]!));

  // The face to the left of u→v continues along v→w, where w is the neighbour of v
  // immediately clockwise from u.
  const next = (u: number, v: number): number => {
    const list = nbrs.get(v)!;
    const k = list.indexOf(u);
    return list[(k - 1 + list.length) % list.length]!;
  };

  const out: Triangle[] = [];
  const visited = new Set<string>();
  for (const [a, b] of edges) {
    for (const [u0, v0] of [[a, b], [b, a]] as const) {
      if (visited.has(`${u0},${v0}`)) continue;
      const cycle: number[] = [];
      let u = u0, v = v0;
      do {
        visited.add(`${u},${v}`);
        cycle.push(u);
        const w = next(u, v);
        u = v;
        v = w;
      } while ((u !== u0 || v !== v0) && cycle.length <= edges.length * 2);
      if (cycle.length === size && size === 3) {
        const [x, y, z] = cycle as [number, number, number];
        if (orient(points[x]!, points[y]!, points[z]!) > 0) out.push([x, y, z]);
      }
    }
  }
  return canonicalTriangles(out);
}
