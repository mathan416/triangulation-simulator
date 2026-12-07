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
