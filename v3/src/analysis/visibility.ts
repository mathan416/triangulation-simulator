/**
 * The visibility graph, and the spanning ratio as defined in the 1998 thesis.
 *
 * The visibility graph joins every pair of points whose segment does not cross a
 * constrained edge. With no constraints it is the complete graph, so its shortest
 * paths are straight lines. The thesis's spanning ratio of a triangulation is the
 * maximum over all pairs of
 *
 *     (shortest path along the triangulation) / (shortest path in the visibility graph)
 *
 * which equals the straight-line dilation when there are no constraints, but is
 * much smaller beside constraints: a path that has to go around a constraint is
 * compared with the best path that also goes around it.
 */

import { prepareConstraints } from '../geometry/constraints.ts';
import { preparePoints } from '../geometry/points.ts';
import { edgesConflict } from '../geometry/segments.ts';
import type { Edge, Point } from '../geometry/types.ts';
import { buildGraph, dijkstra, type Graph, type Reference } from './paths.ts';

/**
 * Edges of the visibility graph: every pair of distinct points whose segment
 * meets no constraint except at a shared endpoint. A segment that touches a
 * constraint (passes through its endpoint, or runs along it) counts as blocked,
 * as in the 1998 program. Duplicate points are ignored.
 */
export function visibilityEdges(points: readonly Point[], constraints: readonly (readonly [number, number])[]): Edge[] {
  const ids = preparePoints(points).unique;
  const cons = prepareConstraints(points, constraints);
  const out: Edge[] = [];
  for (let a = 0; a < ids.length; a++) {
    for (let b = a + 1; b < ids.length; b++) {
      const i = Math.min(ids[a]!, ids[b]!), j = Math.max(ids[a]!, ids[b]!);
      const blocked = cons.some(([c, d]) => !(c === i && d === j) && edgesConflict(points, i, j, c, d));
      if (!blocked) out.push([i, j]);
    }
  }
  return out;
}

export function visibilityGraph(
  points: readonly Point[],
  constraints: readonly (readonly [number, number])[],
  heights?: ArrayLike<number>,
): Graph {
  return buildGraph(points, visibilityEdges(points, constraints), heights);
}

/** Reference distances = shortest paths in the visibility graph (cached per source). */
export function visibilityReference(vis: Graph): Reference {
  const cache = new Map<number, Float64Array>();
  return {
    kind: 'visibility',
    distancesFrom(source: number) {
      let d = cache.get(source);
      if (!d) {
        d = dijkstra(vis, source).dist;
        cache.set(source, d);
      }
      return d;
    },
  };
}
