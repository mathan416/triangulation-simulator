export type { Edge, Point, Triangle, Triangulation } from './geometry/types.ts';
export { orient, inCircle, predicateStats, resetPredicateStats } from './geometry/predicates.ts';
export { convexHull } from './geometry/hull.ts';
export { InvalidInputError } from './geometry/points.ts';
export { delaunayBowyerWatson } from './triangulation/delaunay-bowyer-watson.ts';
export { delaunayDivideAndConquer } from './triangulation/delaunay-divide-conquer.ts';
export { greedyTriangulation } from './triangulation/greedy.ts';
export { earClipping } from './triangulation/ear-clipping.ts';
export { buildGraph, dijkstra, shortestPath, graphDilation } from './analysis/paths.ts';
export { readV1Document } from './io/v1-format.ts';

import type { Point, Triangulation } from './geometry/types.ts';
import { delaunayBowyerWatson } from './triangulation/delaunay-bowyer-watson.ts';
import { delaunayDivideAndConquer } from './triangulation/delaunay-divide-conquer.ts';
import { greedyTriangulation } from './triangulation/greedy.ts';

export type PointSetMethod = 'delaunay-bowyer-watson' | 'delaunay-divide-conquer' | 'greedy';

/** Triangulate a point set with the named method. (Ear clipping takes a polygon instead.) */
export function triangulate(points: readonly Point[], method: PointSetMethod): Triangulation {
  switch (method) {
    case 'delaunay-bowyer-watson':
      return delaunayBowyerWatson(points);
    case 'delaunay-divide-conquer':
      return delaunayDivideAndConquer(points);
    case 'greedy':
      return greedyTriangulation(points);
  }
}
export { constrainedDelaunay } from './triangulation/constrained-delaunay.ts';
export type { ConstrainedTriangulation, CdtOptions } from './triangulation/constrained-delaunay.ts';
export { prepareConstraints, CrossingConstraintsError } from './geometry/constraints.ts';
