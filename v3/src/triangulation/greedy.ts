/**
 * Greedy triangulation: consider every pair of points in order of increasing
 * length and keep an edge if it does not conflict with any edge already kept.
 *
 * v1 bug fixed here: the original bubble sort was bounded by the number of
 * *points* rather than the n(n−1) candidate pairs and skipped index 0, so the
 * candidates were essentially unsorted and the result was not the greedy
 * triangulation. It also inserted every edge twice.
 *
 * Complexity: O(n² log n) to sort plus O(n² · E) conflict checks, i.e. O(n³).
 * Stops early once the edge count reaches 3n − h − 3, the size of every
 * triangulation of the point set.
 */

import { convexHull } from '../geometry/hull.ts';
import { canonicalEdges, preparePoints } from '../geometry/points.ts';
import { compareSquaredLengths } from '../geometry/predicates.ts';
import { edgesConflict } from '../geometry/segments.ts';
import { prepareConstraints } from '../geometry/constraints.ts';
import type { Edge, Point, Triangulation } from '../geometry/types.ts';
import { facesOfPlanarGraph } from './faces.ts';

export interface GreedyObserver {
  /** Called for every candidate considered, in order. */
  onCandidate?(i: number, j: number, accepted: boolean): void;
}

export interface GreedyOptions {
  /**
   * Edges that must appear ("constrained greedy"). They are accepted first, then the
   * remaining pairs are considered by increasing length. Split at points they pass
   * through; crossing constraints throw CrossingConstraintsError.
   */
  readonly constraints?: readonly (readonly [number, number])[];
  readonly observer?: GreedyObserver;
}

export interface GreedyTriangulation extends Triangulation {
  readonly constrainedEdges: Edge[];
}

export function greedyTriangulation(points: readonly Point[], options: GreedyOptions = {}): GreedyTriangulation {
  const { observer } = options;
  const constrainedEdges = prepareConstraints(points, options.constraints ?? []);
  const { unique: ids, duplicates } = preparePoints(points);
  const n = ids.length;

  const candidates: [number, number][] = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) candidates.push([ids[a]!, ids[b]!]);
  candidates.sort(
    ([i, j], [k, l]) =>
      compareSquaredLengths(points[i]!, points[j]!, points[k]!, points[l]!) || i - k || j - l,
  );

  const hullSize = n >= 3 ? convexHull(points, ids, true).length : n;
  const target = n >= 3 ? 3 * n - hullSize - 3 : Math.max(0, n - 1);

  const kept: [number, number][] = constrainedEdges.map(([i, j]) => [i, j]);
  for (const [i, j] of candidates) {
    if (kept.length >= target && target > 0) break;
    const ok = kept.every(([k, l]) => !edgesConflict(points, i, j, k, l));
    if (ok) kept.push([i, j]);
    observer?.onCandidate?.(i, j, ok);
  }

  const edges = canonicalEdges(kept);
  return { edges, triangles: facesOfPlanarGraph(points, edges, 3), duplicates, constrainedEdges };
}
