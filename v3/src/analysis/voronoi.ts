/**
 * Voronoi diagram as the dual of a Delaunay triangulation.
 *
 * Voronoi vertex  = circumcentre of a Delaunay triangle.
 * Voronoi edge    = for each Delaunay edge ab, the part of ab's perpendicular
 *                   bisector between the circumcentres of the triangles on either
 *                   side – or, for a hull edge, a ray from the one circumcentre
 *                   pointing away from the triangulation.
 *
 * Circumcentres are computed in floating point (relative to a vertex, for
 * accuracy); this is for display and measurement, not for combinatorial decisions.
 */

import type { Edge, Point, Triangle } from '../geometry/types.ts';

export interface VoronoiEdge {
  /** The Delaunay edge this Voronoi edge is dual to (the two sites it separates). */
  readonly sites: Edge;
  readonly from: Point;
  /** Segment end, or null for an unbounded edge. */
  readonly to: Point | null;
  /** Unit direction of an unbounded edge (outward), else null. */
  readonly direction: Point | null;
}

export function circumcentre(a: Point, b: Point, c: Point): Point | null {
  const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y;
  const d = 2 * (bx * cy - by * cx);
  if (d === 0) return null;
  const b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
  return { x: a.x + (cy * b2 - by * c2) / d, y: a.y + (bx * c2 - cx * b2) / d };
}

/**
 * Voronoi edges from a Delaunay triangulation's CCW triangles. With no triangles
 * (fewer than three points, or all collinear) every Delaunay edge yields its full
 * bisector line, returned as a ray in each direction from the edge midpoint.
 */
export function voronoiEdges(points: readonly Point[], triangles: readonly Triangle[], edges: readonly Edge[] = []): VoronoiEdge[] {
  const out: VoronoiEdge[] = [];
  if (!triangles.length) {
    for (const [a, b] of edges) {
      const p = points[a]!, q = points[b]!;
      const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      const dir = { x: -(q.y - p.y) / len, y: (q.x - p.x) / len };
      out.push({ sites: [a, b], from: mid, to: null, direction: dir });
      out.push({ sites: [a, b], from: mid, to: null, direction: { x: -dir.x, y: -dir.y } });
    }
    return out;
  }

  const centre = new Map<string, Point>();
  for (const [a, b, c] of triangles) {
    const cc = circumcentre(points[a]!, points[b]!, points[c]!);
    if (!cc) continue;
    for (const [x, y] of [[a, b], [b, c], [c, a]] as const) centre.set(`${x},${y}`, cc);
  }

  for (const [key, from] of centre) {
    const [a, b] = key.split(',').map(Number) as [number, number];
    const other = centre.get(`${b},${a}`);
    if (other) {
      if (a < b) out.push({ sites: [a, b], from, to: other, direction: null });
      continue;
    }
    // Hull edge a→b with the triangle on its left: the ray points to the right of a→b.
    const p = points[a]!, q = points[b]!;
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    const direction = { x: (q.y - p.y) / len, y: -(q.x - p.x) / len };
    out.push({ sites: a < b ? [a, b] : [b, a], from, to: null, direction });
  }
  return out;
}

/**
 * Voronoi cells as polygons, clipped to `box`. Each cell is the box cut by the
 * perpendicular bisectors with the site's Delaunay neighbours (Sutherland–Hodgman),
 * which is exact for Delaunay edges and needs no special case for unbounded cells.
 * `edges` must be the Delaunay edges; returns one polygon per point (empty for
 * points that are not a vertex of any edge and are not the only point).
 */
export function voronoiCells(
  points: readonly Point[],
  edges: readonly Edge[],
  box: { x0: number; y0: number; x1: number; y1: number },
): Point[][] {
  const nbrs: number[][] = points.map(() => []);
  for (const [a, b] of edges) {
    nbrs[a]!.push(b);
    nbrs[b]!.push(a);
  }
  const square: Point[] = [{ x: box.x0, y: box.y0 }, { x: box.x1, y: box.y0 }, { x: box.x1, y: box.y1 }, { x: box.x0, y: box.y1 }];
  return points.map((p, i) => {
    if (!nbrs[i]!.length) return edges.length ? [] : square.slice();
    let poly = square.slice();
    for (const j of nbrs[i]!) {
      const q = points[j]!;
      const nx = q.x - p.x, ny = q.y - p.y;
      const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
      const side = (v: Point) => (v.x - mx) * nx + (v.y - my) * ny; // <= 0: closer to p
      const next: Point[] = [];
      for (let k = 0; k < poly.length; k++) {
        const u = poly[k]!, v = poly[(k + 1) % poly.length]!;
        const su = side(u), sv = side(v);
        if (su <= 0) next.push(u);
        if ((su < 0 && sv > 0) || (su > 0 && sv < 0)) {
          const s = su / (su - sv);
          next.push({ x: u.x + s * (v.x - u.x), y: u.y + s * (v.y - u.y) });
        }
      }
      poly = next;
      if (!poly.length) break;
    }
    return poly;
  });
}
